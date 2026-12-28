// The hero's throwables: one projectile engine that runs every weapon in catalog.js from its
// behavior flags (arcs, boomerangs, homing, beams, chain zaps, swarms, meteors, clouds...).
import { THREE, toon, sparkleTexture } from '../engine/gfx.js';
import { makeMergedModel, hasModel } from '../engine/models.js';
import { overlaps, floorHeight } from '../core/physics.js';
import { forwardOf, wrapAngle, clamp } from '../core/math.js';

const RAINBOW = ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'];
// A crunchy golden Beaver Nugget (the pieces a nugget bag bursts into).
let nuggetGeo = null;
function nuggetMesh() {
  nuggetGeo ||= (() => { const g = new THREE.IcosahedronGeometry(0.17, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.35 * Math.abs(Math.sin(i * 12.9898)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.85, p.getZ(i) * k); } g.computeVertexNormals(); return g; })();
  return new THREE.Mesh(nuggetGeo, toon(Math.random() < 0.5 ? '#e0a03a' : '#d08a2a', { flatShading: true, emissive: '#7a4a1a', emissiveIntensity: 0.15 }));
}
const TINT = {
  rainbow: null, crayon: '#e8453c', bubble: '#9fe7ff', star: '#ffd23f', confetti: null, banana: '#ffe14d', rocket: '#ff6b5e',
  vortex: '#b76ef0', chicken: '#fff4dd', lightning: '#ffe14d', ducks: '#ffd23f', unicorn: '#ff9ee6', meteor: '#ff8a2a',
  tornado: '#c9d1dd', disco: '#e6ecff', firework: '#ff4fd8', gumball: '#b76ef0', melon: '#5fcf66', piano: '#2a2f36',
  yoyo: '#ff4f7b', paint: '#4aa8ff', sneaker: '#e8453c', plane: '#ffffff', pop: '#7fe3f5', horseshoe: '#ffc94d',
  pizza: '#ffb02e', glitter: '#ffb8e0', feather: '#b3f0ff', lollipop: '#ff6fae', nuggets: '#ffd23f',
};

