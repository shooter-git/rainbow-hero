// World mechanics: bounce springs, rolling tumbleweeds, shoot-to-light targets that open
// gates and enemy shots. (The bosses are in boss.js and gingerbread.js.)
import { makeTumbleweed } from './tumbleweed.js';
import { THREE, toon, sparkleTexture, INK } from '../engine/gfx.js';
import { makeMergedModel, vertexColorToon } from '../engine/models.js';
import { box, overlaps, floorHeight, moveBody } from '../core/physics.js';
import { damp } from '../core/math.js';
import { outlineGeometry } from './props.js';
import { Boss } from './boss.js';
import { Gingerbread } from './gingerbread.js';

const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
inkMat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.035;'); };
const inked = (m) => { m.add(new THREE.Mesh(outlineGeometry(m.geometry), inkMat)); m.castShadow = true; return m; };

// ---- Springs ------------------------------------------------------------------------------------
function springModel() {
  const g = new THREE.Group();
  const base = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.25, 20), toon('#3a4556')));
  base.position.y = 0.12;
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 20), toon('#c9d1dd'));
  coil.rotation.x = Math.PI / 2; coil.position.y = 0.4;
  const coil2 = coil.clone(); coil2.position.y = 0.6;
  const pad = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.18, 24), toon('#ff4f7b')));
  pad.position.y = 0.8;
  const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.19, 20), toon('#ffffff'));
  dot.position.y = 0.8;
  g.add(base, coil, coil2, pad, dot);
  return { g, pad, dot, coils: [coil, coil2] };
}

