// The Gingerbread Grump: a boss made from a child's cut-paper drawing of a candy cane gingerbread
// house. His roof, walls, windows, canes, gumdrops and angry teeth are the drawing itself (cut out
// by tools/cut_gingerbread.py), given some thickness and put on hinges; the icing, chimney,
// eyebrows, pupils and top teeth are ours.
//
// The fight: the eight gumdrops along his roof, lit like Christmas lights, are his crown and his
// ammunition. Each one hops off his head into a cane's hook and gets flung. Ones that miss stick to
// the floor for a while as bouncy pads. Once the crown is empty he's dizzy: bonk his roof! Then
// the lights pop back on, one note at a time. He also slams his canes down (jump the ring), rushes
// at you chomping (step aside, and he bonks into the fence), and near the end throws the whole
// crown up into the sky at once. Beaten, he isn't broken: he was only grumpy, and he dances.
import { THREE, toon, toonGradient, outlineMaterial } from '../engine/gfx.js';
import { damp, clamp, wrapAngle } from '../core/math.js';
import { box, floorHeight } from '../core/physics.js';
import { fileUrl } from '../files.js';
import { outlineGeometry } from './props.js';
import { Boss } from './boss.js';
import { ART } from './gingerbread-art.js';

const K = 5.6 / 1237; // metres per pixel of the photo
const X = (px) => (px - 778) * K;
const Y = (py) => (1257 - py) * K;
const LIGHTS = ['#5fc24e', '#27b8a8', '#ff5a50', '#7ccf4f', '#1fb0c4', '#ff6f8e', '#5fc24e', '#27b8a8'];
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12]; // the lights come back on up a major scale
const G = 18; // how fast thrown gumdrops fall
const PARTY = ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0', '#ffffff'];
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

let art = null; // the drawing, shared by every fight
function drawing() {
  if (!art) {
    art = new THREE.TextureLoader().load(fileUrl('assets/gingerbread.webp'));
    art.colorSpace = THREE.SRGBColorSpace;
    art.anisotropy = 4;
  }
  return art;
}
// Crayon on paper: shaded like the rest of the world, but never so dark that the drawing is lost.
const paper = (glow = 0.3) => new THREE.MeshToonMaterial({ map: drawing(), gradientMap: toonGradient(), emissive: '#ffffff', emissiveMap: drawing(), emissiveIntensity: glow });

// Look up each point's colour in the drawing from where it is on the piece. (The sides take the
// colour at the edge, so the canes' stripes carry on round.)
function paint(geo, name, ox, oy) {
  const [px, py, pw, ph, ax, ay, aw, ah] = ART.uv[name], [W, H] = ART.size;
  const pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const u = ax + ((pos.getX(i) + ox) / K + 778 - px) / pw * aw;
    const v = ay + (1257 - (pos.getY(i) + oy) / K - py) / ph * ah;
    uv[i * 2] = clamp(u, ax + 1, ax + aw - 1) / W;
    uv[i * 2 + 1] = 1 - clamp(v, ay + 1, ay + ah - 1) / H;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
function mesh(geo, mat, ink = 0.045) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  if (ink) m.add(new THREE.Mesh(outlineGeometry(geo), outlineMaterial(ink)));
  return m;
}
const thick = (points, depth) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false });
// A piece of the drawing, `depth` thick, hinged at the photo pixel (hx, hy).
function cutout(name, depth, hx = 778, hy = 1257, mat = paper()) {
  const ox = X(hx), oy = Y(hy);
  return mesh(paint(thick(ART.shapes[name].map(([x, y]) => [X(x) - ox, Y(y) - oy]), depth), name, ox, oy), mat);
}
function windowPane(name) {
  const [cx, cy, rx, ry] = ART.windows[name];
  const shape = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2; return [Math.cos(a) * rx * K, Math.sin(a) * ry * K]; });
  const m = mesh(paint(thick(shape, 0.09), name, X(cx), Y(cy)), paper(0.35), 0.03);
  m.position.set(X(cx), Y(cy), 0);
  return m;
}
// A gumdrop: a sugared dome, 1 wide and 1 tall, standing on its flat side.
let domeGeo = null;
const dome = () => (domeGeo ||= new THREE.LatheGeometry([[0, 0], [0.46, 0], [0.5, 0.08], [0.47, 0.34], [0.38, 0.62], [0.24, 0.83], [0.1, 0.94], [0, 0.96]].map(([x, y]) => new THREE.Vector2(x, y)), 18));
const candy = (i, glow = 0.45) => new THREE.MeshToonMaterial({ color: LIGHTS[i], gradientMap: toonGradient(), emissive: LIGHTS[i], emissiveIntensity: glow });

const v3 = new THREE.Vector3();