export class Arsenal {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.particles = game.particles;
    this.audio = game.audio;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.list = [];
    this.areas = [];
    this.fx = [];
    this.n = 0;
    this.ball = new THREE.SphereGeometry(0.22, 12, 10);
  }

  clear() {
    this.scene.remove(this.group);
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.list = []; this.areas = []; this.fx = [];
  }

  // ---- Visuals ---------------------------------------------------------------------------
  shotMesh(def, color, scale = 1) {
    const g = new THREE.Group();
    // Suit shots bring their own little model (def.mesh); toys use their Blender model.
    const custom = def.mesh ? def.mesh(color) : null;
    const model = custom || (hasModel(`weapon_${def.id}`) ? makeMergedModel(`weapon_${def.id}`, { keep: def.keep || [] }) : null);
    if (def.trap) { const jack = model?.getObjectByName('jack'); if (jack) jack.visible = false; }
    if (model) {
      model.scale.setScalar((custom ? 1 : 0.9) * scale * (def.size || 1));
      g.add(model);
    } else {
      const m = new THREE.Mesh(this.ball, new THREE.MeshBasicMaterial({ color }));
      m.scale.setScalar(scale * (def.size || 1));
      g.add(m);
    }
    if (def.glow !== false) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
      glow.scale.setScalar(1.3 * scale);
      g.add(glow);
    }
    g.userData.spin = def.spin ?? !['rocket', 'plane', 'meteor', 'firework', 'banana', 'feather', 'lightning'].includes(def.id);
    g.userData.model = model;
    // Flat toys (the frisbee) fly tipped up a little so they show from the side too.
    if (def.tilt && model) { const t = new THREE.Group(); g.remove(model); t.add(model); t.rotation.x = def.tilt; g.add(t); }
    this.group.add(g);
    return g;
  }

  // ---- Firing ----------------------------------------------------------------------------
  // o: origin {x,y,z}; yaw: facing; target: optional enemy/aim point; opts: { dmgMul, power }
  fire(def, o, yaw, target, opts = {}) {
    const h = this.game.hero;
    const color = TINT[def.id] || RAINBOW[this.n++ % RAINBOW.length];
    const dmg = (def.dmg || 1) * (opts.dmgMul || 1);
    const aimDir = (tx, ty, tz) => { const dx = tx - o.x, dy = ty - o.y, dz = tz - o.z; const m = Math.hypot(dx, dy, dz) || 1; return [dx / m, dy / m, dz / m]; };
    let base = target ? aimDir(target.x, target.y + (target.h || 1) * 0.5, target.z) : [forwardOf(yaw).x, 0, forwardOf(yaw).z];

    if (def.melee) { this.melee(def, o, yaw, dmg); return; }
    if (def.beam) { this.beam(def, o, base, dmg, color); return; }
    if (def.chain) { this.chainZap(def, o, yaw, dmg); return; }
    if (def.meteor) {
      // Drop from the sky onto the target (or a spot just ahead).
      const t = target || { x: o.x + forwardOf(yaw).x * 8, y: h.y, z: o.z + forwardOf(yaw).z * 8, h: 0 };
      const from = { x: t.x - 3, y: t.y + 12, z: t.z };
      const d = [t.x - from.x, t.y - from.y, t.z - from.z], m = Math.hypot(...d);
      this.spawn(def, from, d.map((v) => v / m), color, dmg, { speed: 20, scale: 1.4 });
      this.audio.play('whoosh', { volume: 0.4 });
      return;
    }
    const count = def.swarm || def.count || 1;
    for (let i = 0; i < count; i++) {
      let dir = base;
      if (count > 1) {
        const off = def.swarm ? (Math.random() - 0.5) * 1.2 : (i - (count - 1) / 2) * (def.spread || 0.2);
        const hy = Math.atan2(-base[2], base[0]) + off;
        const flat = Math.hypot(base[0], base[2]);
        dir = [Math.cos(hy) * flat, base[1] + (def.swarm ? Math.random() * 0.3 : 0), -Math.sin(hy) * flat];
      }
      if (def.lift) dir = [dir[0], dir[1] + def.lift, dir[2]];
      const m = Math.hypot(...dir) || 1;
      this.spawn(def, o, dir.map((v) => v / m), color, dmg, { scale: def.swarm ? 0.7 : 1, target });
    }
    if (!opts.quiet) this.audio.play('shoot', { volume: 0.7, pitch: def.id === 'gumball' ? 4 : def.id === 'star' ? -3 : 0 });
  }

  spawn(def, o, dir, color, dmg, { scale = 1, target = null, speed } = {}) {
    const sp = speed || def.speed || 18;
    const mesh = this.shotMesh(def, color, scale);
    mesh.position.set(o.x, o.y, o.z);
    const s = {
      def, mesh, color, dmg, x: o.x, y: o.y, z: o.z, vx: dir[0] * sp, vy: dir[1] * sp, vz: dir[2] * sp,
      life: def.life || (def.returns ? 1.6 : 1.2), age: 0, hits: new Set(), returning: false,
      bounces: def.bounce || 0, target, retargets: def.retarget || 0, dragged: [],
    };
    this.list.push(s);
    return s;
  }

  // ---- Instant attacks ---------------------------------------------------------------------
  targetsNear(x, y, z, r) {
    return this.game.enemies.list.filter((e) => e.alive && Math.hypot(e.x - x, e.z - z) < r + e.hw && Math.abs(e.y + e.h / 2 - y) < r + e.h / 2);
  }

  hit(e, s, dmg = s.dmg, dir = null) {
    let d = dir || { x: Math.sign(s.vx || 1) * 0.7, z: Math.sign(s.vz || 0) * 0.7 };
    if (s.def.knock) {
      // Big knockback (beach ball): shove along the shot's path and pop them up a little.
      const m = Math.hypot(s.vx || 0, s.vz || 0) || 1;
      d = { x: (s.vx || 0) / m * s.def.knock, z: (s.vz || 0) / m * s.def.knock };
      if (e.def?.kind !== 'flyer') e.vy = Math.max(e.vy || 0, 6);
    }
    if (s.def.stun) e.stun = Math.max(e.stun || 0, s.def.stun);
    if (s.def.freeze) { e.stun = Math.max(e.stun || 0, s.def.freeze); e.frozen = s.def.freeze; }
    if (s.def.hitBurst) this.particles.burst(e.x, e.y + e.h / 2, e.z, 10, s.def.hitBurst, 4);
    if (s.def.hitSound) this.audio.play(s.def.hitSound);
    if (this.game.enemies.hit(e, dmg, d)) this.game.dropSparkles(e);
  }

  melee(def, o, yaw, dmg) {
    const f = forwardOf(yaw);
    const cx = o.x + f.x * def.melee * 0.55, cz = o.z + f.z * def.melee * 0.55;
    for (const e of this.targetsNear(cx, o.y, cz, def.melee * 0.7)) this.hit(e, { def, dmg, vx: f.x, vz: f.z }, dmg, { x: f.x * 1.5, z: f.z * 1.5 });
    this.game.mech.shotHits({ x: cx, y: o.y, z: cz, dmg, radius: def.melee * 0.6 });
    if (def.punch) {
      // A punch: a quick burst of stars and a little ring at the fist, no swoosh.
      this.particles.burst(cx, o.y, cz, 12, ['#ffe14d', '#ffffff', '#ff5e5e'], 5);
      this.ring(cx, o.y, cz, 0.8, '#ffffff');
      this.audio.play('bosshit', { volume: 0.6, pitch: 3 });
    } else if (def.kick) {
      this.kickArc(o.x, o.y, o.z, yaw);
      this.particles.burst(cx, o.y + 0.3, cz, 10, ['#ffe14d', '#ffffff', '#ff6b5e'], 4);
      this.audio.play('bosshit', { volume: 0.5, pitch: 6 });
    } else {
      this.swoosh(cx, o.y, cz, yaw, '#ffffff');
      this.audio.play('bounce', { volume: 0.5, pitch: 5 });
    }
  }

  swoosh(x, y, z, yaw, color) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.08, 6, 20, Math.PI), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.set(x, y, z);
    m.rotation.set(Math.PI / 2, 0, yaw - Math.PI / 2);
    this.group.add(m);
    this.fx.push({ mesh: m, t: 0.25, max: 0.25, grow: 1.6 });
  }

  // The path of a kicking foot: an arc in front of the hero, low to high.
  kickArc(x, y, z, yaw) {
    const geo = new THREE.TorusGeometry(1.0, 0.09, 6, 18, 2.2);
    geo.rotateZ(-1.2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false }));
    m.position.set(x, y - 0.1, z);
    m.rotation.y = yaw;
    this.group.add(m);
    this.fx.push({ mesh: m, t: 0.22, max: 0.22, grow: 0.3 });
  }

  beam(def, o, dir, dmg, color) {
    const len = def.beam;
    for (const e of this.game.enemies.list) {
      if (!e.alive) continue;
      const px = e.x - o.x, py = e.y + e.h / 2 - o.y, pz = e.z - o.z;
      const t = px * dir[0] + py * dir[1] + pz * dir[2];
      if (t < 0 || t > len) continue;
      const dx = px - dir[0] * t, dy = py - dir[1] * t, dz = pz - dir[2] * t;
      if (Math.hypot(dx, dy, dz) < 1 + e.hw) this.hit(e, { def, dmg, vx: dir[0], vz: dir[2] }, dmg);
    }
    for (let t = 1; t < len; t += 1) if (this.game.mech.shotHits({ x: o.x + dir[0] * t, y: o.y + dir[1] * t, z: o.z + dir[2] * t, dmg })) break;
    const geo = new THREE.CylinderGeometry(0.22, 0.22, len, 10, 1, true);
    geo.translate(0, len / 2, 0);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(o.x, o.y, o.z);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir));
    this.group.add(m);
    this.fx.push({ mesh: m, t: 0.35, max: 0.35, colors: RAINBOW });
    this.audio.play('whoosh', { volume: 0.6 });
    this.game.rig.shake(0.12);
  }

  chainZap(def, o, yaw, dmg) {
    const hit = new Set();
    let from = o;
    const pts = [new THREE.Vector3(o.x, o.y, o.z)];
    for (let i = 0; i < def.chain; i++) {
      let best = null, bd = i === 0 ? def.range : 6;
      for (const e of this.game.enemies.list) {
        if (!e.alive || hit.has(e)) continue;
        const d = Math.hypot(e.x - from.x, e.y - from.y, e.z - from.z);
        if (i === 0) {
          const a = Math.abs(wrapAngle(Math.atan2(-(e.z - o.z), e.x - o.x) - yaw));
          if (a > 0.8) continue;
        }
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      hit.add(best);
      this.hit(best, { def, dmg, vx: best.x - from.x, vz: best.z - from.z }, dmg);
      from = { x: best.x, y: best.y + best.h / 2, z: best.z };
      pts.push(new THREE.Vector3(from.x, from.y, from.z));
    }
    if (pts.length === 1) { const f = forwardOf(yaw); pts.push(new THREE.Vector3(o.x + f.x * 6, o.y, o.z + f.z * 6)); this.game.mech.shotHits({ x: o.x + f.x * 5, y: o.y, z: o.z + f.z * 5, dmg, radius: 1.5 }); }
    // Zig-zag bolt between the points.
    const zig = [];
    for (let i = 0; i < pts.length - 1; i++) {
      for (let k = 0; k < 6; k++) {
        const p = pts[i].clone().lerp(pts[i + 1], k / 6);
        if (k) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6));
        zig.push(p);
      }
    }
    zig.push(pts[pts.length - 1]);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(zig), new THREE.LineBasicMaterial({ color: '#fff27a', transparent: true }));
    this.group.add(line);
    this.fx.push({ mesh: line, t: 0.3, max: 0.3 });
    this.audio.play('shoot', { volume: 0.8, pitch: 7 });
  }

  // Bounce off a wall: flip whichever direction of travel ran into it.
  ricochet(s, dt, solids) {
    const blocked = (x, y, z) => solids.some((b) => !b.oneWay && !b.disabled && overlaps({ min: [x - 0.25, y - 0.25, z - 0.25], max: [x + 0.25, y + 0.25, z + 0.25] }, b));
    const px = s.x - s.vx * dt, py = s.y - s.vy * dt, pz = s.z - s.vz * dt;
    if (!blocked(px, s.y, s.z)) s.vx = -s.vx;
    else if (!blocked(s.x, s.y, pz)) s.vz = -s.vz;
    else if (!blocked(s.x, py, s.z)) s.vy = -s.vy;
    else { s.vx = -s.vx; s.vz = -s.vz; }
    s.x = px; s.y = py; s.z = pz;
    s.rico--;
    s.hits.clear();
    s.life = Math.max(s.life, 0.6);
    this.particles.burst(s.x, s.y, s.z, 6, ['#ffffff', s.color], 3);
    this.audio.play('bounce', { volume: 0.35, pitch: 5 });
  }

  // Jack-in-the-box: settle where it landed, lid shut, and wait.
  setTrap(s, fy) {
    s.trapped = true;
    s.vx = s.vy = s.vz = 0;
    s.y = fy + 0.14 * (s.def.size || 1);
    s.life = s.def.trap.life;
    s.mesh.position.set(s.x, s.y, s.z);
    s.mesh.rotation.set(0, Math.atan2(this.game.hero.z - s.z, s.x - this.game.hero.x) + Math.PI, 0);
    s.jack = s.mesh.getObjectByName('jack');
    s.lid = s.mesh.getObjectByName('lid');
    if (s.jack) { s.jack.scale.set(1, 0.05, 1); s.jack.visible = false; }
    this.audio.play('land', { volume: 0.6 });
    this.particles.burst(s.x, s.y, s.z, 6, ['#ffffff', '#d9dde4'], 2);
  }

  trapStep(s, dt) {
    const T = s.def.trap;
    if (s.sprung === undefined) {
      // Wind-up wobble while waiting.
      s.mesh.rotation.z = Math.sin(s.age * 9) * 0.04;
      if (Math.random() < 0.03) this.particles.spawn(s.x, s.y + 0.4, s.z, '#ffdf3d', 0.25, 0.4, 0, 1, 0);
      const near = this.game.enemies.list.find((e) => e.alive && Math.hypot(e.x - s.x, e.z - s.z) < T.radius && Math.abs(e.y - s.y) < 2.5);
      const boss = this.game.mech.boss;
      const bossNear = boss?.alive && boss.awake && Math.hypot(boss.x - s.x, boss.z - s.z) < T.radius + (boss.hitRadius || 1);
      if (!near && !bossNear) return;
      // BOING! Everything close gets bopped up in the air.
      s.sprung = 0;
      if (s.jack) s.jack.visible = true;
      for (const e of this.targetsNear(s.x, s.y + 0.5, s.z, T.radius)) {
        if (e.def?.kind !== 'flyer') e.vy = 11;
        e.stun = Math.max(e.stun || 0, 1.2);
        if (this.game.enemies.hit(e, s.dmg, { x: (e.x - s.x) * 0.5, z: (e.z - s.z) * 0.5 })) this.game.dropSparkles(e);
      }
      this.game.mech.shotHits({ x: s.x, y: s.y + 0.8, z: s.z, dmg: s.dmg, radius: T.radius });
      this.particles.burst(s.x, s.y + 0.8, s.z, 24, RAINBOW, 7);
      this.ring(s.x, s.y + 0.05, s.z, T.radius, '#ffdf3d');
      this.audio.play('bounce', { volume: 1, pitch: -4 });
      this.audio.play('pop', { volume: 0.6 });
      this.game.rig.shake(0.15);
      s.life = Math.min(s.life, 1.6);
      return;
    }
    s.sprung += dt;
    const k = s.sprung;
    // The jack shoots up with a springy overshoot and the lid flies open.
    const up = k < 0.12 ? k / 0.12 * 1.5 : 1 + Math.sin(k * 26) * Math.exp(-k * 5) * 0.4;
    if (s.jack) s.jack.scale.set(1, Math.max(0.05, up), 1);
    if (s.lid) s.lid.rotation.z = Math.min(2.1, k * 18);
    s.mesh.rotation.z = 0;
  }

  // ---- Effects when a shot ends -----------------------------------------------------------
  burst(s) {
    const def = s.def;
    if (def.explode) {
      for (const e of this.targetsNear(s.x, s.y, s.z, def.explode)) if (!s.hits.has(e)) this.hit(e, s);
      this.game.mech.shotHits({ x: s.x, y: s.y, z: s.z, dmg: s.dmg, radius: def.explode });
      this.particles.burst(s.x, s.y, s.z, 22, def.blastColors || (def.id === 'disco' ? ['#ffffff', '#b8f0ff', '#ffb8e0'] : RAINBOW), 7);
      this.ring(s.x, s.y, s.z, def.explode, s.color);
      this.audio.play(def.burstSound || 'pop', { volume: 0.9 });
      this.game.rig.shake(0.15);
    }
    if (def.split && !s.child) {
      for (let i = 0; i < def.split; i++) {
        const a = (i / def.split) * Math.PI * 2;
        const c = this.spawn({ ...def, split: 0, explode: def.id === 'firework' ? 1.2 : 0, gravity: 12, life: def.splitAs ? 1.1 : 0.7, id: def.id, ...(def.splitAs === 'nugget' ? { mesh: nuggetMesh, glow: false, bounce: 2, size: 1 } : {}) }, { x: s.x, y: s.y + 0.3, z: s.z }, [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8], RAINBOW[i % 6], 1, { scale: 0.6, speed: 7 });
        c.child = true;
      }
    }
    if (def.cloud) this.areas.push(this.area('cloud', s.x, s.y, s.z, def.cloud, 3, def));
    if (def.puddle) {
      const fy = floorHeight(s.x, s.z, s.y + 0.5, this.game.level.solids);
      this.areas.push(this.area('puddle', s.x, Number.isFinite(fy) ? fy : s.y, s.z, def.puddle, 4, def));
    }
  }

  ring(x, y, z, r, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.5, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set(x, y, z);
    m.rotation.x = -Math.PI / 2;
    this.group.add(m);
    this.fx.push({ mesh: m, t: 0.35, max: 0.35, grow: r * 2 });
  }

  area(kind, x, y, z, r, t, def) {
    const mesh = kind === 'cloud'
      ? new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), new THREE.MeshBasicMaterial({ color: '#ffd6f0', transparent: true, opacity: 0.35, depthWrite: false }))
      : new THREE.Mesh(new THREE.CircleGeometry(r, 24), toon(def.puddleColor || '#4aa8ff', { transparent: true, opacity: 0.85 }));
    if (kind === 'puddle') { mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y + 0.04, z); } else mesh.position.set(x, y, z);
    this.group.add(mesh);
    return { kind, x, y, z, r, t, max: t, mesh, def, tick: 0 };
  }

  // ---- Per-step update ---------------------------------------------------------------------
  update(dt) {
    const game = this.game, h = game.hero, level = game.level, enemies = game.enemies.list;
    for (const s of this.list) {
      const def = s.def;
      s.age += dt;
      s.life -= dt;
      if (s.trapped) {
        this.trapStep(s, dt);
        if (s.life <= 0 && !s.done) { s.done = true; this.particles.burst(s.x, s.y + 0.3, s.z, 10, ['#ffffff', '#ffdf3d', '#ff4d4d'], 3); }
        continue;
      }
      // Steering.
      if (def.homing && !s.returning) {
        let tgt = s.target && s.target.alive ? s.target : null;
        if (!tgt) {
          let bd = 14;
          for (const e of enemies) {
            if (!e.alive || s.hits.has(e)) continue;
            const d = Math.hypot(e.x - s.x, e.z - s.z);
            if (d < bd) { bd = d; tgt = e; }
          }
          s.target = tgt;
        }
        if (tgt) {
          const sp = Math.hypot(s.vx, s.vy, s.vz) || 1;
          const dx = tgt.x - s.x, dy = tgt.y + tgt.h / 2 - s.y, dz = tgt.z - s.z, m = Math.hypot(dx, dy, dz) || 1;
          const k = Math.min(1, def.homing * dt);
          s.vx += (dx / m * sp - s.vx) * k; s.vy += (dy / m * sp - s.vy) * k; s.vz += (dz / m * sp - s.vz) * k;
        }
      }
      if (def.returns && !s.returning && (s.age > 0.45 || s.life < 0.8)) s.returning = true;
      if (s.returning) {
        const dx = h.x - s.x, dy = h.y + 1.1 - s.y, dz = h.z - s.z, m = Math.hypot(dx, dy, dz) || 1;
        const sp = (def.speed || 16) * 1.15;
        s.vx = dx / m * sp; s.vy = dy / m * sp; s.vz = dz / m * sp;
        for (const e of s.dragged) if (e.alive) { e.x += s.vx * dt * 0.8; e.z += s.vz * dt * 0.8; }
        if (m < 0.9) {
          s.life = 0; s.caught = true;
          if (def.heal && h.health < h.maxHealth && (game.time || 0) - (this.lastHeal || -99) > 4) {
            this.lastHeal = game.time || 0; h.health++; game.emitHud(); this.audio.play('heart', { volume: 0.6 });
          }
        }
        s.life = Math.max(s.life, 0.05);
        if (s.age > 3) s.life = 0;
      }
      if (def.gravity) s.vy -= def.gravity * dt;
      if (def.float) { s.vy = 0.6 + Math.sin(s.age * 5) * 0.4; s.vx *= 1 - dt * 0.4; s.vz *= 1 - dt * 0.4; }
      if (def.glide) s.vy = Math.max(s.vy - 1.5 * dt, -1.2);
      if (def.wobble) { s.vx += (Math.random() - 0.5) * def.wobble * 20; s.vz += (Math.random() - 0.5) * def.wobble * 20; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (def.roll) {
        const fy = floorHeight(s.x, s.z, s.y + 0.6, level.solids);
        if (Number.isFinite(fy) && s.y - fy < 0.8) { s.y = fy + (def.rollH ?? 0.3); s.vy = 0; } else s.vy -= 20 * dt;
      }
      // Floor bounce.
      if (def.gravity && s.vy < 0) {
        const fy = floorHeight(s.x, s.z, s.y + 0.3, level.solids);
        if (Number.isFinite(fy) && s.y < fy + 0.2 && def.trap) { this.setTrap(s, fy); continue; }
        if (Number.isFinite(fy) && s.y < fy + 0.2) {
          if (s.bounces > 0) { s.bounces--; s.vy = Math.abs(s.vy) * 0.65 + 3; s.y = fy + 0.2; this.audio.play('bounce', { volume: 0.25 }); }
          else s.life = 0;
        }
      }
      s.mesh.position.set(s.x, s.y, s.z);
      const ud = s.mesh.userData;
      if (ud.spin === 'roll') { s.mesh.rotation.set(0, Math.atan2(-s.vz, s.vx), 0); ud.model.rotation.z -= dt * 14; }
      else if (ud.spin) s.mesh.rotation.y += dt * 10;
      else s.mesh.rotation.set(0, Math.atan2(-s.vz, s.vx), Math.atan2(s.vy, Math.hypot(s.vx, s.vz)));
      if (ud.model?.userData.tumble) ud.model.rotation.x += dt * 9;
      if (ud.model?.userData.spriteSpin) ud.model.userData.spriteSpin.material.rotation += dt * 14;
      if (ud.model?.userData.flutter) ud.model.userData.flutter.rotation.y = Math.sin(s.age * 18) * 0.35;
      if (def.hop) s.mesh.position.y += Math.abs(Math.sin(s.age * 14)) * 0.3;
      for (const c of ud.model?.children || []) if (c.userData.spinRing) c.rotation.z += dt * c.userData.spinRing;
      const tr = def.trail;
      if (tr) { if (Math.random() < tr.rate) this.particles.spawn(s.x, s.y + (tr.rise ? 0.35 : 0), s.z, tr.colors[Math.floor(Math.random() * tr.colors.length)], tr.size * (0.7 + Math.random() * 0.6), tr.rise ? 0.8 : 0.45, 0, tr.rise || 0, 0); }
      if (def.grow) ud.model.scale.setScalar((def.size || 1) * (1 + s.age * def.grow));
      else if (Math.random() < 0.5) this.particles.spawn(s.x, s.y, s.z, s.color, 0.28, 0.4);

      // Lingering pulls/lifts.
      if (def.pull) for (const e of enemies) {
        if (!e.alive) continue;
        const dx = s.x - e.x, dz = s.z - e.z, d = Math.hypot(dx, dz);
        if (d < def.pull && d > 0.3) { e.x += dx / d * 4 * dt; e.z += dz / d * 4 * dt; e.stun = Math.max(e.stun || 0, 0.2); }
      }
      if (def.liftEnemies) for (const e of enemies) {
        if (!e.alive || Math.hypot(s.x - e.x, s.z - e.z) > def.liftEnemies) continue;
        e.y += 3 * dt; e.vy = 0; e.stun = Math.max(e.stun || 0, def.stun || 1);
      }
      // Erase enemy shots.
      if (def.erase) for (const hs of game.mech.hostile) if (Math.hypot(hs.x - s.x, hs.y - s.y, hs.z - s.z) < 1) hs.life = 0;

      // Hits.
      const hr = (def.hitR || 0.25) * (def.grow ? 1 + s.age * def.grow : 1);
      const sb = { min: [s.x - hr, s.y - hr, s.z - hr], max: [s.x + hr, s.y + hr, s.z + hr] };
      if (!s.returning && !def.trap) {
        for (const e of enemies) {
          if (!e.alive || s.hits.has(e) || s.life <= 0) continue;
          if (!overlaps(sb, { min: [e.x - e.hw - 0.2, e.y, e.z - e.hd - 0.2], max: [e.x + e.hw + 0.2, e.y + e.h, e.z + e.hd + 0.2] })) continue;
          s.hits.add(e);
          if (def.drag) s.dragged.push(e);
          this.hit(e, s);
          if (def.returns) { s.returning = true; continue; }
          if (s.retargets > 0) { s.retargets--; s.target = null; continue; }
          if (!def.pierce || (typeof def.pierce === 'number' && s.hits.size >= def.pierce)) { s.life = 0; }
        }
        if (s.life > 0 && game.mech.shotHits(s)) { if (def.returns) s.returning = true; else if (!def.pierce) s.life = 0; }
        if (s.life > 0 && !def.roll && !def.float && level.solids.some((b) => !b.oneWay && !b.disabled && overlaps(sb, b))) {
          if (def.returns) s.returning = true;
          else if (def.ricochet && (s.rico ??= def.ricochet) > 0) this.ricochet(s, dt, level.solids);
          else if (!(def.gravity && s.bounces > 0)) s.life = 0;
        }
      }
      if (def.trap && s.life > 0 && level.solids.some((b) => !b.oneWay && !b.disabled && overlaps(sb, b))) { s.vx = 0; s.vz = 0; }
      if (s.life <= 0 && !s.done) {
        s.done = true;
        if (!s.caught) this.burst(s);
        if (!def.explode && !s.caught) this.particles.burst(s.x, s.y, s.z, 5, [s.color]);
      }
    }
    for (const s of this.list) if (s.done) this.group.remove(s.mesh);
    this.list = this.list.filter((s) => !s.done);

    // Areas: stun clouds and paint puddles.
    for (const a of this.areas) {
      a.t -= dt;
      a.tick -= dt;
      a.mesh.material.opacity = (a.kind === 'cloud' ? 0.35 : 0.85) * clamp(a.t / 0.5, 0, 1);
      for (const e of enemies) {
        if (!e.alive || Math.hypot(e.x - a.x, e.z - a.z) > a.r + e.hw) continue;
        if (a.kind === 'cloud') e.stun = Math.max(e.stun || 0, 0.4);
        else { e.slow = 0.3; if (a.tick <= 0) this.hit(e, { def: a.def, dmg: 1 }, 1); }
      }
      if (a.def.steam && Math.random() < 0.25) this.particles.spawn(a.x + (Math.random() - 0.5) * a.r * 1.4, a.y + 0.2, a.z + (Math.random() - 0.5) * a.r * 1.4, '#ffffff', 0.35, 1, 0, 1.2, 0);
      if (a.tick <= 0) a.tick = 1;
      if (a.kind === 'cloud' && Math.random() < 0.3) this.particles.spawn(a.x + (Math.random() - 0.5) * a.r * 2, a.y + (Math.random() - 0.5) * a.r, a.z + (Math.random() - 0.5) * a.r * 2, RAINBOW[Math.floor(Math.random() * 6)], 0.3, 0.6);
      if (a.t <= 0) this.group.remove(a.mesh);
    }
    this.areas = this.areas.filter((a) => a.t > 0);

    // Fading one-off effects (beams, rings, swooshes, bolts).
    for (const f of this.fx) {
      f.t -= dt;
      const k = Math.max(0, f.t / f.max);
      f.mesh.material.opacity = k;
      if (f.grow) f.mesh.scale.setScalar(1 + (1 - k) * f.grow);
      if (f.colors) f.mesh.material.color.set(f.colors[Math.floor((1 - k) * 12) % f.colors.length]);
      if (f.t <= 0) this.group.remove(f.mesh);
    }
    this.fx = this.fx.filter((f) => f.t > 0);
  }
}