export class Mechanics {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.audio = game.audio;
    this.particles = game.particles;
    this.springs = [];
    this.rollers = [];
    this.targets = [];
    this.gates = [];
    this.hostile = [];
    this.boss = null;
    this.group = new THREE.Group();
  }

  clear() {
    this.scene.remove(this.group);
    this.group = new THREE.Group();
    this.springs = []; this.rollers = []; this.targets = []; this.gates = []; this.hostile = [];
    this.boss = null;
  }

  build(level, data) {
    this.clear();
    this.scene.add(this.group);
    this.level = level;
    // Springs: [x, y, z, power]
    for (const [x, y, z, power = 21] of data.springs || []) {
      const m = springModel();
      m.g.position.set(x, y, z);
      this.group.add(m.g);
      const solid = box(x - 0.8, y, z - 0.8, x + 0.8, y + 0.88, z + 0.8, { style: 'spring' });
      level.solids.push(solid);
      this.springs.push({ x, y, z, power, solid, m, squash: 0 });
    }
    // Rolling tumbleweeds / boulders: { from, to, every, speed, model }
    for (const r of data.rollers || []) this.rollers.push({ ...r, timer: r.offset || 0, list: [] });
    // Gates that open when every target in their group is lit.
    for (const gt of data.gates || []) {
      const [x0, y0, z0, x1, y1, z1] = gt.b;
      const solid = box(x0, y0, z0, x1, y1, z1, { style: 'gate' });
      level.solids.push(solid);
      const bars = new THREE.Group();
      const n = Math.max(2, Math.round(Math.max(x1 - x0, z1 - z0) / 0.7));
      const alongX = (x1 - x0) > (z1 - z0);
      const cols = ['#e8453c', '#f28c28', '#f6d32d', '#52b95a', '#2f7fe0', '#8c55c8'];
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const bar = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, y1 - y0, 10), toon(cols[i % 6])));
        bar.position.set(alongX ? x0 + (x1 - x0) * t : (x0 + x1) / 2, (y0 + y1) / 2, alongX ? (z0 + z1) / 2 : z0 + (z1 - z0) * t);
        bars.add(bar);
      }
      const beam = inked(new THREE.Mesh(new THREE.BoxGeometry(alongX ? x1 - x0 + 0.4 : 0.4, 0.3, alongX ? 0.4 : z1 - z0 + 0.4), toon('#fffaf0')));
      beam.position.set((x0 + x1) / 2, y1 + 0.15, (z0 + z1) / 2);
      bars.add(beam);
      this.group.add(bars);
      this.gates.push({ id: gt.id || 'main', solid, bars, open: false, drop: 0, height: y1 - y0 });
    }
    // Targets: [x, y, z, gateId, model] — a bullseye on a pole, or a themed model
    // (lantern, jungle_bell, seal_stamp, ...) standing on the ground under (x, z).
    for (const [x, y, z, gateId = 'main', modelName] of data.targets || []) {
      const g = new THREE.Group();
      const themed = modelName ? makeMergedModel(modelName) : null;
      if (themed) {
        themed.position.y = floorAt(level, x, y, z) - y;
        g.add(themed);
      } else {
        const rings = ['#ffffff', '#e8453c', '#ffffff', '#e8453c'];
        rings.forEach((c, i) => {
          const d = new THREE.Mesh(new THREE.CylinderGeometry(0.7 - i * 0.16, 0.7 - i * 0.16, 0.12 + i * 0.02, 24), toon(c));
          d.rotation.z = Math.PI / 2;
          g.add(i === 0 ? inked(d) : d);
        });
        const pole = inked(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, y - floorAt(level, x, y, z), 8), toon('#fffaf0')));
        pole.position.y = -(y - floorAt(level, x, y, z)) / 2 - 0.1;
        g.add(pole);
      }
      g.position.set(x, y, z);
      this.group.add(g);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: '#ffe14d', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
      glow.scale.setScalar(3);
      g.add(glow);
      this.targets.push({ x, y, z, gateId, g, glow, on: false, spin: 0, themed: !!themed });
    }
    // Boss
    if (data.boss) this.boss = new (data.boss.type === 'gingerbread' ? Gingerbread : Boss)(this, data.boss);
  }

  targetsFor(id) { return this.targets.filter((t) => t.gateId === id); }

  // Called by the game for each hero shot; returns true if the shot hit something here.
  shotHits(s) {
    if (this.game.extras?.shotHits(s)) return true;
    for (const t of this.targets) {
      if (t.on) continue;
      if (Math.hypot(s.x - t.x, s.y - t.y, s.z - t.z) < 0.9 + (s.radius || 0)) {
        t.on = true;
        this.audio.play('gate');
        this.particles.burst(t.x, t.y, t.z, 20, ['#ffe14d', '#ffffff', '#ff6fae']);
        const group = this.targetsFor(t.gateId);
        const lit = group.filter((x) => x.on).length;
        this.game.events.toast?.(lit === group.length ? 'The gate is open!' : `Target ${lit} of ${group.length}!`);
        if (lit === group.length) this.openGate(t.gateId);
        return true;
      }
    }
    if (this.boss?.shotHits(s)) return true;
    return false;
  }

  openGate(id) {
    for (const g of this.gates) {
      if (g.id !== id || g.open) continue;
      g.open = true;
      g.solid.disabled = true;
      this.audio.play('checkpoint');
      this.game.rig.shake(0.2);
    }
  }

  // Aim assist: live targets count as things worth aiming at.
  aimables() {
    const list = this.targets.filter((t) => !t.on).map((t) => ({ x: t.x, y: t.y - 0.5, z: t.z, h: 1, alive: true, isTarget: true }));
    // (and flower buds waiting to be shot open)
    for (const b of this.game.extras?.blooms || []) if (!b.isOpen) list.push({ x: b.x, y: b.y - 0.2, z: b.z, h: 1, alive: true, isTarget: true });
    if (this.boss?.alive) list.push(this.boss.aimPoint());
    return list;
  }

  // opts: { gravity, model, explode (radius), size }
  fireHostile(x, y, z, dx, dy, dz, speed = 7, color = '#a78bff', opts = {}) {
    let mesh = opts.model ? makeMergedModel(opts.model) : null;
    if (!mesh) {
      mesh = new THREE.Mesh(opts.gravity ? new THREE.SphereGeometry(0.28, 12, 10) : new THREE.OctahedronGeometry(0.28, 0), toon(color, { emissive: color, emissiveIntensity: 0.5 }));
      inked(mesh);
    }
    if (opts.ball) mesh = pumpkin();
    mesh.scale.setScalar(opts.size || 1);
    mesh.position.set(x, y, z);
    this.group.add(mesh);
    this.hostile.push({ mesh, x, y, z, vx: dx * speed, vy: dy * speed, vz: dz * speed, life: 4, gravity: opts.gravity || 0, explode: opts.explode || 0, color });
    this.audio.play('enemyShoot');
  }

  update(dt, hero) {
    const game = this.game;
    // Springs.
    for (const s of this.springs) {
      s.squash = damp(s.squash, 0, 10, dt);
      s.m.pad.position.y = s.m.dot.position.y = 0.8 - s.squash * 0.35;
      s.m.coils.forEach((c, i) => { c.position.y = 0.4 + i * 0.2 - s.squash * (0.15 + i * 0.1); });
      if (hero.onGround && hero.ground === s.solid) {
        hero.vy = s.power;
        hero.bounced = true;
        hero.onGround = false; hero.ground = null; hero.coyote = 0;
        s.squash = 1;
        this.audio.play('bounce');
        this.particles.burst(s.x, s.y + 1, s.z, 10, ['#ff4f7b', '#ffffff']);
      }
    }
    // Rollers.
    for (const r of this.rollers) {
      r.timer -= dt;
      if (r.timer <= 0) {
        r.timer = r.every || 3;
        const m = (r.model || 'tumbleweed') === 'tumbleweed' ? makeTumbleweed() : makeMergedModel(r.model) || new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), toon('#c9a36b'));
        const holder = new THREE.Group();
        m.position.y = -0.47;
        const spin = new THREE.Group();
        spin.add(m);
        spin.position.y = 0.47;
        holder.add(spin);
        this.group.add(holder);
        const [fx, fy, fz] = r.from;
        const d = [r.to[0] - fx, r.to[1] - fy, r.to[2] - fz];
        const len = Math.hypot(...d);
        r.list.push({ holder, spin, x: fx, y: fy, z: fz, dir: d.map((v) => v / len), dist: 0, len, vy: 0, t: Math.random() * 6 });
      }
      for (const w of r.list) {
        const sp = r.speed || 5;
        w.t += dt;
        w.dist += sp * dt;
        w.x += w.dir[0] * sp * dt; w.z += w.dir[2] * sp * dt;
        w.x += Math.sin(w.t * 2) * (r.wobble || 0) * dt;
        // Bounce along the ground.
        w.vy -= 25 * dt;
        w.y += w.vy * dt;
        const fy = floorHeight(w.x, w.z, w.y + 0.6, this.level.solids);
        if (Number.isFinite(fy) && w.y <= fy) { w.y = fy; w.vy = 3 + Math.random() * 2.5; }
        w.holder.position.set(w.x, w.y, w.z);
        w.spin.rotation.z -= sp * dt / 0.47;
        w.holder.rotation.y = Math.atan2(-w.dir[2], w.dir[0]);
        if (hero.hurt <= 0 && Math.abs(hero.x - w.x) < 0.85 && Math.abs(hero.z - w.z) < 0.85 && hero.y < w.y + 0.85 && hero.y + hero.h > w.y) {
          if (hero.vy < -1 && hero.y > w.y + 0.5) { hero.vy = 11; hero.bounced = true; this.audio.play('bounce'); w.dist = w.len; this.particles.burst(w.x, w.y + 0.5, w.z, 12, ['#c9a36b', '#fff4dd']); }
          else game.hurt(1, { x: w.dir[0], z: w.dir[2] });
        }
        if (w.dist >= w.len || w.y < this.level.killY) { this.group.remove(w.holder); w.dead = true; }
      }
      r.list = r.list.filter((w) => !w.dead);
    }
    // Targets spin and glow when lit.
    for (const t of this.targets) {
      t.spin += dt * (t.on ? 6 : 0.8);
      if (t.themed) t.g.rotation.z = t.on ? Math.sin(t.spin * 2) * 0.12 : 0; else t.g.rotation.y = t.spin;
      t.glow.material.opacity = damp(t.glow.material.opacity, t.on ? 0.8 : 0, 4, dt);
    }
    // Gates sink into the ground when opened.
    for (const g of this.gates) {
      if (!g.open || g.drop >= g.height + 0.4) continue;
      g.drop = Math.min(g.height + 0.4, g.drop + dt * 3);
      g.bars.position.y = -g.drop;
    }
    // Hostile shots.
    for (const s of this.hostile) {
      s.life -= dt;
      s.vy -= s.gravity * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.mesh.position.set(s.x, s.y, s.z);
      s.mesh.rotation.x += dt * 5; s.mesh.rotation.y += dt * 4;
      if (Math.random() < 0.4) this.particles.spawn(s.x, s.y, s.z, '#c9b8ff', 0.4, 0.4);
      const sb = { min: [s.x - 0.25, s.y - 0.25, s.z - 0.25], max: [s.x + 0.25, s.y + 0.25, s.z + 0.25] };
      if (this.level.solids.some((b) => !b.disabled && !b.oneWay && overlaps(sb, b))) s.life = 0;
      if (hero.hurt <= 0 && Math.abs(hero.x - s.x) < 0.55 && Math.abs(hero.z - s.z) < 0.55 && s.y > hero.y && s.y < hero.y + hero.h) {
        s.life = 0;
        game.hurt(1, { x: Math.sign(s.vx) * 0.7, z: Math.sign(s.vz) * 0.7 });
      }
      if (s.life <= 0) {
        this.group.remove(s.mesh);
        this.particles.burst(s.x, s.y, s.z, s.explode ? 18 : 6, s.explode ? ['#ffa53a', '#ffe14d', '#2a2f36'] : [s.color || '#c9b8ff']);
        if (s.explode) {
          this.audio.play('pop');
          const d = Math.hypot(hero.x - s.x, hero.y + 0.8 - s.y, hero.z - s.z);
          if (d < s.explode && hero.hurt <= 0) game.hurt(1, { x: (hero.x - s.x) / (d || 1), z: (hero.z - s.z) / (d || 1) });
        }
      }
    }
    this.hostile = this.hostile.filter((s) => s.life > 0);
    this.boss?.update(dt, hero);
  }
}

// A bowling pumpkin: a ball with ribs, and a stem.
let pumpkinShape;
function pumpkin() {
  if (!pumpkinShape) {
    pumpkinShape = new THREE.SphereGeometry(0.28, 24, 10);
    const p = pumpkinShape.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + 0.09 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 6); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.85, p.getZ(i) * k); }
    pumpkinShape.computeVertexNormals();
  }
  const m = inked(new THREE.Mesh(pumpkinShape, toon('#ff8a1c', { emissive: '#ff6a00', emissiveIntensity: 0.25 })));
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.14, 6), toon('#4b8f3a'));
  stem.position.y = 0.28;
  m.add(stem);
  return m;
}

function floorAt(level, x, y, z) {
  const f = floorHeight(x, z, y, level.solids);
  return Number.isFinite(f) ? f : y - 2;
}

export { vertexColorToon, moveBody };
