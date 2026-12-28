// Tiny planets (Saturn's Rings): little round worlds you can run all the way around. Gravity
// pulls toward each planet's middle, and launch stars fling you from one planet to the next.
//
// Level data:
//   planets: [{ x, y, z, r, color, bands: [[latitude, color, width]], ring: { r0, r1, color, tilt },
//               dress: [[model, [dx, dy, dz], scale]],         things standing on it (dx.. = which way from the middle)
//               stars: [{ at: [dx, dy, dz], to: planet index | [x, y, z], land: [dx, dy, dz] }] }]
//   launchStars: [{ x, y, z, to: planet index, land }]        stars out in the ordinary world
// A star's `to` is another planet (you land on it at `land`, or its top) or a point back in the
// ordinary world, where the usual boxes-and-floors rules take over again.
import { THREE, toon, withOutline } from '../engine/gfx.js';
import { makeMergedModel, hasModel } from '../engine/models.js';

const V = THREE.Vector3;
const GRAV = 24, JUMP = 10.5, SPEED = 6.4;
const Y = new V(0, 1, 0);

// Any direction flat to the ground under `up`.
const anyFlat = (up) => { const a = Math.abs(up.y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0); return a.addScaledVector(up, -a.dot(up)).normalize(); };
const flatten = (v, up) => { v.addScaledVector(up, -v.dot(up)); if (v.lengthSq() < 1e-6) v.copy(anyFlat(up)); return v.normalize(); };

function starMesh() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.32 : 0.8;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
  g.center();
  const m = new THREE.Mesh(g, toon('#ffe14d', { emissive: '#ffb400', emissiveIntensity: 0.5 }));
  withOutline(m, 0.04);
  return m;
}

