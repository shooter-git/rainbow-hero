// World mechanics: bounce springs, rolling tumbleweeds, shoot-to-light targets that open
// gates, enemy shots, and the Prism Keeper boss.
import { makeTumbleweed } from './tumbleweed.js';
import { THREE, toon, sparkleTexture, INK } from '../engine/gfx.js';
import { makeMergedModel, vertexColorToon } from '../engine/models.js';
import { box, overlaps, floorHeight, moveBody } from '../core/physics.js';
import { damp, clamp } from '../core/math.js';
import { outlineGeometry } from './props.js';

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
    if (data.boss) this.boss = new Boss(this, data.boss);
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

function floorAt(level, x, y, z) {
  const f = floorHeight(x, z, y, level.solids);
  return Number.isFinite(f) ? f : y - 2;
}

// ---- Bosses ---------------------------------------------------------------------------------------
// One boss brain with personalities from the classic game (and the county fair's scarecrow). Every rainbow shot chips it; after
// a ground slam or a dive it sits dizzy for a moment and a stomp on its head does triple damage.
export const BOSS_TYPES = {
  prism: { model: 'boss_prism', keep: ['armL', 'armR'], name: 'The Prism Keeper', hp: 14, hitRadius: 1.6, height: 4.2, float: 0.3, pattern: ['slam', 'shards', 'slam', 'minions'], minion: 'crystal', shot: '#a78bff' },
  king: { model: 'boss_king', keep: ['armL', 'armR', 'crown'], name: 'The Scribble King', hp: 12, hitRadius: 1.9, height: 4.8, float: 0, walk: true, pattern: ['slam', 'shards', 'minions', 'slam'], minion: 'blob', shot: '#3a3f75' },
  moon: { model: 'boss_moon', keep: ['armL', 'armR'], name: 'The Eraser Moon', hp: 11, hitRadius: 2.4, height: 4.4, float: 3.2, pattern: ['rain', 'dive', 'shards', 'minions'], minion: 'bat', shot: '#ff8fc8' },
  scarecrow: { model: 'boss_scarecrow', keep: ['armL', 'armR'], name: 'The Scarecrow King', hp: 12, hitRadius: 1.7, height: 6, float: 0, walk: true, pattern: ['slam', 'shards', 'minions', 'slam'], minion: 'crow', shot: '#f2c94c' },
  wyrm: { model: 'boss_wyrm_head', keep: ['wingL', 'wingR'], name: 'The Wing Wyrm', hp: 16, hitRadius: 1.6, height: 2.4, float: 3.5, pattern: ['circle', 'dive', 'shards', 'minions'], minion: 'ember', shot: '#ffa53a', segments: 7 },
};