export class Gingerbread extends Boss {
  // The model faces +x, like every boss; the drawing is laid out facing +z inside `rig`.
  makeModel() {
    const root = new THREE.Group(), rig = this.body = new THREE.Group();
    rig.rotation.y = Math.PI / 2;
    root.add(rig);
    const icing = toon('#ffffff', { emissive: '#dfe9ff', emissiveIntensity: 0.25 });
    const P = this.parts;

    // The walls, and the mouth in them.
    const walls = cutout('body', 1.7);
    walls.position.z = -1.7;
    rig.add(walls);
    const mouth = P.mouth = mesh(new THREE.BoxGeometry(2.36, 1, 0.05), new THREE.MeshBasicMaterial({ color: '#3b0f12' }), 0.03);
    mouth.position.set(X(790), Y(1130), 0.02);
    rig.add(mouth);
    P.teeth = new THREE.Group();
    P.teeth.add(cutout('teeth', 0.14, 778, 1257, paper(0.45)));
    P.teeth.position.z = 0.12;
    P.fangs = new THREE.Group(); // the top row: the same teeth, hanging down
    const top = cutout('teeth', 0.12, 782, 1257, paper(0.45));
    top.rotation.z = Math.PI;
    top.scale.set(0.86, 0.72, 1);
    P.fangs.add(top);
    P.fangs.position.set(X(782), Y(905), 0.17);
    rig.add(P.teeth, P.fangs);

    // The eyes: his windows, with chocolate-button pupils and icing eyebrows.
    for (const [name, side] of [['eyeL', -1], ['eyeR', 1]]) {
      const pane = P[name] = windowPane(name);
      pane.position.z = 0.03;
      if (side > 0) pane.position.x -= 55 * K; // (out from behind the cane, so you see both his eyes)
      const pupil = mesh(new THREE.SphereGeometry(0.15, 14, 10), toon('#3a1d10'), 0.02);
      pupil.scale.z = 0.4;
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      shine.position.set(-0.05, 0.06, 0.14);
      pupil.add(shine);
      pupil.position.z = 0.12;
      pane.add(pupil);
      P[`${name}Pupil`] = pupil;
      const brow = P[`${name}Brow`] = mesh(new THREE.CapsuleGeometry(0.095, 0.72, 4, 10).rotateZ(Math.PI / 2), icing, 0.035);
      brow.position.set(pane.position.x - side * 0.06, Y(ART.windows[name][1]) + 0.42, 0.26);
      rig.add(pane, brow);
    }

    // The candy cane arms, hinged near the floor so they whip over like catapults.
    this.arms = [['caneL', 440, 130, 1], ['caneR', 1130, 1400, -1]].map(([name, hx, hook, side]) => {
      const pivot = new THREE.Group();
      pivot.position.set(X(hx) - side * 42 * K, Y(1215), 0.2);
      pivot.add(cutout(name, 0.34, hx, 1215));
      const tip = new THREE.Object3D(); // where the hook holds a gumdrop
      tip.position.set(X(hook) - X(hx), Y(700) - Y(1215), 0.45);
      pivot.add(tip);
      rig.add(pivot);
      return { pivot, tip, side, roll: 0, pitch: 0, act: null };
    });

    // The roof: his hat. It pops up when he's surprised.
    const roof = P.roof = new THREE.Group();
    roof.position.set(0, Y(575), 0);
    const tri = cutout('roof', 2.5, 778, 575);
    tri.position.z = -1.9;
    const attic = P.attic = windowPane('attic');
    attic.position.y -= Y(575);
    attic.position.z = 0.62;
    roof.add(tri, attic, this.makeIcing(icing), this.makeChimney(icing));
    rig.add(roof);

    // The crown of gumdrops, strung along the edge like Christmas lights.
    this.crown = ART.gumdrops.map(([cx, topY, base, half], i) => {
      const m = mesh(dome(), candy(i), 0.05);
      m.scale.set(half * 2.5 * K, (base - topY) * 1.3 * K, half * 2.5 * K);
      m.position.set(X(cx), Y(base) - Y(575) - 0.03, 0.68);
      roof.add(m);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: LIGHTS[i], blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      halo.position.set(m.position.x, m.position.y + 0.18, 0.85);
      halo.scale.setScalar(0.9);
      roof.add(halo);
      return { m, halo, size: m.scale.clone(), on: true, pop: 1, i };
    });

    // His garden: a giant peppermint, right across the arena.
    const mint = new THREE.Mesh(new THREE.CircleGeometry(this.radius - 0.4, 64), new THREE.MeshToonMaterial({ map: peppermint(), gradientMap: toonGradient(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    mint.rotation.x = -Math.PI / 2;
    mint.position.set(this.x, this.y + 0.02, this.z);
    mint.receiveShadow = true;
    this.mech.group.add(mint);

    this.flying = []; this.pads = []; this.act = 0; this.guard = 0; this.chips = 0;
    this.squash = 1; this.hop = 0; this.jaw = 0; this.lean = 0; this.mood = 0; this.partyT = 0; this.told = false; this.puff = 0;
    this.holder.rotation.y = Math.PI; // (he looks down the lane)
    this.awakeK = 0; // 0: a cosy little house, 1: teeth out
    return root;
  }

  // Thick icing over the roof, dripping down the front.
  makeIcing(mat) {
    const L = [X(214), Y(580) - Y(575)], A = [X(803), Y(14) - Y(575)], R = [X(1338), Y(560) - Y(575)];
    const outer = [], inner = [], N = 44;
    for (const [from, to, out] of [[L, A, 1], [A, R, 1]]) {
      const dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy), nx = -dy / len * out, ny = dx / len * out;
      for (let i = 0; i <= N; i++) {
        const s = i / N, x = from[0] + dx * s, y = from[1] + dy * s;
        const drip = 0.07 + 0.2 * Math.abs(Math.sin(s * Math.PI * 6)) ** 0.6 * (0.7 + 0.3 * Math.sin(s * 23));
        outer.push([x + nx * 0.17, y + ny * 0.17]);
        inner.push([x, y - drip]);
      }
    }
    const m = mesh(thick([...outer, ...inner.reverse()], 2.72), mat);
    m.position.z = -2.02;
    return m;
  }

  makeChimney(icing) {
    const g = new THREE.Group();
    const stack = mesh(new THREE.BoxGeometry(0.62, 1.3, 0.62), toon('#c9733a'));
    const cap = mesh(new THREE.BoxGeometry(0.8, 0.2, 0.8), icing);
    cap.position.y = 0.7;
    g.add(stack, cap);
    g.position.set(1.25, 1.75, -1.1);
    this.smokeAt = new THREE.Object3D();
    this.smokeAt.position.y = 0.95;
    g.add(this.smokeAt);
    return g;
  }

  // ---- The fight ------------------------------------------------------------------------------
  get phase() { return this.hp > this.maxHp * 0.66 ? 0 : this.hp > this.maxHp * 0.33 ? 1 : 2; }
  // The camera keeps him and the hero both in the picture, from the garden gate on.
  watch(hero) { return this.alive || this.partyT < 7 ? (Math.hypot(hero.x - this.x, hero.z - this.z) < 27 ? { x: this.x, y: this.y, z: this.z, h: 5.8 } : null) : null; }
  aimPoint() { return { ...super.aimPoint(), anyWay: this.awake && this.state !== 'wake' }; }
  get lit() { return this.crown.filter((c) => c.on); }

  wake() {
    if (this.awake) return;
    super.wake();
    this.setState('wake');
    this.say('CHOMP!', '#ff5a50');
  }

  say(text, color = '#ffe14d') { this.game.suits.word?.(text, this.x, this.py + this.height + 0.9, this.z, color); }

  // Shots knock the lights off his crown, one after another; with his crown on they hardly hurt
  // him. With it gone he's dizzy, and everything counts.
  damage(n, stomp = false) {
    if (!this.alive || this.state === 'wake' || (!stomp && this.guard > 0)) return;
    const dizzy = this.state === 'dizzy';
    if (!stomp) {
      this.guard = 0.28;
      n = dizzy ? 1 : 0.4;
      if (!dizzy && this.lit.length && ++this.chips >= 4) { this.chips = 0; this.popLight(); }
    }
    this.hop = Math.max(this.hop, 0.25);
    const was = this.phase;
    super.damage(n);
    if (this.alive && this.phase > was) this.say(['', 'GRRR!', 'MY GUMDROPS!'][this.phase], '#ff5a50');
  }
  popLight() {
    const L = this.lit, c = L[Math.floor(Math.random() * L.length)], g = this.game;
    c.on = false;
    c.m.getWorldPosition(v3);
    g.particles.burst(v3.x, v3.y, v3.z, 16, [LIGHTS[c.i], '#ffffff'], 5);
    g.audio.play('pop', { pitch: 8 - L.length });
    g.hero.sparkles += 1;
    g.emitHud();
  }

  shotHits(s) {
    // A well-aimed shot pops a flying gumdrop into sweets.
    for (const f of this.flying) {
      if (f.dead || Math.hypot(s.x - f.x, s.y - f.y, s.z - f.z) > 0.75 + (s.radius || 0)) continue;
      f.dead = true;
      this.game.particles.burst(f.x, f.y, f.z, 14, [LIGHTS[f.i], '#ffffff'], 5);
      this.game.hero.sparkles += 2;
      this.game.audio.play('pop');
      this.game.suits.word?.('YUM!', f.x, f.y + 0.6, f.z, LIGHTS[f.i]);
      this.game.emitHud();
      return true;
    }
    return super.shotHits(s);
  }

  // What he does next. Each round uses up the crown, then he's dizzy, then the lights come back.
  next() {
    const rounds = [
      ['volley', 'smash', 'volley', 'dizzy', 'relight'],
      ['volley', 'rush', 'volley', 'smash', 'dizzy', 'relight'],
      ['rush', 'smash', 'storm', 'dizzy', 'relight'],
    ];
    if (this.act === 0) this.plan = rounds[this.phase];
    if (!this.lit.length && !['dizzy', 'relight'].includes(this.plan[this.act])) this.act = this.plan.indexOf('dizzy');
    const act = this.plan[this.act];
    this.act = (this.act + 1) % this.plan.length;
    this.setState(act);
  }

  // Which way he looks: at the hero, but never so far round that the camera loses his face.
  faceHero(hero, dt, free = false) {
    let yaw = Math.atan2(-(hero.z - this.z), hero.x - this.x);
    if (!free) { const cam = this.game.rig.yaw + Math.PI; yaw = cam + clamp(wrapAngle(yaw - cam), -0.95, 0.95); }
    this.holder.rotation.y += wrapAngle(yaw - this.holder.rotation.y) * (1 - Math.exp(-(free ? 9 : 4) * dt));
  }

  update(dt, hero) {
    this.t += dt; this.stateT += dt;
    this.guard = Math.max(0, this.guard - dt);
    this.updateGumdrops(dt, hero);
    if (!this.alive) { this.party(dt); this.pose(dt, hero); return; }
    const dist = Math.hypot(hero.x - this.x, hero.z - this.z);
    if (!this.awake) {
      if (dist < this.radius) this.wake();
      this.pose(dt, hero);
      return;
    }
    const P = this.phase, quick = [1, 0.8, 0.7][P];
    let squash = 1, face = true;
    switch (this.state) {
      case 'wake': {
        this.awakeK = ease(this.stateT / 0.5);
        this.jaw = Math.abs(Math.sin(this.stateT * 14)) * 0.8;
        this.hop = Math.max(this.hop, 0.9 - this.stateT);
        if (this.stateT > 1.6) { this.jaw = 0; this.setState('drift'); }
        break;
      }
      case 'drift': { // waddle after the hero
        const sp = [1.5, 2, 2.4][P];
        if (dist > 4.2) { this.x += (hero.x - this.x) / dist * sp * dt; this.z += (hero.z - this.z) / dist * sp * dt; }
        this.keepInArena(3);
        this.lean = Math.sin(this.t * 7) * 0.07;
        if (this.stateT > [1.3, 1, 0.8][P]) this.next();
        break;
      }
      case 'volley': { // fling four gumdrops, left arm, right arm
        const gap = 0.95 * quick, k = Math.floor(this.stateT / gap);
        if (k > this.fired && k < 4) {
          this.fired = k;
          const arm = this.arms[k % 2], c = this.lit[k % 2 ? this.lit.length - 1 : 0];
          if (c) this.load(arm, c, quick);
        }
        if (this.stateT > gap * 4 + 0.5 || (!this.lit.length && this.arms.every((a) => !a.act))) this.setState('drift');
        break;
      }
      case 'smash': { // both canes up... and down
        const t = this.stateT, wind = 0.75 * quick;
        for (const a of this.arms) {
          a.free = false;
          a.roll = 0.12 * a.side;
          a.pitch = t < wind ? -0.55 * ease(t / (wind * 0.7)) : t < wind + 0.12 ? -0.55 + 1.9 * ((t - wind) / 0.12) : 1.35 * (1 - ease((t - wind - 1) / 0.4));
        }
        if (t < wind) this.hop = Math.max(this.hop, 0.5 * ease(t / wind));
        if (t >= wind + 0.1 && this.fired < 0) {
          this.fired = 0;
          this.game.audio.play('stomp');
          this.game.rig.shake(0.5);
          this.game.particles.burst(this.x, this.y + 0.3, this.z, 30, ['#ffffff', '#ffb3d1', '#ff5a8a'], 8);
          this.ringR = 1.6; this.ringHit = false;
          this.say('SMASH!', '#ff6fae');
        }
        if (t > wind + 1.5) { this.releaseArms(); this.setState('drift'); }
        break;
      }
      case 'rush': { // chatter... then charge, chomping
        const t = this.stateT, wind = 0.95 * quick;
        if (t < wind) {
          this.jaw = Math.abs(Math.sin(t * 26)) * 0.55;
          this.lean = Math.sin(t * 60) * 0.03;
          this.dash = { x: (hero.x - this.x) / (dist || 1), z: (hero.z - this.z) / (dist || 1) };
          this.faceHero(hero, dt, true);
          if (Math.floor(t / 0.16) > this.fired) { this.fired = Math.floor(t / 0.16); this.game.audio.play('tap', { pitch: -6 }); }
        } else {
          const k = Math.floor((t - wind) / 0.17);
          if (k + 100 > this.fired) { this.fired = k + 100; this.game.audio.play('crunch'); if (k % 2 === 0) this.say('CHOMP!', '#ffffff'); }
          this.jaw = Math.abs(Math.sin((t - wind) * Math.PI / 0.17)) * 1;
          this.x += this.dash.x * 11 * dt; this.z += this.dash.z * 11 * dt;
          if (Math.random() < dt * 30) this.game.particles.spawn(this.x + (Math.random() - 0.5) * 3, this.y + 0.3, this.z + (Math.random() - 0.5) * 3, '#ffffff', 0.6, 0.5, -this.dash.x * 3, 1.5, -this.dash.z * 3);
          const bx = this.x, bz = this.z;
          this.keepInArena(2.2);
          const bonk = Math.hypot(bx - this.x, bz - this.z) > 0.01;
          if (bonk || t > wind + 1.4) {
            this.jaw = 0;
            if (bonk) { this.say('BONK!'); this.game.rig.shake(0.4); this.game.audio.play('bosshit', { pitch: -8 }); this.hop = 1; }
            this.setState('drift');
            this.stateT = -0.9; // (catching his breath)
          }
        }
        face = false;
        break;
      }
      case 'storm': { // the whole crown goes up...
        const t = this.stateT;
        this.lean = Math.sin(t * 40) * 0.03 * (t < 1 ? 1 : 0);
        for (const a of this.arms) { a.free = false; a.roll = 0.9 * a.side * ease(t / 0.4) * (1 - ease((t - 1.1) / 0.4)); a.pitch = 0; }
        if (t < 0.7) this.jaw = ease(t / 0.4);
        if (t > 0.7 && this.fired < 0) {
          this.fired = 0; this.jaw = 0; this.hop = 1.4;
          this.say('GUMDROP STORM!', '#7ccf4f');
          this.game.audio.play('cannon');
          this.lit.forEach((c, k) => { // ...and comes down all around, every other one on the hero
            const a = Math.random() * Math.PI * 2, r = 2 + Math.random() * 4;
            this.fling(c, { up: 1.25 + k * 0.3, to: k % 2 ? () => [this.home.x + Math.cos(a) * r * 1.6, this.home.z + Math.sin(a) * r * 1.6] : () => [hero.x, hero.z] });
          });
        }
        if (t > 4.6) { this.releaseArms(); this.setState('drift'); }
        break;
      }
      case 'dizzy': { // no gumdrops, no puff: down he goes
        if (this.fired < 0) {
          this.fired = 0;
          this.lit.forEach((c) => { c.on = false; }); // (any he didn't get to throw)
          this.game.audio.play('squish');
          this.game.audio.play('boop', { pitch: -5 });
          if (!this.told) { this.told = true; this.game.events.toast?.('Out of gumdrops! Bonk his roof!'); } else this.say('UH OH...', '#7fe3f5');
        }
        squash = 0.52 + Math.sin(this.t * 5) * 0.02;
        this.lean = Math.sin(this.t * 3) * 0.12;
        this.stars.visible = true;
        this.stars.children.forEach((st, i) => { const a = this.t * 3 + i / 5 * Math.PI * 2; st.position.set(Math.cos(a) * 1.7, this.height + 0.3, Math.sin(a) * 1.7); });
        if (this.stateT > [4.2, 3.8, 3.4][P]) this.setState('drift');
        break;
      }
      case 'relight': { // the lights pop back on, up the scale
        const k = Math.floor(this.stateT / 0.13);
        if (k > this.fired && k < 8) {
          this.fired = k;
          const c = this.crown[k];
          c.on = true; c.pop = 0;
          this.game.audio.play('chime', { pitch: SCALE[k], volume: 0.6 });
        }
        if (this.stateT > 1.4) this.setState('drift');
        break;
      }
      default: this.setState('drift');
    }
    if (this.state !== 'dizzy') this.stars.visible = false;
    if (face) this.faceHero(hero, dt);
    this.squash = damp(this.squash, squash, squash < 1 ? 12 : 7, dt);
    this.height = 5.6 * Math.min(1, this.squash + 0.02);
    this.pose(dt, hero);
    this.shockRing(dt, hero);
    this.bump(hero);
  }

  // Bonk his roof when he's dizzy for a big hit; otherwise it's a bump (or a chomp).
  bump(hero) {
    const dx = hero.x - this.x, dz = hero.z - this.z, dist = Math.hypot(dx, dz), top = this.py + this.height;
    if (dist > this.hitRadius + 0.2 || hero.y > top + 0.3 || hero.y + hero.h < this.py) return;
    if (hero.vy < -1 && hero.y > top - 1.5) {
      const dizzy = this.state === 'dizzy';
      hero.vy = 15; hero.bounced = true; hero.onGround = false;
      this.game.audio.play('bounce');
      this.game.rig.shake(0.35);
      this.say(dizzy ? 'BONK!' : 'BOP!');
      this.game.particles.burst(hero.x, hero.y, hero.z, 22, ['#ffffff', '#ffe14d', '#ff6fae'], 6);
      if (dizzy && hero.health < hero.maxHealth) { hero.health++; this.game.emitHud(); this.game.particles.burst(hero.x, hero.y + 1, hero.z, 10, ['#ff5e7a', '#ffb3c4'], 4); } // (a bite of gingerbread)
      this.damage(dizzy ? 8 : 2, true);
      if (dizzy && this.alive) this.setState('drift');
    } else if (this.state === 'rush' && this.jaw > 0) {
      if (hero.hurt <= 0) this.game.hurt(1, { x: dx / (dist || 1), z: dz / (dist || 1) });
    } else { // he's solid, but only his attacks hurt
      const out = this.hitRadius + 0.2 - dist;
      hero.x += dx / (dist || 1) * out; hero.z += dz / (dist || 1) * out;
    }
  }

  // ---- Gumdrops ---------------------------------------------------------------------------------
  releaseArms() { for (const a of this.arms) a.free = true; }

  // An arm takes a gumdrop off the crown, winds up and throws it.
  load(arm, c, quick) { arm.act = { t: 0, c, quick, from: c.m.getWorldPosition(new THREE.Vector3()), thrown: false }; c.on = false; this.game.audio.play('pop', { volume: 0.6 }); }

  // Send one of the crown's gumdrops through the air to a spot on the floor.
  fling(c, { from = null, up = 0, time = 1, to }) {
    c.on = false;
    const p = from || c.m.getWorldPosition(new THREE.Vector3());
    const m = mesh(dome(), candy(c.i, 0.5));
    m.scale.setScalar(0.95);
    this.mech.group.add(m);
    const ring = new THREE.Mesh(ringGeo(), new THREE.MeshBasicMaterial({ color: LIGHTS[c.i], transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    this.mech.group.add(ring);
    const f = { i: c.i, m, ring, x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, t: 0, up, time, to, sx: p.x, sy: p.y, sz: p.z };
    if (!up) this.aim(f);
    this.flying.push(f);
  }

  aim(f) {
    let [tx, tz] = f.to();
    // Always lands inside the arena.
    const hx = tx - this.home.x, hz = tz - this.home.z, d = Math.hypot(hx, hz), most = this.radius - 1;
    if (d > most) { tx = this.home.x + hx / d * most; tz = this.home.z + hz / d * most; }
    const fy = floorHeight(tx, tz, this.y + 1.5, this.game.level.solids.filter((s) => s.style !== 'gumpad'));
    Object.assign(f, { tx, tz, ty: Number.isFinite(fy) ? fy : this.y, aimed: true, t: 0 });
    f.vx = (tx - f.x) / f.time; f.vz = (tz - f.z) / f.time;
    f.vy = (f.ty - f.y + 0.5 * G * f.time * f.time) / f.time;
  }

  updateGumdrops(dt, hero) {
    const g = this.game;
    for (const f of this.flying) {
      if (f.dead) continue;
      f.t += dt;
      if (f.up && !f.aimed) { // on its way up, out of sight
        f.y = f.sy + 26 * f.t;
        if (f.t > f.up) { [f.x, f.z] = f.to(); f.time = 1.15; const to = [f.x, f.z]; f.to = () => to; f.y = this.y + 15; this.aim(f); }
      } else {
        f.vy -= G * dt;
        f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        // The ring on the floor closes in as it lands.
        const k = clamp(f.t / f.time, 0, 1);
        f.ring.position.set(f.tx, f.ty + 0.06, f.tz);
        f.ring.scale.setScalar(1.9 - k * 1.1);
        f.ring.material.opacity = 0.35 + 0.55 * k;
        if (hero.hurt <= 0 && this.alive && Math.hypot(hero.x - f.x, hero.z - f.z) < 0.85 && f.y < hero.y + hero.h && f.y + 0.9 > hero.y) {
          f.dead = true;
          g.particles.burst(f.x, f.y + 0.4, f.z, 12, [LIGHTS[f.i], '#ffffff'], 5);
          g.hurt(1, { x: Math.sign(f.vx) * 0.6, z: Math.sign(f.vz) * 0.6 });
        } else if (f.vy < 0 && f.y <= f.ty) { f.dead = true; this.stick(f); }
      }
      f.m.position.set(f.x, f.y, f.z);
      f.m.rotation.x += dt * 7; f.m.rotation.z += dt * 5;
      if (Math.random() < 0.25) g.particles.spawn(f.x, f.y + 0.4, f.z, LIGHTS[f.i], 0.35, 0.4);
    }
    for (const f of this.flying) if (f.dead) this.mech.group.remove(f.m, f.ring);
    this.flying = this.flying.filter((f) => !f.dead);
    for (const p of this.pads) {
      p.t += dt;
      const born = Math.min(1, p.t / 0.18), going = clamp((p.life - p.t) / 0.4, 0, 1);
      p.boing = damp(p.boing, 0, 7, dt);
      if (hero.vy > 8 && Math.abs(hero.x - p.x) < 1 && Math.abs(hero.z - p.z) < 1 && hero.y < p.y + 1.6 && p.boing < 0.1) p.boing = 1;
      const wob = 1 + Math.sin(p.t * 16) * 0.12 * Math.exp(-p.t * 3) - p.boing * 0.35;
      p.m.scale.set(1.5 * born * going * (2 - wob), 0.95 * born * going * wob, 1.5 * born * going * (2 - wob));
      p.m.visible = p.life - p.t > 1 || Math.floor(p.t * 10) % 2 === 0; // (blinks before it goes)
      if (p.t >= p.life) this.unstick(p);
    }
    this.pads = this.pads.filter((p) => !p.gone);
  }

  // It lands with a splat and stays a while: a bouncy pad, tall enough to reach his roof from.
  stick(f) {
    const m = mesh(dome(), candy(f.i, 0.35));
    m.position.set(f.x, f.ty, f.z);
    m.scale.setScalar(0.01);
    this.mech.group.add(m);
    const solid = box(f.x - 0.75, f.ty, f.z - 0.75, f.x + 0.75, f.ty + 0.8, f.z + 0.75, { oneWay: true, style: 'gumpad', bouncy: 18.5 });
    this.game.level.solids.push(solid);
    this.pads.push({ m, solid, x: f.x, y: f.ty, z: f.z, t: 0, life: 7, boing: 0 });
    if (this.pads.length > 7) this.unstick(this.pads.shift());
    this.game.audio.play('squish', { volume: 0.8 });
    this.game.particles.burst(f.x, f.ty + 0.2, f.z, 10, [LIGHTS[f.i], '#ffffff'], 4);
  }
  unstick(p) {
    p.gone = true;
    this.mech.group.remove(p.m);
    const s = this.game.level.solids, i = s.indexOf(p.solid);
    if (i >= 0) s.splice(i, 1);
  }

  // ---- Looks --------------------------------------------------------------------------------------
  updateArms(dt, hero) {
    for (const arm of this.arms) {
      const a = arm.act;
      if (a) {
        a.t += dt / a.quick;
        const wind = ease(a.t / 0.45), whip = clamp((a.t - 0.55) / 0.13, 0, 1), rest = ease((a.t - 0.8) / 0.35);
        arm.roll = arm.side * 0.42 * wind * (1 - whip * 0.8) * (1 - rest);
        arm.pitch = (-0.5 * wind + 1.35 * whip) * (1 - rest);
        if (!a.thrown) {
          // The gumdrop hops from the crown into the hook, and waits there.
          const m = a.m ||= (() => { const n = mesh(dome(), candy(a.c.i, 0.6)); n.scale.setScalar(0.8); this.mech.group.add(n); return n; })();
          arm.tip.getWorldPosition(v3);
          const k = clamp(a.t / 0.4, 0, 1);
          m.position.set(a.from.x + (v3.x - a.from.x) * k, a.from.y + (v3.y - a.from.y) * k + Math.sin(k * Math.PI) * 1.6, a.from.z + (v3.z - a.from.z) * k);
          m.rotation.z += dt * 6 * (1 - k);
          if (a.t > 0.62) {
            a.thrown = true;
            this.mech.group.remove(m);
            const far = Math.hypot(hero.x - this.x, hero.z - this.z), time = clamp(far / 9, 0.8, 1.2) * (this.phase ? 0.92 : 1);
            // A little ahead of where he's running.
            const lead = 0.45 * time, to = [hero.x + hero.vx * lead, hero.z + hero.vz * lead];
            this.fling(a.c, { from: v3.clone(), time, to: () => to });
            this.game.audio.play('whoosh', { volume: 0.8 });
          }
        }
        if (a.t > 1.15) { arm.act = null; arm.free = true; }
      } else if (arm.free !== false) {
        arm.roll = damp(arm.roll, arm.side * (0.05 + Math.sin(this.t * 2.2 + arm.side) * 0.05) * this.awakeK, 8, dt);
        arm.pitch = damp(arm.pitch, 0, 8, dt);
      }
      arm.pivot.rotation.set(arm.pitch, 0, arm.roll);
    }
  }

  pose(dt, hero) {
    const P = this.parts, w = this.awakeK, dizzy = this.state === 'dizzy' && this.alive, rage = this.awake && this.alive ? this.phase / 2 : 0;
    this.updateArms(dt, hero);
    this.flash = Math.max(0, this.flash - dt);
    this.holder.position.set(this.x, this.y, this.z);
    // Squashed like an accordion when dizzy; a little breathing otherwise.
    const breathe = 1 + Math.sin(this.t * 2.4) * 0.012, hit = this.flash > 0 ? 1.06 : 1;
    this.body.scale.set((1 + (1 - this.squash) * 0.35) * hit, this.squash * breathe * hit, hit);
    if (this.state !== 'drift' && this.state !== 'rush' && !dizzy && this.state !== 'storm' && this.alive) this.lean = damp(this.lean, 0, 8, dt);
    this.body.rotation.z = this.lean;
    // The roof jumps, tilts and settles.
    this.hop = damp(this.hop, 0, 5, dt);
    P.roof.position.y = Y(575) + this.hop * 0.9;
    P.roof.rotation.z = Math.sin(this.t * 1.7) * 0.015 * w + this.hop * 0.08 * Math.sin(this.t * 20) + (dizzy ? Math.sin(this.t * 3) * 0.08 : 0);
    // The mouth: shut tight and gritting, or wide open.
    const open = this.jaw;
    P.teeth.position.y = (w - 1) * 1.15 - open * 0.42 + (this.awake && this.alive ? Math.sin(this.t * 31) * 0.012 * (1 + rage * 2) : 0);
    P.fangs.position.y = Y(905) + open * 0.3;
    P.fangs.scale.y = Math.max(0.01, w);
    P.mouth.scale.y = Math.max(0.01, w * (1.12 + open * 0.75));
    P.mouth.position.y = Y(1130) + open * 0.12;
    P.fangs.visible = P.mouth.visible = w > 0.02;
    // Eyes: dark and shut asleep, warm and wide awake, red with rage, rolling when dizzy.
    const look = clamp(wrapAngle(Math.atan2(-(hero.z - this.z), hero.x - this.x) - this.holder.rotation.y), -1, 1);
    const blink = this.awake && !dizzy && this.t % 3.7 < 0.12 ? 0.12 : 1;
    for (const [n, side] of [['eyeL', -1], ['eyeR', 1]]) {
      P[n].scale.y = blink;
      P[n].material.emissive.setRGB(1, 1 - rage * 0.45, 1 - rage * 0.6);
      P[n].material.emissiveIntensity = dizzy ? 0.12 : 0.3 + w * 0.35 + rage * 0.15;
      const pu = P[`${n}Pupil`];
      pu.visible = w > 0.3;
      if (dizzy) pu.position.set(Math.cos(this.t * 8) * 0.17, Math.sin(this.t * 8) * 0.17, 0.12);
      else pu.position.set(damp(pu.position.x, -look * -0.2, 8, dt), damp(pu.position.y, this.alive ? -0.06 : 0.04, 8, dt), 0.12);
      const brow = P[`${n}Brow`], mood = !this.alive ? -0.45 : dizzy ? -0.4 : 0.38 + rage * 0.2 + open * 0.12;
      brow.visible = w > 0.3;
      brow.rotation.z = damp(brow.rotation.z, -side * -mood * w, 9, dt);
      brow.position.y = Y(ART.windows[n][1]) + (this.alive && !dizzy ? 0.4 : 0.56);
    }
    P.attic.material.emissiveIntensity = 0.3 + w * 0.25 + Math.sin(this.t * 3) * 0.08;
    // The lights chase along the crown; when he's about to throw them all, they go wild.
    const speed = !this.alive ? 9 : this.state === 'storm' ? 24 : 4 + rage * 5;
    for (const c of this.crown) {
      c.pop = Math.min(1, c.pop + dt * 5);
      const pop = c.on ? 1 + Math.sin(c.pop * Math.PI) * 0.6 : 0, k = 0.5 + 0.5 * Math.sin(this.t * speed - c.i * 0.8);
      c.m.visible = c.halo.visible = c.on;
      c.m.scale.copy(c.size).multiplyScalar(Math.max(0.01, pop * (c.pop < 1 ? c.pop : 1)));
      c.m.material.emissiveIntensity = 0.25 + k * 0.75;
      c.halo.material.opacity = 0.15 + k * 0.55;
    }
    // Chimney smoke: a lazy puff asleep, a steam train when cross.
    this.puff -= dt;
    if (this.puff <= 0) {
      this.puff = this.awake && this.alive ? 0.24 - rage * 0.14 : 0.7;
      this.smokeAt.getWorldPosition(v3);
      this.game.particles.spawn(v3.x, v3.y, v3.z, rage > 0.6 ? '#ffb0a0' : '#ffffff', 0.9, 1.3, (Math.random() - 0.5) * 0.6, 1.7, (Math.random() - 0.5) * 0.6);
    }
  }

  // ---- Beaten: he was only grumpy --------------------------------------------------------------
  defeat() {
    const g = this.game;
    this.alive = false;
    this.partyT = 0;
    this.stars.visible = false;
    this.ringR = 0; this.ring.material.opacity = 0;
    for (const f of this.flying) { f.dead = true; g.particles.burst(f.x, f.y, f.z, 8, [LIGHTS[f.i]]); }
    for (const p of [...this.pads]) this.unstick(p);
    this.pads = [];
    for (const a of this.arms) { if (a.act?.m) this.mech.group.remove(a.act.m); a.act = null; a.free = false; }
    g.audio.play('win');
    g.rig.shake(0.6);
    g.slowMo(0.9, 0.35);
    g.particles.burst(this.x, this.py + 3, this.z, 90, PARTY, 11);
    g.events.boss?.(null);
    g.events.music?.(g.levelData.music);
    this.hop = 2.6;
    g.hero.sparkles += 25;
    g.emitHud();
    if (this.def.opens) this.mech.openGate(this.def.opens);
  }

  party(dt) {
    const g = this.game, t = this.partyT += dt, was = t - dt, at = (s) => was < s && t >= s;
    if (at(1.1)) { g.audio.play('jingle'); this.say('HA HA HA!', '#ffe14d'); }
    if (at(1.6)) g.events.toast?.('He was only grumpy! Now he wants to dance!');
    this.crown.forEach((c, i) => { if (at(1 + i * 0.13)) { c.on = true; c.pop = 0; g.audio.play('chime', { pitch: SCALE[i], volume: 0.6 }); } });
    const k = ease((t - 0.8) / 0.8);
    this.squash = damp(this.squash, 1, 6, dt);
    this.model.scale.setScalar(1 - k * 0.34);
    this.x = damp(this.x, this.home.x, 1.5 * k, dt); this.z = damp(this.z, this.home.z - 5, 1.5 * k, dt);
    const cam = g.rig.yaw + Math.PI;
    this.holder.rotation.y += wrapAngle(cam - this.holder.rotation.y) * Math.min(1, dt * 3);
    this.jaw = t < 1 ? 0 : 0.45 + Math.sin(t * 9) * 0.35;
    this.lean = Math.sin(t * 4.4) * 0.13 * k;
    if (t > 1) { if (Math.floor(t * 1.4) !== Math.floor(was * 1.4)) this.hop = 0.5; }
    this.arms.forEach((a, i) => { a.pitch = 0; a.roll = damp(a.roll, a.side * (0.3 + 0.3 * Math.sin(t * 8.8 + i * Math.PI)) * k, 10, dt); });
    if (t < 9 && Math.random() < dt * 9) g.particles.spawn(this.x + (Math.random() - 0.5) * 6, this.y + 6, this.z + (Math.random() - 0.5) * 6, PARTY[Math.floor(Math.random() * 7)], 0.5, 1.8, 0, -1.5, 0, 1);
  }
}

let mintT = null;
function peppermint() {
  if (mintT) return mintT;
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d'), R = 512, N = 9;
  x.fillStyle = '#fbf3f7'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < N; i++) {
    x.beginPath(); // a curved stripe from the middle to the rim
    for (let k = 0; k <= 30; k++) { const r = R * k / 30, a = i / N * Math.PI * 2 + k / 30 * 1.5; x.lineTo(R + Math.cos(a) * r, R + Math.sin(a) * r); }
    for (let k = 30; k >= 0; k--) { const r = R * k / 30, a = (i + 0.5) / N * Math.PI * 2 + k / 30 * 1.5; x.lineTo(R + Math.cos(a) * r, R + Math.sin(a) * r); }
    x.fillStyle = '#f9b3c5'; x.fill();
  }
  x.globalAlpha = 0.16; x.lineWidth = 7; x.lineCap = 'round'; // crayon strokes
  for (let i = 0; i < 500; i++) { const px = Math.random() * 1024, py = Math.random() * 1024; x.strokeStyle = i % 2 ? '#ffffff' : '#e87f9b'; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 60, py - 26); x.stroke(); }
  x.globalAlpha = 1; x.strokeStyle = '#e05a78'; x.lineWidth = 16; x.beginPath(); x.arc(R, R, R - 9, 0, 7); x.stroke();
  mintT = new THREE.CanvasTexture(c); mintT.colorSpace = THREE.SRGBColorSpace; mintT.anisotropy = 4;
  return mintT;
}
let ringG = null;
const ringGeo = () => (ringG ||= new THREE.RingGeometry(0.62, 0.85, 32));
let glowT = null;
function glowTexture() {
  if (glowT) return glowT;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return (glowT = new THREE.CanvasTexture(c));
}
