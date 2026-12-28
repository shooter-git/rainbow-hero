// The bosses: one shared brain with personalities, for the Scribble King, the Eraser Moon, the
// Wing Wyrm, the Prism Keeper and the Scarecrow King. (The Gingerbread Grump builds on it.)
import { THREE, toon, sparkleTexture } from '../engine/gfx.js';
import { makeMergedModel } from '../engine/models.js';
import { damp, clamp, wrapAngle } from '../core/math.js';

// ---- Bosses ---------------------------------------------------------------------------------------
// Every fight has three rounds of rising trouble (`rounds`: what the boss does, in order, in each).
// Every attack shows where it's coming first: a ring or a stripe on the floor. While he's up and
// fighting, throws only chip at him; his big moves leave him dizzy, squashed down low enough to
// jump on, and then everything counts: a bonk on the head most of all (and it gives back a heart).
export const BOSS_TYPES = {
  king: {
    model: 'boss_king', keep: ['armL', 'armR', 'crown'], name: 'The Scribble King', hp: 46, hitRadius: 1.9, height: 4.8, float: 0, walk: true, minion: 'blob', shot: '#3a3f75', tint: '#b76ef0',
    rounds: [['lob', 'leap'], ['lob', 'minions', 'whirl', 'lob', 'leap'], ['whirl', 'lob', 'leap', 'burst']],
    words: ['SCRIBBLE!', 'GRRR!', 'MY CROWN!'],
  },
  moon: {
    model: 'boss_moon', keep: ['armL', 'armR'], name: 'The Eraser Moon', hp: 50, hitRadius: 2.4, height: 4.6, float: 1.6, minion: 'bat', shot: '#ff8fc8', tint: '#ff8fc8',
    rounds: [['rain', 'dive'], ['roll', 'minions', 'rain', 'dive'], ['burst', 'roll', 'rain', 'dive']],
    words: ['RUB RUB!', 'ERASE!', 'ALL GONE!'],
  },
  wyrm: {
    model: 'boss_wyrm_head', keep: ['wingL', 'wingR'], name: 'The Wing Wyrm', hp: 54, hitRadius: 1.6, height: 2.3, float: 2.75, minion: 'ember', shot: '#ffa53a', tint: '#ffa53a', segments: 7,
    rounds: [['circle', 'dive'], ['sweep', 'dive', 'minions', 'circle', 'dive'], ['burst', 'sweep', 'dive', 'circle', 'dive']],
    words: ['SSSSS!', 'HISSS!', 'ROAAAR!'],
  },
  prism: {
    model: 'boss_prism', keep: ['armL', 'armR'], name: 'The Prism Keeper', hp: 58, hitRadius: 1.6, height: 4.2, float: 0.3, minion: 'crystal', shot: '#a78bff', tint: '#7fe3f5',
    rounds: [['fan', 'leap'], ['beam', 'leap', 'minions', 'fan', 'leap'], ['beam', 'burst', 'leap', 'fan', 'leap']],
    words: ['SHINE!', 'BRIGHTER!', 'FULL RAINBOW!'],
  },
  scarecrow: {
    model: 'boss_scarecrow', keep: ['armL', 'armR'], name: 'The Scarecrow King', hp: 58, hitRadius: 1.7, height: 6, float: 0, walk: true, minion: 'crow', shot: '#ff8a1c', tint: '#f2c94c',
    rounds: [['pumpkins', 'leap'], ['burrow', 'minions', 'pumpkins', 'leap'], ['burrow', 'pumpkins', 'whirl', 'lob', 'leap']],
    words: ['BOO!', 'CAW CAW!', 'HARVEST TIME!'],
  },
  // A child's cut-paper drawing, with a fight of his own: see gingerbread.js.
  gingerbread: { keep: [], name: 'The Gingerbread Grump', hp: 80, hitRadius: 2.1, height: 5.6, float: 0, shot: '#ef5a52', tint: '#ff5a50' },
};
const SLUMP = 2.5; // how tall anyone is when dizzy: low enough for an ordinary jump
const RAINBOW = ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'];
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
let ringShape, discShape, stripShape, beamMap;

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
    this.guard = 0; this.act = 0; this.slump = 1; this.marks = []; this.hot = false; this.bowT = 0;
    this.t = 0; this.stateT = 0; this.vy = 0; this.dizzy = 0; this.flash = 0; this.fired = -1;
    this.air = T.float;
    this.holder = new THREE.Group();
    this.parts = {};
    this.model = this.makeModel(T);
    if (T.rounds) { // (stand him on the ground: some of the models hang from their middles)
      const stand = new THREE.Group();
      this.model.position.y -= new THREE.Box3().setFromObject(this.model).min.y;
      stand.add(this.model);
      this.model = stand;
    }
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
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 64), new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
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
    // His own copies of his materials, so he can flash white when hit and glow red with temper.
    this.mats = [];
    if (T.rounds) for (const o of [this.model, ...this.segs]) o.traverse((m) => {
      if (!m.isMesh || !m.material?.emissive) return;
      const own = m.material.clone();
      own.onBeforeCompile = m.material.onBeforeCompile; own.customProgramCacheKey = m.material.customProgramCacheKey; // (clone() forgets these)
      m.material = own;
      this.mats.push({ m: m.material, color: m.material.emissive.clone(), k: m.material.emissiveIntensity });
    });
  }

  makeModel(T) {
    const model = makeMergedModel(T.model, { keep: T.keep });
    for (const n of T.keep) this.parts[n] = model?.getObjectByName(n);
    return model || new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 0), toon('#a78bff'));
  }

  get py() { return this.holder.position.y; }
  get phase() { return this.hp > this.maxHp * 0.66 ? 0 : this.hp > this.maxHp * 0.33 ? 1 : 2; }
  // (While he's making an entrance or losing his temper, nothing touches him.)
  get busy() { return this.state === 'wake' || this.state === 'temper'; }
  // Awake, he can be hit whichever way the hero is looking: a fight is no time to fuss with aiming.
  aimPoint() { return { x: this.x, y: this.py + this.height * 0.25 * this.slump, z: this.z, h: this.height * 0.6 * this.slump, alive: this.alive, isBoss: true, anyWay: this.awake && !this.busy }; }
  // The camera keeps him and the hero both in the picture. When he's off flying round the edge it
  // looks at the middle of the arena instead, so the picture doesn't spin.
  watch(hero) {
    if (!this.alive || Math.hypot(hero.x - this.home.x, hero.z - this.home.z) > this.radius + 9) { this.eye = null; return null; }
    const round = this.state === 'circle' || this.state === 'sweep', to = round ? this.home : this;
    this.eye ||= { x: to.x, z: to.z, wide: 0 };
    this.eye.x += (to.x - this.eye.x) * 0.06; this.eye.z += (to.z - this.eye.z) * 0.06;
    this.eye.wide += ((round ? this.radius - 4 : 0) - this.eye.wide) * 0.04;
    return { x: this.eye.x, y: this.y, z: this.eye.z, h: this.height + Math.max(this.height > 5 ? 1.4 : 0.4, this.T.float * 0.7), wide: this.eye.wide };
  }
  say(text, color = '#ffe14d') { this.game.suits.wordT = 0; this.game.suits.word?.(text, this.x, this.py + this.height * this.slump + 0.9, this.z, color); }

  wake() {
    if (this.awake) return;
    this.awake = true;
    this.tell();
    this.game.audio.play('roar');
    this.game.events.music?.('boss');
    this.game.events.superTitle?.(this.name, this.T.tint);
    this.game.rig.shake(0.4);
    this.setState('wake');
  }
  tell() { this.game.events.boss?.({ name: this.name, hp: this.hp, max: this.maxHp, phase: this.phase }); }

  setState(s) { this.state = s; this.stateT = 0; this.fired = -1; this.hot = false; }

  // What he does next in this round. (A round always starts from the top after he loses his temper.)
  next() {
    const round = this.T.rounds[this.phase];
    this.setState(round[this.act++ % round.length]);
  }

  // `n`: how strong the toy is (1 to 3), or for a bonk on the head how much it takes off.
  damage(n, bonk = false) {
    if (!this.alive || this.busy || (!bonk && this.guard > 0)) return;
    const dizzy = this.state === 'dizzy', was = this.phase;
    if (!bonk) {
      this.guard = 0.28;
      n = (dizzy ? 1 : 0.4) * (0.75 + 0.25 * n);
      this.chip(dizzy);
    }
    this.hp = Math.max(0, this.hp - n);
    this.flash = dizzy || bonk ? 0.15 : 0.08; this.strong = dizzy || bonk;
    this.game.audio.play('bosshit', { volume: dizzy || bonk ? 1 : 0.55, pitch: dizzy ? 4 : 0 });
    this.tell();
    this.game.arcade?.bossHit(this, bonk, dizzy);
    if (this.hp <= 0) { this.game.arcade?.bossBeaten(this); this.defeat(); }
    else if (this.phase > was) { this.game.arcade?.bossPhase(this); this.enrage(); }
  }
  chip() {}
  // A new round: everything stops while he loses his temper, and what he'd thrown fizzles out.
  enrage() {
    this.clearAttacks();
    this.act = 0;
    this.setState('temper');
    this.game.audio.play('roar', { pitch: -this.phase * 2 });
    this.game.rig.shake(0.5);
    this.say(this.T.words[this.phase], '#ff5a50');
  }
  clearAttacks() {
    for (const s of this.mech.hostile) s.life = 0;
    for (const m of this.marks) this.mech.group.remove(m.g);
    this.marks = [];
    if (this.beam) { this.mech.group.remove(this.beam); this.beam = null; }
    this.ringR = 0; this.ring.material.opacity = 0;
    this.stars.visible = false;
    this.hot = false;
    this.leaps = this.passes = undefined; this.hunter = null;
    this.model.rotation.set(0, 0, 0); this.model.position.set(0, 0, 0); this.model.visible = true;
  }

  shotHits(s) {
    if (!this.alive || !this.awake) return false;
    const r = this.hitRadius + (s.radius || 0), top = this.height * this.slump;
    if (this.model.visible && Math.hypot(s.x - this.x, s.z - this.z) < r && s.y > this.py - 0.5 - (s.radius || 0) && s.y < this.py + top + (s.radius || 0)) {
      this.damage(Math.min(3, s.dmg || 1));
      // (sparks fly when it really counts; a dull puff when it only chips)
      this.game.particles.burst(s.x, s.y, s.z, this.state === 'dizzy' ? 14 : 5, this.state === 'dizzy' ? ['#ffe14d', '#ffffff', '#ff6fae'] : ['#c9b8ff', '#ffffff'], this.state === 'dizzy' ? 5 : 3);
      return true;
    }
    // The Wing Wyrm's body segments shield the head but still take a hit.
    for (const seg of this.segs) {
      if (Math.hypot(s.x - seg.position.x, s.y - seg.position.y, s.z - seg.position.z) < 0.9) { this.game.particles.burst(s.x, s.y, s.z, 5, ['#ffffff']); return true; }
    }
    return false;
  }

  defeat() {
    const g = this.game;
    this.alive = false;
    this.clearAttacks();
    g.audio.play('win');
    g.rig.shake(0.6);
    g.slowMo(0.9, 0.35);
    g.particles.burst(this.x, this.py + 2, this.z, 80, RAINBOW, 10);
    g.events.boss?.(null);
    g.events.music?.(g.levelData.music);
    g.events.toast?.('You did it! The path home is open!');
    g.hero.sparkles += 25;
    g.emitHud();
    if (this.def.opens) this.mech.openGate(this.def.opens);
    for (const e of g.enemies.list) if (e.fromBoss) e.alive = false;
  }

  // Beaten: he spins up into the sky like a firework, popping all the way, and goes off in stars.
  bow(dt) {
    if (this.bowT >= 2.4) return;
    const was = this.bowT, t = this.bowT += dt, g = this.game;
    const k = clamp((t - 0.5) / 1.5, 0, 1);
    this.holder.rotation.y += (3 + 16 * k) * dt;
    this.holder.position.y += (t < 0.5 ? 0 : 3 + k * 9) * dt;
    this.model.scale.setScalar(Math.max(0.01, (1 + 0.25 * Math.sin(Math.min(1, t * 2) * Math.PI)) * (1 - k * 0.85)));
    this.glow(t % 0.2 < 0.1 ? 0.7 : 0, 0);
    this.segs.forEach((seg, i) => { if (seg.visible && t > 0.3 + i * 0.13) { seg.visible = false; g.audio.play('pop', { pitch: i }); g.particles.burst(seg.position.x, seg.position.y, seg.position.z, 14, [RAINBOW[i % 6], '#ffffff'], 5); } });
    if (Math.floor(t / 0.16) !== Math.floor(was / 0.16)) {
      const a = Math.random() * 6.28;
      g.particles.burst(this.x + Math.cos(a) * 1.4, this.py + 1 + Math.random() * 2, this.z + Math.sin(a) * 1.4, 12, [RAINBOW[Math.floor(t * 7) % 6], '#ffffff'], 6);
      g.audio.play('pop', { pitch: Math.floor(t * 6), volume: 0.6 });
    }
    if (was < 2 && t >= 2) {
      this.holder.visible = false;
      g.particles.burst(this.x, this.py, this.z, 90, RAINBOW, 13);
      g.audio.play('boom', { volume: 0.7 });
      g.rig.shake(0.4);
    }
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

  // ---- Fair warning: rings and stripes on the floor --------------------------------------------------
  // A ring that closes in as whatever it is comes down. (`follow` moves it with the hero.)
  mark(x, z, time, r = 1.3, color = this.T.tint) {
    const g = new THREE.Group(), mat = (o) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(discShape ||= new THREE.CircleGeometry(1, 36), mat(0.25)), ring = new THREE.Mesh(ringShape ||= new THREE.RingGeometry(0.84, 1, 40), mat(0.9));
    ring.position.z = 0.01;
    g.add(disc, ring);
    g.rotation.x = -Math.PI / 2;
    g.position.set(x, this.y + 0.07, z);
    this.mech.group.add(g);
    const m = { g, disc, ring, t: 0, time, r };
    this.marks.push(m);
    return m;
  }
  // A stripe from him to the edge: here he comes!
  stripe(yaw, len, width, time) {
    const g = new THREE.Mesh(stripShape ||= new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: this.T.tint, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
    g.rotation.set(-Math.PI / 2, 0, yaw);
    g.scale.set(0.01, width, 1);
    g.position.set(this.x, this.y + 0.07, this.z);
    this.mech.group.add(g);
    this.marks.push({ g, strip: g, len, t: 0, time });
  }
  updateMarks(dt) {
    for (const m of this.marks) {
      m.t += dt;
      const k = clamp(m.t / m.time, 0, 1);
      if (m.strip) { m.g.scale.x = Math.max(0.01, m.len * ease(k * 2.5)); m.g.material.opacity = 0.25 + 0.25 * Math.abs(Math.sin(m.t * 14)); }
      else { m.disc.scale.setScalar(m.r); m.disc.material.opacity = 0.14 + 0.3 * k; m.ring.scale.setScalar(m.r * (1.9 - 0.9 * k)); }
      if (m.t >= m.time) { this.mech.group.remove(m.g); m.gone = true; }
    }
    this.marks = this.marks.filter((m) => !m.gone);
  }
  // Always somewhere inside the arena.
  inside(x, z, margin = 1.5) {
    const hx = x - this.home.x, hz = z - this.home.z, d = Math.hypot(hx, hz), most = this.radius - margin;
    return d > most ? { x: this.home.x + hx / d * most, z: this.home.z + hz / d * most } : { x, z };
  }
  // Throw something high that lands just where its ring says.
  lob(x, z, time, size = 1.5) {
    const to = this.inside(x, z, 1), y = this.py + this.height * 0.8, G = 18;
    this.mark(to.x, to.z, time, 1.3, this.T.shot === '#3a3f75' ? '#6a5cff' : this.T.shot);
    this.mech.fireHostile(this.x, y, this.z, (to.x - this.x) / time, (this.y + 0.2 - y) / time + 0.5 * G * time, (to.z - this.z) / time, 1, this.T.shot, { gravity: G, size, explode: 1.2 });
  }
  // A ring of shots along the ground, all the way round him, with room to stand between them.
  burst(n, turn, speed) {
    for (let i = 0; i < n; i++) { const a = turn + (i / n) * Math.PI * 2; this.mech.fireHostile(this.x + Math.cos(a) * 1.5, this.y + 0.75, this.z + Math.sin(a) * 1.5, Math.cos(a), 0, Math.sin(a), speed, this.T.shot, { size: 1.25 }); }
    this.game.rig.shake(0.12);
  }

  // Nobody falls (or floats, on the Moon) out of the arena in the middle of a fight.
  fence(hero) {
    const b = this.game.level.zones?.find((z) => this.home.x >= z.box.min[0] && this.home.x <= z.box.max[0] && this.home.z >= z.box.min[2] && this.home.z <= z.box.max[2])?.box;
    if (!b) return;
    const x = clamp(hero.x, b.min[0] + 0.6, b.max[0] - 0.9), z = clamp(hero.z, b.min[2] + 1.7, b.max[2] - 1.7);
    if (Math.hypot(hero.x - x, hero.z - z) < 1.5) { hero.x = x; hero.z = z; } // (further than that, he's only on his way back here)
  }

  hitHero(hero) {
    if (hero.hurt > 0) return;
    const dx = hero.x - this.x, dz = hero.z - this.z, d = Math.hypot(dx, dz) || 1;
    this.game.hurt(1, { x: dx / d, z: dz / d });
  }
  getDizzy() {
    this.dizzy = [3.6, 3.2, 2.8][this.phase];
    this.setState('dizzy');
    this.game.audio.play('cuckoo');
  }

  update(dt, hero) {
    this.updateMarks(dt);
    if (!this.alive) { this.bow(dt); return; }
    this.t += dt; this.stateT += dt;
    this.guard = Math.max(0, this.guard - dt);
    const T = this.T, P = this.phase, t = this.stateT, first = t < dt * 1.5;
    const dx = hero.x - this.x, dz = hero.z - this.z;
    const dist = Math.hypot(dx, dz) || 1;
    if (!this.awake) {
      this.holder.position.y = this.y + this.air + Math.sin(this.t * 1.5) * 0.15;
      this.followSegments(dt);
      if (dist < this.radius) this.wake();
      return;
    }
    let targetY = this.y + this.air, face = Math.atan2(-dz, dx), turn = 4, slump = 1, arms = 0;
    const at = (s) => t - dt < s && t >= s; // (this very moment)

    switch (this.state) {
      case 'wake': {
        slump = 1 + Math.sin(clamp(t / 0.5, 0, 1) * Math.PI) * 0.25;
        if (at(0.35)) this.say(T.words[0], '#ff5a50');
        if (t > 1.3) this.setState('drift');
        break;
      }
      case 'temper': { // stamping, steaming, going red
        slump = 1 + Math.sin(t * 22) * 0.07;
        arms = 1;
        if (Math.random() < dt * 40) this.game.particles.spawn(this.x + (Math.random() - 0.5) * 2, this.py + this.height, this.z + (Math.random() - 0.5) * 2, Math.random() < 0.5 ? '#ff7a5a' : '#ffffff', 0.7, 0.9, 0, 3, 0);
        if (at(0.7)) this.game.audio.play('stomp', { volume: 0.7 });
        if (t > 1.4) this.setState('drift');
        break;
      }
      case 'drift': { // getting his breath back, wandering after the hero
        const sp = (1.7 + P * 0.5) * (T.walk ? 0.9 : 1);
        if (dist > 4) { this.x += (dx / dist) * sp * dt; this.z += (dz / dist) * sp * dt; }
        this.keepInArena();
        targetY += Math.sin(this.t * 2) * 0.25;
        if (T.walk) targetY = this.y + Math.abs(Math.sin(this.t * 4)) * 0.25;
        if (t > [1.5, 1.1, 0.8][P]) this.next();
        break;
      }
      case 'leap': { // crouch, then jump right on top of the ring: once, twice, three times
        const up = 0.4, air = [1, 0.9, 0.85][P];
        if (first) this.leaps ??= P + 1;
        if (t < up) { slump = 1 - 0.3 * ease(t / up); targetY = this.y; break; }
        if (at(up)) {
          this.from = { x: this.x, z: this.z };
          this.to = this.inside(hero.x + hero.vx * 0.25, hero.z + hero.vz * 0.25, 2);
          this.mark(this.to.x, this.to.z, air, this.hitRadius + 0.4);
          this.game.audio.play('jump', { pitch: -9 });
        }
        const k = Math.min(1, (t - up) / air);
        targetY = null;
        this.x = this.from.x + (this.to.x - this.from.x) * k; this.z = this.from.z + (this.to.z - this.from.z) * k;
        this.holder.position.y = this.y + 4 * 6 * k * (1 - k);
        slump = 1.12; arms = 1;
        if (k < 1) break;
        this.holder.position.y = this.y;
        this.thud();
        if (dist < this.hitRadius + 0.4 && hero.y < this.y + 1.5) this.hitHero(hero);
        if (--this.leaps > 0) { this.setState('leap'); this.stateT = 0.05; } else { this.leaps = undefined; this.getDizzy(); }
        break;
      }
      case 'dive': { // swoop down onto the ring
        const wait = [0.75, 0.6, 0.5][P], fly = 0.5;
        if (first) {
          this.to = this.inside(hero.x + hero.vx * 0.2, hero.z + hero.vz * 0.2);
          this.from = { x: this.x, z: this.z };
          this.mark(this.to.x, this.to.z, wait + fly, this.hitRadius + 0.3);
        }
        face = Math.atan2(-(this.to.z - this.z), this.to.x - this.x);
        if (t < wait) { targetY += 0.8 * Math.sin(t / wait * Math.PI); break; }
        if (at(wait)) this.game.audio.play('whoosh');
        const k = Math.min(1, (t - wait) / fly);
        this.hot = k > 0.35;
        targetY = null;
        this.x = this.from.x + (this.to.x - this.from.x) * k; this.z = this.from.z + (this.to.z - this.from.z) * k;
        this.holder.position.y = this.y + this.air * (1 - k * k);
        if (k >= 1) { this.thud(); this.getDizzy(); }
        break;
      }
      case 'whirl': { // arms out, spinning after the hero until he makes himself dizzy
        const wind = 0.7;
        arms = 1;
        if (first) this.game.audio.play('charge');
        turn = 0;
        this.holder.rotation.y += (t < wind ? 6 * t : 15) * dt;
        slump = t < wind ? 1 - 0.15 * t / wind : 0.95;
        if (t < wind) break;
        this.hot = true;
        const sp = 4.4 + P * 0.5;
        // (he can't turn as quickly as the hero can)
        const want = Math.atan2(dz, dx); if (at(wind)) this.course = want;
        this.course += clamp(wrapAngle(want - this.course), -1.9 * dt, 1.9 * dt);
        this.x += Math.cos(this.course) * sp * dt; this.z += Math.sin(this.course) * sp * dt;
        this.keepInArena(1.5);
        if (Math.floor(t / 0.3) !== Math.floor((t - dt) / 0.3)) { this.game.audio.play('whoosh', { volume: 0.45, pitch: 3 }); this.game.particles.burst(this.x, this.y + 0.3, this.z, 6, ['#ffffff', T.tint], 5); }
        if (t > wind + 3.4) this.getDizzy();
        break;
      }
      case 'roll': { // a stripe shows the way, then he rolls right along it, rubbing out whatever's there
        const wait = [0.9, 0.8, 0.65][P];
        targetY = this.y;
        if (first) {
          this.passes ??= P + 1;
          this.course = Math.atan2(dz, dx);
          // (to the far edge of the arena)
          const hx = this.x - this.home.x, hz = this.z - this.home.z, c = Math.cos(this.course), s = Math.sin(this.course), b = hx * c + hz * s, R = this.radius - 1.5;
          this.way = Math.max(3, -b + Math.sqrt(Math.max(0, b * b - hx * hx - hz * hz + R * R)));
          this.from = { x: this.x, z: this.z };
          this.stripe(-this.course, this.way, this.hitRadius * 1.7, wait + 0.25);
        }
        face = -this.course; turn = 9;
        if (t < wait) { slump = 1 + Math.sin(t * 30) * 0.05; break; }
        if (at(wait)) this.game.audio.play('whoosh', { pitch: -5 });
        this.hot = true;
        const gone = Math.min(this.way, (t - wait) * 13), spin = gone / (this.height / 2), H = this.height / 2;
        this.x = this.from.x + Math.cos(this.course) * gone; this.z = this.from.z + Math.sin(this.course) * gone;
        this.model.rotation.z = -spin; this.model.position.set(-H * Math.sin(spin), H - H * Math.cos(spin), 0);
        if (Math.random() < dt * 40) this.game.particles.spawn(this.x, this.y + 0.3, this.z, '#ffffff', 0.7, 0.7, 0, 1, 0);
        if (gone < this.way) break;
        this.model.rotation.z = 0; this.model.position.set(0, 0, 0);
        this.game.rig.shake(0.3); this.game.audio.play('land');
        if (--this.passes > 0) this.setState('roll'); else { this.passes = undefined; this.getDizzy(); }
        break;
      }
      case 'burrow': { // down into the patch; the ring hunts the hero, stops... and up he pops
        const down = 0.6, hunt = 1.7, hold = 0.55;
        turn = 0;
        if (first) this.game.audio.play('squish', { pitch: -6 });
        targetY = this.y;
        if (t < down) { slump = Math.max(0.04, 1 - ease(t / down)); this.game.particles.spawn(this.x + (Math.random() - 0.5) * 2, this.y + 0.2, this.z + (Math.random() - 0.5) * 2, '#a9743c', 0.5, 0.5, 0, 3, 0); break; }
        slump = 0.04;
        this.model.visible = t >= down + hunt + hold;
        if (at(down)) this.hunter = this.mark(this.x, this.z, hunt + hold + 0.05, this.hitRadius + 0.5);
        if (t < down + hunt) {
          const to = this.inside(hero.x, hero.z, 2), d = Math.hypot(to.x - this.x, to.z - this.z) || 1, go = Math.min(d, (6 + P) * dt);
          this.x += (to.x - this.x) / d * go; this.z += (to.z - this.z) / d * go;
          this.hunter?.g.position.set(this.x, this.y + 0.07, this.z);
          if (Math.random() < dt * 25) this.game.particles.spawn(this.x, this.y + 0.2, this.z, '#a9743c', 0.5, 0.5, 0, 3, 0);
        } else if (t >= down + hunt + hold) {
          this.hunter = null;
          this.slump = 1.5; slump = 1;
          this.model.visible = true;
          this.thud();
          this.say('BOO!', '#ff8a1c');
          if (dist < this.hitRadius + 0.5 && hero.y < this.y + 2.5) this.hitHero(hero);
          this.getDizzy();
        }
        break;
      }
      case 'dizzy': {
        this.dizzy -= dt;
        targetY = this.y;
        turn = 0;
        slump = Math.min(1, SLUMP / this.height) + Math.sin(this.t * 5) * 0.03;
        this.holder.rotation.y += Math.sin(this.t * 2.5) * 0.8 * dt;
        this.stars.visible = true;
        this.stars.children.forEach((st, i) => { const a = this.t * 3 + (i / 5) * Math.PI * 2; st.position.set(Math.cos(a) * 1.3, this.height * this.slump + 0.25, Math.sin(a) * 1.3); });
        if (this.dizzy <= 0) { this.stars.visible = false; this.setState('drift'); }
        break;
      }
      case 'lob': {
        const n = [3, 5, 6][P], every = [0.55, 0.42, 0.36][P], k = Math.floor(t / every);
        arms = 1;
        if (k > this.fired && k < n) {
          this.fired = k;
          // (the first at the hero, the rest around, one of them where he's heading)
          const a = Math.random() * 6.28, r = k === 0 ? 0 : k === 1 ? 0 : 1.5 + Math.random() * 3, lead = k === 1 ? 0.8 : 0;
          this.lob(hero.x + hero.vx * lead + Math.cos(a) * r, hero.z + hero.vz * lead + Math.sin(a) * r, 1.15);
        }
        if (t > n * every + 0.7) this.setState('drift');
        break;
      }
      case 'fan': { // sheets of shards with gaps to stand in
        const n = [3, 4, 4][P], every = [0.8, 0.7, 0.6][P], k = Math.floor((t - 0.3) / every);
        arms = 1;
        if (k > this.fired && k < n) {
          this.fired = k;
          const mid = Math.atan2(dz, dx) + (k % 2 ? 0.19 : 0), oy = this.y + 1.1;
          for (let i = -2; i <= 2; i++) { const a = mid + i * 0.38; this.mech.fireHostile(this.x + Math.cos(a) * 1.6, oy, this.z + Math.sin(a) * 1.6, Math.cos(a), 0, Math.sin(a), 6.5 + P, RAINBOW[i + 2], { size: 1.2 }); }
        }
        if (t > n * every + 0.7) this.setState('drift');
        break;
      }
      case 'burst': {
        const n = 3, every = 0.85, k = Math.floor((t - 0.5) / every);
        arms = 1;
        if (t < 0.5) slump = 1 - 0.2 * Math.sin(t / 0.5 * Math.PI);
        if (T.float > 1) targetY = this.y + 0.6;
        if (k > this.fired && k < n) { this.fired = k; this.burst(12, k * 0.26, 6.5); this.slump = 1.2; }
        if (t > 0.5 + n * every + 0.4) this.setState('drift');
        break;
      }
      case 'pumpkins': { // bowling
        const n = [2, 3, 4][P], every = [1.05, 0.9, 0.8][P], k = Math.floor((t - 0.3) / every);
        arms = 1;
        if (k > this.fired && k < n) {
          this.fired = k;
          const mid = Math.atan2(dz, dx) + (k % 2 ? 0.17 : 0);
          for (let i = -2; i <= 2; i++) { const a = mid + i * 0.34; this.mech.fireHostile(this.x + Math.cos(a) * 1.8, this.y + 0.55, this.z + Math.sin(a) * 1.8, Math.cos(a), 0, Math.sin(a), 7 + P * 0.6, T.shot, { size: 1.9, ball: true }); }
          this.game.audio.play('land', { volume: 0.7 });
        }
        if (t > n * every + 0.8) this.setState('drift');
        break;
      }
      case 'beam': { // rainbow light sweeps round and round him: jump!
        const warm = 1, bars = P > 1 ? 3 : 2, last = 5.2;
        arms = 1; turn = 0;
        if (!this.beam) { this.beam = this.makeBeam(bars); this.beamYaw = face + Math.PI / bars; this.beamWay = Math.random() < 0.5 ? -1 : 1; this.game.audio.play('charge'); }
        if (at(warm)) this.game.audio.play('laser');
        if (P > 1 && at(warm + last / 2)) { this.beamWay *= -1; this.game.audio.play('laser', { pitch: 4 }); }
        // (it slows right down before it changes its mind)
        const ramp = P > 1 ? clamp(Math.abs(t - warm - last / 2) / 0.4, 0, 1) : 1;
        if (t > warm) this.beamYaw += this.beamWay * (0.95 + P * 0.1) * ramp * dt;
        this.holder.rotation.y = this.beamYaw;
        this.beam.position.set(this.x, this.y + 0.5, this.z);
        this.beam.rotation.y = this.beamYaw;
        const on = t > warm && t < warm + last, w = on ? 1 + Math.sin(this.t * 30) * 0.08 : 0.12 + 0.1 * Math.abs(Math.sin(t * 10));
        this.beam.scale.set(1, w, w);
        if (on && hero.y < this.y + 0.85 && dist > this.hitRadius && dist < this.radius) {
          const a = Math.atan2(-dz, dx);
          for (let i = 0; i < bars; i++) if (Math.abs(wrapAngle(a - this.beamYaw - i * Math.PI * 2 / bars)) * dist < 0.55) { this.hitHero(hero); break; }
        }
        if (t > warm + last) { this.mech.group.remove(this.beam); this.beam = null; this.setState('drift'); }
        break;
      }
      case 'rain': { // things fall out of the sky; the rings show where
        const n = [5, 7, 9][P], every = [0.45, 0.36, 0.3][P], k = Math.floor(t / every);
        arms = 1;
        if (k > this.fired && k < n) {
          this.fired = k;
          const a = Math.random() * Math.PI * 2, r = k % 3 === 0 ? 0 : 1 + Math.random() * 3.5, to = this.inside(hero.x + Math.cos(a) * r, hero.z + Math.sin(a) * r, 1);
          this.mark(to.x, to.z, 1.5, 1.4);
          this.mech.fireHostile(to.x, this.y + 12.2, to.z, 0, -1, 0, 8, T.shot, { size: 1.6, explode: 1.3 });
        }
        if (t > n * every + 1) this.setState('drift');
        break;
      }
      case 'circle': // round the arena, spitting fire
      case 'sweep': { // round the arena down low: a whole dragon to jump over, or stay in the middle
        const low = this.state === 'sweep', lasts = low ? 5.5 : 4.2, a0 = Math.atan2(this.z - this.home.z, this.x - this.home.x);
        if (first) { this.round = a0; if (low) { this.mark(this.home.x, this.home.z, 1.1, this.radius - 1.6); this.game.audio.play('roar', { pitch: 4 }); } }
        this.round += (low ? 1.15 + P * 0.1 : 0.8 + P * 0.1) * dt;
        const R = low ? this.radius - 4.5 - 3 * Math.sin(clamp((t - 1) / (lasts - 1), 0, 1) * Math.PI) : this.radius - 3;
        const tx = this.home.x + Math.cos(this.round) * R, tz = this.home.z + Math.sin(this.round) * R;
        face = Math.atan2(-(tz - this.z), tx - this.x); turn = 6;
        this.x = damp(this.x, tx, 3, dt); this.z = damp(this.z, tz, 3, dt);
        if (low) { targetY = this.y + 0.25; this.hot = t > 0.9; }
        const k = Math.floor(t / (low ? 1.3 : [0.75, 0.6, 0.5][P]));
        if (k > this.fired) { this.fired = k; if (!low) this.lob(hero.x + hero.vx * 0.5 * (k % 2), hero.z + hero.vz * 0.5 * (k % 2), 1.1, 1.3); }
        if (t > lasts) this.setState('drift');
        break;
      }
      case 'minions': {
        arms = 1;
        if (first) {
          const count = this.game.enemies.list.filter((e) => e.alive && e.fromBoss).length;
          for (let i = 0; i < Math.min(2 + (P > 1), 4 - count); i++) {
            const a = Math.random() * Math.PI * 2, to = this.inside(this.x + Math.cos(a) * 3, this.z + Math.sin(a) * 3);
            const e = this.game.enemies.spawn([T.minion, to.x, this.y + 2, to.z, { range: 6 }], this.game.level);
            e.fromBoss = true;
            e.lane = false;
            this.game.particles.burst(to.x, this.y + 1.5, to.z, 14, [T.tint, '#ffffff'], 5);
          }
          this.game.audio.play('magic');
        }
        if (t > 1) this.setState('drift');
        break;
      }
      default: this.setState('drift');
    }
    if (targetY !== null) this.holder.position.y = damp(this.holder.position.y, targetY, 6, dt);
    this.holder.position.x = this.x; this.holder.position.z = this.z;
    if (turn) this.holder.rotation.y += wrapAngle(face - this.holder.rotation.y) * (1 - Math.exp(-turn * dt));
    // Squash and stretch, arms and wings, and a flash of white (or a glow of temper).
    this.slump = damp(this.slump, slump, 14, dt);
    this.flash = Math.max(0, this.flash - dt);
    const pop = this.flash > 0 ? (this.strong ? 1.07 : 1.03) : 1, wide = pop * clamp(1 / Math.sqrt(this.slump), 0.9, 1.3);
    this.model.scale.set(wide, Math.max(0.03, this.slump * pop), wide);
    for (const [i, n] of ['armL', 'armR', 'wingL', 'wingR'].entries()) {
      const p = this.parts[n], s = i % 2 ? -1 : 1;
      if (p) p.rotation.x = s * (n.startsWith('wing') ? 0.4 + Math.sin(this.t * (this.hot ? 16 : 8)) * 0.5 : this.state === 'dizzy' ? 0.1 : Math.sin(this.t * (arms ? 11 : 2) + i) * (arms ? 0.45 : 0.25));
    }
    this.glow(this.flash > 0 ? (this.strong ? 0.5 : 0.14) : 0, this.state === 'temper' ? 0.5 + 0.3 * Math.sin(t * 18) : this.state === 'dizzy' ? 0 : P * (0.09 + 0.05 * Math.sin(this.t * 5)));
    this.followSegments(dt);
    this.shockRing(dt, hero);
    if (this.model.visible) this.bump(hero);
    this.fence(hero);
  }

  glow(white, red) {
    for (const { m, color, k } of this.mats) {
      if (white > 0.01) { m.emissive.set('#ffffff'); m.emissiveIntensity = white; }
      else if (red > 0.01) { m.emissive.set('#ff2a10'); m.emissiveIntensity = red; }
      else { m.emissive.copy(color); m.emissiveIntensity = k; }
    }
  }

  makeBeam(bars) {
    if (!beamMap) {
      const c = document.createElement('canvas'); c.width = 4; c.height = 48;
      const x = c.getContext('2d'); RAINBOW.forEach((q, i) => { x.fillStyle = q; x.fillRect(0, i * 8, 4, 8); });
      beamMap = new THREE.CanvasTexture(c); beamMap.colorSpace = THREE.SRGBColorSpace;
    }
    const g = new THREE.Group(), len = this.radius - this.hitRadius * 0.6;
    for (let i = 0; i < bars; i++) {
      const arm = new THREE.Group();
      const core = new THREE.Mesh(new THREE.BoxGeometry(len, 0.62, 0.62), new THREE.MeshBasicMaterial({ map: beamMap }));
      const halo = new THREE.Mesh(new THREE.BoxGeometry(len, 1.1, 1.1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false }));
      core.position.x = halo.position.x = this.hitRadius * 0.6 + len / 2;
      arm.add(core, halo);
      arm.rotation.y = i * Math.PI * 2 / bars;
      g.add(arm);
    }
    this.mech.group.add(g);
    return g;
  }

  // Shock ring after a slam.
  shockRing(dt, hero) {
    if (this.ringR > 0) {
      const c = this.ringAt || this;
      this.ringR += dt * 7;
      this.ring.position.set(c.x, this.y + 0.08, c.z);
      this.ring.scale.setScalar(this.ringR / 0.6);
      this.ring.material.opacity = clamp(1 - this.ringR / 13, 0, 0.9);
      const hd = Math.hypot(hero.x - c.x, hero.z - c.z);
      if (!this.ringHit && Math.abs(hd - this.ringR) < 0.7 && hero.y < this.y + 0.6 && hero.hurt <= 0) {
        this.ringHit = true;
        this.game.hurt(1, { x: (hero.x - c.x) / (hd || 1), z: (hero.z - c.z) / (hd || 1) });
      }
      if (this.ringR > 13) { this.ringR = 0; this.ring.material.opacity = 0; }
    }
  }

  // Touching him: a bonk from above (a big one when he's dizzy), a knock if he's charging, and
  // otherwise he's just solid.
  bump(hero) {
    const dx = hero.x - this.x, dz = hero.z - this.z, dist = Math.hypot(dx, dz) || 1, top = this.py + this.height * this.slump, near = this.hitRadius + 0.2;
    if (dist < near && hero.y < top + 0.3 && hero.y + hero.h > this.py) {
      if (hero.vy < -1 && hero.y > top - 1.4 && !this.hot && !this.busy) this.bonk(hero);
      else if (this.hot) this.hitHero(hero);
      else if (hero.y < top - 1.4) { hero.x += dx / dist * (near - dist); hero.z += dz / dist * (near - dist); }
    }
    // The Wing Wyrm's long body stings while he's swooping.
    if (this.hot) for (const seg of this.segs) {
      if (hero.hurt <= 0 && Math.hypot(hero.x - seg.position.x, hero.z - seg.position.z) < 0.9 && Math.abs(hero.y + 0.8 - seg.position.y) < 1) this.game.hurt(1, { x: Math.sign(hero.x - seg.position.x), z: Math.sign(hero.z - seg.position.z) });
    }
  }
  bonk(hero) {
    const dizzy = this.state === 'dizzy', g = this.game;
    hero.vy = 15; hero.bounced = true; hero.onGround = false;
    g.audio.play('bounce');
    g.rig.shake(0.3);
    this.say(dizzy ? 'BONK!' : 'BOP!');
    g.particles.burst(hero.x, hero.y, hero.z, 22, ['#ffffff', '#ffe14d', '#ff6fae'], 6);
    if (dizzy && hero.health < hero.maxHealth) { hero.health++; g.emitHud(); g.particles.burst(hero.x, hero.y + 1, hero.z, 10, ['#ff5e7a', '#ffb3c4'], 4); g.audio.play('heart'); }
    this.damage(dizzy ? 8 : 2, true);
    if (dizzy && this.alive && this.state === 'dizzy') { this.stars.visible = false; this.slump = 0.3; this.setState('drift'); }
  }

  // He comes down with a crash: a shock ring to jump over.
  thud() {
    this.game.audio.play('stomp');
    this.game.rig.shake(0.5);
    this.game.particles.burst(this.x, this.y + 0.3, this.z, 26, ['#ffffff', this.T.tint, '#ffe14d'], 7);
    this.ringR = 1.2; this.ringHit = false; this.ringAt = { x: this.x, z: this.z };
    this.slump = 0.55;
  }

  followSegments() {
    if (!this.segs.length) return;
    const p = this.holder.position;
    const last = this.trail[0];
    if (!last || Math.hypot(last.x - p.x, last.y - 0.8 - p.y, last.z - p.z) > 0.35) this.trail.unshift({ x: p.x, y: p.y + 0.8, z: p.z });
    if (this.trail.length > 80) this.trail.length = 80;
    this.segs.forEach((seg, i) => {
      const q = this.trail[Math.min(this.trail.length - 1, (i + 1) * 3)] || { x: p.x - i, y: p.y, z: p.z };
      seg.position.set(q.x, q.y, q.z);
      const nxt = this.trail[Math.max(0, (i + 1) * 3 - 1)] || q;
      seg.rotation.y = Math.atan2(-(nxt.z - q.z), nxt.x - q.x);
    });
  }
}
