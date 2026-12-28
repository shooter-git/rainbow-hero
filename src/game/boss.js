// The bosses: one shared brain with personalities, for the Scribble King, the Eraser Moon, the
// Wing Wyrm, the Prism Keeper and the Scarecrow King. (The Gingerbread Grump builds on it.)
import { THREE, toon, sparkleTexture } from '../engine/gfx.js';
import { makeMergedModel } from '../engine/models.js';
import { damp, clamp } from '../core/math.js';

// ---- Bosses ---------------------------------------------------------------------------------------
// One boss brain with personalities from the classic game (and the county fair's scarecrow). Every rainbow shot chips it; after
// a ground slam or a dive it sits dizzy for a moment and a stomp on its head does triple damage.
export const BOSS_TYPES = {
  prism: { model: 'boss_prism', keep: ['armL', 'armR'], name: 'The Prism Keeper', hp: 14, hitRadius: 1.6, height: 4.2, float: 0.3, pattern: ['slam', 'shards', 'slam', 'minions'], minion: 'crystal', shot: '#a78bff' },
  king: { model: 'boss_king', keep: ['armL', 'armR', 'crown'], name: 'The Scribble King', hp: 12, hitRadius: 1.9, height: 4.8, float: 0, walk: true, pattern: ['slam', 'shards', 'minions', 'slam'], minion: 'blob', shot: '#3a3f75' },
  moon: { model: 'boss_moon', keep: ['armL', 'armR'], name: 'The Eraser Moon', hp: 11, hitRadius: 2.4, height: 4.4, float: 3.2, pattern: ['rain', 'dive', 'shards', 'minions'], minion: 'bat', shot: '#ff8fc8' },
  scarecrow: { model: 'boss_scarecrow', keep: ['armL', 'armR'], name: 'The Scarecrow King', hp: 12, hitRadius: 1.7, height: 6, float: 0, walk: true, pattern: ['slam', 'shards', 'minions', 'slam'], minion: 'crow', shot: '#f2c94c' },
  // A child's cut-paper drawing, with a fight of his own: see gingerbread.js.
  gingerbread: { keep: [], name: 'The Gingerbread Grump', hp: 80, hitRadius: 2.1, height: 5.6, float: 0, pattern: [], shot: '#ef5a52' },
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
    this.parts = {};
    this.model = this.makeModel(T);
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

  makeModel(T) {
    const model = makeMergedModel(T.model, { keep: T.keep });
    for (const n of T.keep) this.parts[n] = model?.getObjectByName(n);
    return model || new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), toon('#a78bff'));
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

    this.shockRing(dt, hero);
    this.bump(hero);
  }

  // Shock ring after a slam.
  shockRing(dt, hero) {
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
  }

  // Body contact: stomp on the head when dizzy, otherwise it bumps you away.
  bump(hero) {
    const dx = hero.x - this.x, dz = hero.z - this.z, dist = Math.hypot(dx, dz);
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