export class Planets {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.list = [];
    this.stars = [];
    this.t = 0;
  }

  clear() {
    this.game.scene.remove(this.group);
    this.group = new THREE.Group();
    this.list = []; this.stars = [];
  }

  build(level, data) {
    this.clear();
    if (!data.planets && !data.launchStars) return;
    this.game.scene.add(this.group);
    (data.planets || []).forEach((p, i) => {
      const c = new V(p.x, p.y, p.z);
      const g = new THREE.Group();
      g.position.copy(c);
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r, 4), toon(p.color || '#b8e0ff'));
      withOutline(ball, 0.05);
      ball.castShadow = ball.receiveShadow = true;
      g.add(ball);
      // Stripes, like a little gas giant.
      for (const [lat, col, w] of p.bands || []) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(p.r * Math.cos(lat) + 0.01, w, 6, 56), toon(col));
        band.rotation.x = Math.PI / 2;
        band.position.y = p.r * Math.sin(lat);
        g.add(band);
      }
      if (p.ring) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(p.ring.r0, p.ring.r1, 64), toon(p.ring.color || '#f2d59a', { side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
        ring.rotation.x = -Math.PI / 2 + (p.ring.tilt || 0.35);
        g.add(ring);
      }
      for (const [name, dir, s = 1] of p.dress || []) {
        if (!hasModel(name)) continue;
        const m = makeMergedModel(name);
        const n = new V(...dir).normalize();
        m.position.copy(n).multiplyScalar(p.r - 0.05);
        m.quaternion.setFromUnitVectors(Y, n);
        m.rotateY((dir[0] * 7 + dir[2] * 3) % 6.28);
        m.scale.setScalar(s);
        g.add(m);
      }
      this.group.add(g);
      const planet = { ...p, c, g, index: i };
      this.list.push(planet);
      for (const st of p.stars || []) {
        const n = new V(...st.at).normalize();
        this.stars.push(this.makeStar(c.clone().addScaledVector(n, p.r + 0.35), n, st, planet));
      }
    });
    for (const st of data.launchStars || []) this.stars.push(this.makeStar(new V(st.x, st.y + 0.35, st.z), Y.clone(), st, null));
  }

  makeStar(pos, up, st, planet) {
    const g = new THREE.Group();
    const m = starMesh();
    m.rotation.x = -Math.PI / 2; // lying flat on the ground, face up
    g.add(m);
    g.position.copy(pos);
    g.quaternion.setFromUnitVectors(Y, up);
    this.group.add(g);
    return { ...st, pos, up, planet, g, m, cool: 0 };
  }

  // Levels that use tiny planets need these extra models.
  static models(data) {
    const out = [];
    for (const p of data.planets || []) for (const [name] of p.dress || []) out.push(name);
    return out;
  }

  active(h) { return h.planet != null || !!h.launch; }

  // Returns true when it moved the hero this step (on a planet, or flying between them).
  step(dt, h, input) {
    this.t += dt;
    for (const s of this.stars) { s.g.rotateY(dt * 2.5); s.cool -= dt; }
    if (h.launch) return this.flying(dt, h);
    if (h.planet == null) {
      // Out in the ordinary world: step on a launch star to fly off to a planet.
      for (const s of this.stars) {
        if (s.planet || s.cool > 0 || !h.onGround) continue;
        if (Math.hypot(h.x - s.pos.x, h.z - s.pos.z) < 1.2 && Math.abs(h.y + 0.35 - s.pos.y) < 0.8) { this.launch(h, s); return true; }
      }
      return false;
    }
    const P = this.list[h.planet];
    const pos = new V(h.x, h.y, h.z);
    const up = pos.clone().sub(P.c).normalize();
    flatten(h.pHead, up);
    flatten(h.pFace, up);
    // Push the stick and he runs that way across the planet, as seen from the camera behind him.
    const right = new V().crossVectors(h.pHead, up);
    const sx = input.stick.x, sy = input.stick.y;
    const want = h.pHead.clone().multiplyScalar(sy).addScaledVector(right, sx);
    if (want.length() > 1) want.normalize();
    want.multiplyScalar(SPEED * (this.game.powers.speedMul?.() || 1));
    h.pv.addScaledVector(up, -h.pv.dot(up));
    h.pv.lerp(want, 1 - Math.exp(-(h.onGround ? 10 : 3) * dt));
    if (want.lengthSq() > 0.5) { h.pFace.lerp(want.clone().normalize(), 1 - Math.exp(-14 * dt)); flatten(h.pFace, up); }
    // The camera slowly swings round behind the way he's running.
    if (sy > 0.3 && want.lengthSq() > 0.5) { h.pHead.lerp(want.clone().normalize(), 1 - Math.exp(-1.2 * dt)); flatten(h.pHead, up); }
    if ((input.consume('jump') || h.jumpBuffer > 0) && h.onGround) {
      h.pvr = JUMP; h.onGround = false; h.jumpBuffer = 0;
      this.game.audio.play('jump');
    }
    h.pvr -= GRAV * dt;
    pos.addScaledVector(h.pv, dt).addScaledVector(up, h.pvr * dt);
    // Back onto the ground, and turn his headings with the new "up" so they stay flat to it.
    const n = pos.clone().sub(P.c);
    const d = n.length();
    n.divideScalar(d || 1);
    if (d <= P.r) {
      pos.copy(P.c).addScaledVector(n, P.r);
      if (h.pvr < -8) { this.game.audio.play('land', { volume: 0.5 }); this.game.particles.burst(pos.x, pos.y, pos.z, 6, ['#ffffff'], 2.5); }
      if (h.pvr < 0) h.pvr = 0;
      h.onGround = true;
    } else h.onGround = false;
    const q = new THREE.Quaternion().setFromUnitVectors(up, n);
    h.pHead.applyQuaternion(q); h.pFace.applyQuaternion(q); h.pv.applyQuaternion(q);
    h.x = pos.x; h.y = pos.y; h.z = pos.z;
    h.vx = h.pv.x; h.vz = h.pv.z; h.vy = h.pvr;
    h.speed = h.pv.length();
    h.planetUp = n;
    h.yaw = Math.atan2(-h.pFace.z, h.pFace.x);
    // Launch stars.
    for (const s of this.stars) {
      if (s.planet === P && s.cool <= 0 && h.onGround && pos.distanceTo(s.pos) < 1.3) { this.launch(h, s); break; }
    }
    return true;
  }

  launch(h, s) {
    const from = new V(h.x, h.y, h.z);
    const fromUp = h.planetUp ? h.planetUp.clone() : Y.clone();
    let to, toUp = Y.clone(), toPlanet = null;
    if (typeof s.to === 'number') {
      const T = this.list[s.to];
      toPlanet = s.to;
      if (s.land) toUp.set(...s.land).normalize();
      to = T.c.clone().addScaledVector(toUp, T.r);
    } else to = new V(...s.to);
    const dist = from.distanceTo(to);
    h.launch = { from, to, toPlanet, fromUp, toUp, t: 0, dur: Math.max(1.3, dist / 15), lift: Math.max(7, dist * 0.35) };
    if (!h.pHead) { h.pHead = new V(1, 0, 0); h.pFace = new V(1, 0, 0); h.pv = new V(); }
    h.planet = null; h.onGround = false; h.pvr = 0;
    s.cool = 1.5;
    this.game.audio.play('magic', { pitch: 3 });
    this.game.audio.play('bounce');
    this.game.particles.burst(from.x, from.y + 0.5, from.z, 24, ['#ffe14d', '#ffffff', '#ffb400'], 6);
  }

  flying(dt, h) {
    const L = h.launch;
    L.t += dt / L.dur;
    const k = Math.min(1, L.t);
    const e = k * k * (3 - 2 * k);
    // Out of this planet, up over, and down onto the next.
    const p1 = L.from.clone().addScaledVector(L.fromUp, L.lift), p2 = L.to.clone().addScaledVector(L.toUp, L.lift);
    const a = 1 - e;
    const p = L.from.clone().multiplyScalar(a * a * a).addScaledVector(p1, 3 * a * a * e).addScaledVector(p2, 3 * a * e * e).addScaledVector(L.to, e * e * e);
    const vel = p.clone().sub(new V(h.x, h.y, h.z));
    h.x = p.x; h.y = p.y; h.z = p.z;
    h.vy = vel.dot(Y) / Math.max(dt, 1e-3);
    h.planetUp = new V().lerpVectors(L.fromUp, L.toUp, e).normalize();
    if (vel.lengthSq() > 1e-6) { h.pFace.copy(vel); flatten(h.pFace, h.planetUp); }
    flatten(h.pHead, h.planetUp);
    h.onGround = false;
    h.spin = e * Math.PI * 4;
    if (Math.random() < 0.7) this.game.particles.spawn(p.x, p.y + 0.6, p.z, ['#ffe14d', '#ffffff', '#ff8fc8'][Math.floor(Math.random() * 3)], 0.4, 0.6);
    if (k >= 1) {
      h.launch = null; h.spin = 0;
      if (L.toPlanet != null) {
        h.planet = L.toPlanet; h.pv.set(0, 0, 0); h.pvr = 0; h.onGround = true;
      } else {
        // Back to the ordinary world.
        h.planetUp = null; h.vx = h.vz = h.vy = 0; h.onGround = false;
        h.yaw = Math.atan2(-h.pFace.z, h.pFace.x);
      }
      this.game.audio.play('land');
    }
    return true;
  }
}