export class Boss {
  constructor(mech, def) {
    this.mech = mech;
    this.game = mech.game;
    this.def = def;
    const T = this.T = BOSS_TYPES[def.type || 'prism'];
    this.name = def.name || T.name;
    this.maxHp = def.hp || T.hp;
    this.hp = this.maxHp;
    this.x = def.x; this.y = def.y; this.z = def.z;
    this.home = { x: def.x, y: def.y, z: def.z };
    this.radius = def.radius || 9;
    this.hitRadius = T.hitRadius;
    this.height = T.height;
    this.alive = true;
    this.awake = false;
    this.state = 'idle';
    this.t = 0; this.stateT = 0; this.vy = 0; this.dizzy = 0; this.flash = 0; this.pattern = 0; this.fired = -1;
    this.air = T.float;
    this.holder = new THREE.Group();
    const model = makeMergedModel(T.model, { keep: T.keep });
    this.model = model || new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), toon('#a78bff'));
    this.parts = {};
    for (const n of T.keep) this.parts[n] = model?.getObjectByName(n);
    this.holder.add(this.model);
    this.holder.position.set(this.x, this.y + this.air, this.z);
    mech.group.add(this.holder);
    // Wing Wyrm body: segments that follow the head's path.
    this.segs = [];
    this.trail = [];
    for (let i = 0; i < (T.segments || 0); i++) {
      const last = i === T.segments - 1;
      const seg = makeMergedModel(last ? 'boss_wyrm_tail' : 'boss_wyrm_segment') || new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), toon('#ff8a5e'));
      seg.scale.setScalar(1 - i * 0.06);
      mech.group.add(seg);
      this.segs.push(seg);
    }
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.6, 48), new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    mech.group.add(this.ring);
    this.ringR = 0; this.ringHit = false;
    this.stars = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const st = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: '#ffe14d', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      st.scale.setScalar(0.7);
      this.stars.add(st);
    }
    this.stars.visible = false;
    this.holder.add(this.stars);
  }

  get py() { return this.holder.position.y; }
  aimPoint() { return { x: this.x, y: this.py + this.height * 0.25, z: this.z, h: this.height * 0.6, alive: this.alive, isBoss: true }; }

  wake() {
    if (this.awake) return;
    this.awake = true;
    this.game.events.boss?.({ name: this.name, hp: this.hp, max: this.maxHp });
    this.game.audio.play('roar');
    this.game.events.music?.('boss');
    this.game.rig.shake(0.4);
    this.setState('drift');
  }

  setState(s) { this.state = s; this.stateT = 0; this.fired = -1; }

  damage(n) {
    if (!this.alive) return;
    this.hp = Math.max(0, this.hp - n);
    this.flash = 0.15;
    this.game.audio.play('bosshit');
    this.game.events.boss?.({ name: this.name, hp: this.hp, max: this.maxHp });
    if (this.hp <= 0) this.defeat();
  }

  shotHits(s) {
    if (!this.alive || !this.awake) return false;
    const r = this.hitRadius + (s.radius || 0);
    if (Math.hypot(s.x - this.x, s.z - this.z) < r && s.y > this.py - 0.5 - (s.radius || 0) && s.y < this.py + this.height + (s.radius || 0)) {
      this.damage(Math.min(3, s.dmg || 1));
      this.game.particles.burst(s.x, s.y, s.z, 8, ['#c9b8ff', '#ffffff']);
      return true;
    }
    // The Wing Wyrm's body segments shield the head but still take a hit.
    for (const seg of this.segs) {
      if (Math.hypot(s.x - seg.position.x, s.y - seg.position.y, s.z - seg.position.z) < 0.9) { this.game.particles.burst(s.x, s.y, s.z, 5, ['#ffffff']); return true; }
    }
    return false;
  }

  defeat() {
    this.alive = false;
    this.game.audio.play('win');
    this.game.rig.shake(0.6);
    this.game.particles.burst(this.x, this.py + 2, this.z, 80, ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'], 10);
    this.game.events.boss?.(null);
    this.game.events.music?.(this.game.levelData.music);
    this.game.events.toast?.('You did it! The path home is open!');
    if (this.def.opens) this.mech.openGate(this.def.opens);
    this.holder.visible = false;
    for (const seg of this.segs) seg.visible = false;
    for (const e of this.game.enemies.list) if (e.fromBoss) e.alive = false;
  }

  keepInArena(margin = 2) {
    const hx = this.x - this.home.x, hz = this.z - this.home.z, hd = Math.hypot(hx, hz);
    if (hd > this.radius - margin) { this.x = this.home.x + hx / hd * (this.radius - margin); this.z = this.home.z + hz / hd * (this.radius - margin); }
  }

  shootAt(hero, speed, opts = {}) {
    const oy = this.py + this.height * 0.6;
    const tx = hero.x - this.x, ty = hero.y + 1 - oy, tz = hero.z - this.z;
    const m = Math.hypot(tx, ty, tz) || 1;
    this.mech.fireHostile(this.x + tx / m * 1.5, oy, this.z + tz / m * 1.5, tx / m, ty / m + (opts.arc ? 0.5 : 0), tz / m, speed, this.T.shot, { gravity: opts.arc ? 10 : 0, size: 1.2 });
  }

  update(dt, hero) {
    if (!this.alive) return;
    this.t += dt; this.stateT += dt;
    const T = this.T;
    const dx = hero.x - this.x, dz = hero.z - this.z;
    const dist = Math.hypot(dx, dz);
    if (!this.awake) {
      this.holder.position.y = this.y + this.air + Math.sin(this.t * 1.5) * 0.15;
      this.followSegments(dt);
      if (dist < this.radius) this.wake();
      return;
    }
    const face = Math.atan2(-dz, dx);
    this.holder.rotation.y = damp(this.holder.rotation.y, face, 3, dt);
    for (const [i, n] of ['armL', 'armR', 'wingL', 'wingR'].entries()) {
      const p = this.parts[n];
      if (p) p.rotation.x = (i % 2 ? -1 : 1) * (n.startsWith('wing') ? 0.4 + Math.sin(this.t * 8) * 0.5 : Math.sin(this.t * 2 + i) * 0.25);
    }
    const phase2 = this.hp <= this.maxHp / 2;
    let targetY = this.y + this.air;

    switch (this.state) {
      case 'drift': {
        const sp = (phase2 ? 2.4 : 1.6) * (T.walk ? 0.9 : 1);
        if (dist > 3.5) { this.x += (dx / dist) * sp * dt; this.z += (dz / dist) * sp * dt; }
        this.keepInArena();
        targetY += Math.sin(this.t * 2) * 0.25;
        if (T.walk) targetY = this.y + Math.abs(Math.sin(this.t * 4)) * 0.25;
        if (this.stateT > (phase2 ? 2.2 : 3.2)) this.setState(T.pattern[this.pattern++ % T.pattern.length]);
        break;
      }
      case 'slam': {
        if (this.stateT < 0.1) this.vy = 13;
        this.vy -= 26 * dt;
        targetY = null;
        this.holder.position.y += this.vy * dt;
        if (this.holder.position.y <= this.y && this.stateT > 0.3) this.land(phase2);
        break;
      }
      case 'dive': {
        // Swoop down to where the hero was, skid along the ground, then sit dizzy.
        if (this.stateT < dt * 1.5) { this.diveTo = { x: hero.x, z: hero.z }; this.game.audio.play('whoosh'); }
        const tx = this.diveTo.x - this.x, tz = this.diveTo.z - this.z, d = Math.hypot(tx, tz);
        if (d > 0.5) { this.x += tx / d * 11 * dt; this.z += tz / d * 11 * dt; }
        targetY = this.y + Math.max(0, this.air * (1 - this.stateT / 0.8));
        if (this.stateT > 0.9) { this.holder.position.y = this.y; this.land(phase2); }
        this.keepInArena(1);
        break;
      }
      case 'dizzy': {
        this.dizzy -= dt;
        targetY = this.y;
        this.stars.visible = true;
        this.stars.children.forEach((st, i) => { const a = this.t * 3 + (i / 5) * Math.PI * 2; st.position.set(Math.cos(a) * 1.2, this.height + 0.2, Math.sin(a) * 1.2); });
        if (this.dizzy <= 0) { this.stars.visible = false; this.setState('drift'); }
        break;
      }
      case 'shards': {
        const n = phase2 ? 5 : 3, every = 0.55;
        const k = Math.floor(this.stateT / every);
        if (k > this.fired && k < n) { this.fired = k; this.shootAt(hero, phase2 ? 8 : 6.5, { arc: T.walk }); }
        if (this.stateT > n * every + 0.6) this.setState('drift');
        break;
      }
      case 'rain': {
        // Shards fall from the sky around the hero; the shadow rings show where.
        const n = phase2 ? 5 : 4, every = 0.5;
        const k = Math.floor(this.stateT / every);
        if (k > this.fired && k < n) {
          this.fired = k;
          const a = Math.random() * Math.PI * 2, r = k === 0 ? 0 : 1 + Math.random() * 3;
          this.mech.fireHostile(hero.x + Math.cos(a) * r, hero.y + 12, hero.z + Math.sin(a) * r, 0, -1, 0, 7, T.shot, { size: 1.3, explode: 1.3 });
        }
        if (this.stateT > n * every + 1) this.setState('drift');
        break;
      }
      case 'circle': {
        // Fly around the arena, spitting fireballs.
        const a = this.t * (phase2 ? 0.9 : 0.7);
        this.x = damp(this.x, this.home.x + Math.cos(a) * (this.radius - 3), 2, dt);
        this.z = damp(this.z, this.home.z + Math.sin(a) * (this.radius - 3), 2, dt);
        const k = Math.floor(this.stateT / 0.7);
        if (k > this.fired) { this.fired = k; this.shootAt(hero, 7, { arc: true }); }
        if (this.stateT > 4) this.setState('drift');
        break;
      }
      case 'minions': {
        if (this.stateT < dt * 1.5) {
          const count = this.game.enemies.list.filter((e) => e.alive && e.fromBoss).length;
          for (let i = 0; i < Math.min(2, 4 - count); i++) {
            const a = Math.random() * Math.PI * 2;
            const e = this.game.enemies.spawn([T.minion, this.x + Math.cos(a) * 3, this.y + 2, this.z + Math.sin(a) * 3, { range: 6 }], this.game.level);
            e.fromBoss = true;
            e.lane = false;
          }
          this.game.audio.play('powerup');
        }
        if (this.stateT > 1.2) this.setState('drift');
        break;
      }
      default: this.setState('drift');
    }
    if (targetY !== null) this.holder.position.y = damp(this.holder.position.y, targetY, 5, dt);
    this.holder.position.x = this.x; this.holder.position.z = this.z;
    this.flash = Math.max(0, this.flash - dt);
    this.model.scale.setScalar(this.flash > 0 ? 1.06 : 1);
    this.followSegments(dt);

    // Shock ring after a slam.
    if (this.ringR > 0) {
      this.ringR += dt * 7;
      this.ring.position.set(this.x, this.y + 0.08, this.z);
      this.ring.scale.setScalar(this.ringR / 0.6);
      this.ring.material.opacity = clamp(1 - this.ringR / 13, 0, 0.9);
      const hd = Math.hypot(hero.x - this.x, hero.z - this.z);
      if (!this.ringHit && Math.abs(hd - this.ringR) < 0.7 && hero.y < this.y + 0.6 && hero.hurt <= 0) {
        this.ringHit = true;
        this.game.hurt(1, { x: (hero.x - this.x) / (hd || 1), z: (hero.z - this.z) / (hd || 1) });
      }
      if (this.ringR > 13) { this.ringR = 0; this.ring.material.opacity = 0; }
    }

    // Body contact: stomp on the head when dizzy, otherwise it bumps you away.
    const top = this.py + this.height;
    if (dist < this.hitRadius + 0.2 && hero.y < top + 0.3 && hero.y + hero.h > this.py) {
      if (hero.vy < -1 && hero.y > top - 1.2) {
        hero.vy = 15;
        hero.bounced = true;
        this.game.audio.play('bounce');
        this.damage(this.state === 'dizzy' ? 3 : 1);
        if (this.state === 'dizzy') { this.dizzy = 0; this.stars.visible = false; this.setState('drift'); }
      } else if (hero.hurt <= 0) {
        this.game.hurt(1, { x: dx / (dist || 1), z: dz / (dist || 1) });
      }
    }
    for (const seg of this.segs) {
      if (hero.hurt <= 0 && Math.hypot(hero.x - seg.position.x, hero.z - seg.position.z) < 0.9 && Math.abs(hero.y + 0.8 - seg.position.y) < 1) this.game.hurt(1, { x: Math.sign(hero.x - seg.position.x), z: Math.sign(hero.z - seg.position.z) });
    }
  }

  land(phase2) {
    this.game.audio.play('land', { volume: 1 });
    this.game.rig.shake(0.5);
    this.game.particles.burst(this.x, this.y + 0.3, this.z, 30, ['#c9b8ff', '#ffffff', '#ffe14d'], 7);
    this.ringR = 1.2; this.ringHit = false;
    this.dizzy = phase2 ? 2.2 : 3;
    this.setState('dizzy');
  }

  followSegments() {
    if (!this.segs.length) return;
    const p = this.holder.position;
    const last = this.trail[0];
    if (!last || Math.hypot(last.x - p.x, last.y - p.y, last.z - p.z) > 0.35) this.trail.unshift({ x: p.x, y: p.y + 0.8, z: p.z });
    if (this.trail.length > 80) this.trail.length = 80;
    this.segs.forEach((seg, i) => {
      const q = this.trail[Math.min(this.trail.length - 1, (i + 1) * 3)] || { x: p.x - i, y: p.y, z: p.z };
      seg.position.set(q.x, q.y, q.z);
      const nxt = this.trail[Math.max(0, (i + 1) * 3 - 1)] || q;
      seg.rotation.y = Math.atan2(-(nxt.z - q.z), nxt.x - q.x);
    });
  }
}

export { Boss as PrismBoss };

export { vertexColorToon, moveBody };
