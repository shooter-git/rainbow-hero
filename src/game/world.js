// World features from the classic game: areas that change how you move (updrafts, antigravity,
// speed boosts, sticky and slippery ground, floaty pollen), hazards (lava, spikes, ink) and traps
// (ticking light gates, swinging bells).
//
// Level data:
//   fields:  [{ b: [x0,y0,z0,x1,y1,z1], kind: 'updraft'|'antigrav'|'boost'|'sticky'|'slick'|'pollen', dir?: yaw }]
//            also 'water' (swim; tide: { amp, period }; surfaceOpacity), 'current' (dir, strength), 'quicksand',
//            'slide' (downhill belly slide, dir), 'vortex' (pulls toward the middle),
//            'wind' (dir, strength, gust: seconds between gusts, color),
//            'flipgate' (a rainbow curtain: go through it and gravity turns upside down, or back)
//   hazards: [{ b: [...], kind: 'lava'|'spikes'|'ink' }]
//   traps:   [{ kind: 'lightgate', b: [...], period: 3, on: 0.5, offset: 0 }]
//            [{ kind: 'bell', x, y, z, len: 3, swing: 1.1, speed: 1.6, axis: 'x'|'z', phase: 0 }]
//            [{ kind: 'lightning', x, y, z, r: 1.5, period: 4, offset: 0 }]  a storm cloud that flashes a
//            warning ring on the ground under it, then strikes
//            [{ kind: 'eruption', x, y, z, r: 1.3, h: 6, period: 4, offset: 0 }]  the ground bubbles, then a
//            column of lava shoots up
import { THREE, toon, sparkleTexture, markerTexture, withOutline } from '../engine/gfx.js';
import { makeMergedModel } from '../engine/models.js';
import { box, pointInBox, overlaps, bodyBox } from '../core/physics.js';
import { forwardOf } from '../core/math.js';

const FIELD_LOOK = {
  updraft: { color: '#bff3ff', particle: '#ffffff' },
  antigrav: { color: '#d7b8ff', particle: '#f0d8ff' },
  boost: { color: '#ffe14d', particle: '#ffb400' },
  sticky: { color: '#ff8fc8', particle: '#ffd1e8', floor: true },
  slick: { color: '#bfefff', particle: '#ffffff', floor: true },
  pollen: { color: '#fff3a0', particle: '#ffe14d' },
  water: { color: '#39a9ff', particle: '#ffffff' },
  current: { color: '#9fe7ff', particle: '#e8fbff' },
  quicksand: { color: '#e0b36a', particle: '#f2d59a', floor: true },
  slide: { color: '#dff6ff', particle: '#ffffff', floor: true },
  vortex: { color: '#fff1c9', particle: '#ffffff' },
  wind: { color: '#ffffff', particle: '#ffffff' },
  flipgate: { color: '#ff8fc8', particle: '#ffffff' },
};

export class WorldFeatures {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.fields = []; this.hazards = []; this.gates = []; this.bells = []; this.bolts = []; this.eruptions = [];
  }

  clear() {
    this.game.scene.remove(this.group);
    this.group = new THREE.Group();
    this.fields = []; this.hazards = []; this.gates = []; this.bells = []; this.bolts = []; this.eruptions = [];
  }

  build(level, data) {
    this.clear();
    this.level = level;
    this.game.scene.add(this.group);
    for (const f of data.fields || []) this.fields.push(this.makeField(f));
    for (const hz of data.hazards || []) this.hazards.push(this.makeHazard(hz));
    for (const t of data.traps || []) {
      if (t.kind === 'lightgate') this.gates.push(this.makeGate(t, level));
      else if (t.kind === 'bell') this.bells.push(this.makeBell(t));
      else if (t.kind === 'lightning') this.bolts.push(this.makeLightning(t));
      else if (t.kind === 'eruption') this.eruptions.push(this.makeEruption(t));
    }
  }

  // ---- Builders ----------------------------------------------------------------------------
  makeField(f) {
    const [x0, y0, z0, x1, y1, z1] = f.b;
    const look = FIELD_LOOK[f.kind] || FIELD_LOOK.updraft;
    const b = box(x0, y0, z0, x1, y1, z1);
    let mesh;
    if (f.kind === 'water') {
      // See-through water with a rippling surface on top (the surface moves with the tide).
      mesh = new THREE.Group();
      // (Tucked a little inside the walls, bed and surface, so no face lies exactly on another:
      // flush faces shimmer in stripes, and the top face swapping draw order with the surface
      // flashes. The surface always draws after the body.)
      const body = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 0.1, y1 - y0 - 0.1, z1 - z0 - 0.1), new THREE.MeshBasicMaterial({ color: f.color || look.color, transparent: true, opacity: f.opacity ?? 0.28, depthWrite: false, side: THREE.DoubleSide }));
      body.position.set(0, -(y1 - y0) / 2, 0);
      body.renderOrder = 1;
      const tex = markerTexture(f.color || '#4ab8ff', 23, { density: 1.3 }).clone();
      tex.needsUpdate = true; tex.repeat.set((x1 - x0) / 5, (z1 - z0) / 5);
      const surf = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshToonMaterial({ color: '#ffffff', map: tex, transparent: true, opacity: f.surfaceOpacity ?? 0.75, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
      surf.renderOrder = 2;
      surf.rotation.x = -Math.PI / 2;
      mesh.add(body, surf);
      mesh.position.set((x0 + x1) / 2, y1, (z0 + z1) / 2);
      mesh.userData = { tex, body, surf, baseTop: y1, h: y1 - y0 };
    } else if (f.kind === 'flipgate') {
      // A shimmering rainbow curtain.
      const c = document.createElement('canvas');
      c.width = 64; c.height = 4;
      const g = c.getContext('2d');
      ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 64 / 6, 0, 64 / 6 + 1, 4); });
      const tex = new THREE.CanvasTexture(c);
      mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
      mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    } else if (f.kind === 'vortex') {
      // A round swirl on the floor that turns, so you can see which way it pulls.
      const r = Math.min(x1 - x0, z1 - z0) / 2;
      const tex = markerTexture(f.color || look.color, 9).clone();
      tex.needsUpdate = true; tex.repeat.set(r / 3, r / 3);
      mesh = new THREE.Mesh(new THREE.CircleGeometry(r, 40), toon('#ffffff', { map: tex, transparent: true, opacity: 0.9 }));
      for (let i = 0; i < 3; i++) {
        const arm = new THREE.Mesh(new THREE.RingGeometry(r * (0.3 + i * 0.22), r * (0.36 + i * 0.22), 32, 1, i * 2.1, Math.PI * 1.1), new THREE.MeshBasicMaterial({ color: '#b8641e', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
        arm.position.z = 0.01;
        mesh.add(arm);
      }
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((x0 + x1) / 2, y0 + 0.04, (z0 + z1) / 2);
      mesh.userData.spin = true;
    } else if (look.floor) {
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), toon('#ffffff', { map: markerTexture(f.color || look.color, 9), transparent: true, opacity: 0.85 }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((x0 + x1) / 2, y0 + 0.03, (z0 + z1) / 2);
    } else {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshBasicMaterial({ color: f.color || look.color, transparent: true, opacity: 0.12, depthWrite: false }));
      mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    }
    this.group.add(mesh);
    if (f.kind === 'boost') {
      // Chevron arrows on the floor pointing the boost direction.
      const yaw = f.dir || 0;
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Shape();
        s.moveTo(-0.3, -0.5); s.lineTo(0.2, 0); s.lineTo(-0.3, 0.5); s.lineTo(-0.1, 0.5); s.lineTo(0.4, 0); s.lineTo(-0.1, -0.5); s.closePath();
        const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffb400' }));
        const fw = forwardOf(yaw);
        m.position.set((x0 + x1) / 2 + fw.x * (i - 1) * 0.9, y0 + 0.05, (z0 + z1) / 2 + fw.z * (i - 1) * 0.9);
        m.rotation.y = yaw;
        this.group.add(m);
      }
    }
    return { ...f, box: b, mesh, look, baseTop: y1 };
  }

  // How hard a gusty wind is blowing right now, 0..1 (a sandstorm blows in gusts with calm
  // moments between, so you can dash from rock to rock). Steady winds are always 1.
  gustK(f) {
    if (!f.gust) return 1;
    const s = Math.sin((this.game.level?.time || 0) / f.gust * Math.PI * 2 + (f.phase || 0));
    return s > 0 ? Math.sqrt(s) : 0;
  }

  // The tide's current offset for a water field with a tide (or 0).
  tideY(tide) {
    if (!tide) return 0;
    const t = this.game.level?.time || 0;
    return Math.sin((t / (tide.period || 12)) * Math.PI * 2 + (tide.phase || 0)) * (tide.amp || 1);
  }

  // Top of the water at (x, z), or -Infinity.
  waterTop(x, z) {
    let best = -Infinity;
    for (const f of this.fields) if (f.kind === 'water' && x >= f.box.min[0] && x <= f.box.max[0] && z >= f.box.min[2] && z <= f.box.max[2]) best = Math.max(best, f.box.max[1]);
    return best;
  }

  makeHazard(hz) {
    const [x0, y0, z0, x1, y1, z1] = hz.b;
    const g = new THREE.Group();
    if (hz.kind === 'spikes') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.15, z1 - z0), toon('#8e8aa6'));
      base.position.y = 0.07;
      g.add(base);
      const n = Math.max(1, Math.round((x1 - x0) / 0.5)), m = Math.max(1, Math.round((z1 - z0) / 0.5));
      const cone = new THREE.ConeGeometry(0.2, 0.55, 6);
      const inst = new THREE.InstancedMesh(cone, toon('#e6ecff'), n * m);
      let k = 0;
      const mat = new THREE.Matrix4();
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        mat.makeTranslation(-(x1 - x0) / 2 + (i + 0.5) * (x1 - x0) / n, 0.42, -(z1 - z0) / 2 + (j + 0.5) * (z1 - z0) / m);
        inst.setMatrixAt(k++, mat);
      }
      g.add(inst);
      g.position.set((x0 + x1) / 2, y0, (z0 + z1) / 2);
    } else {
      const color = hz.color || (hz.kind === 'ink' ? '#2a2f55' : '#ff6a1a');
      const tex = markerTexture(hz.color || (hz.kind === 'ink' ? '#3a3f75' : '#ff7a1f'), 17, { density: 1.6 }).clone();
      tex.needsUpdate = true;
      tex.repeat.set((x1 - x0) / 4, (z1 - z0) / 4);
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshToonMaterial({ color: '#ffffff', map: tex, emissive: color, emissiveIntensity: hz.kind === 'lava' ? 0.55 : 0.1 }));
      g.add(m);
      g.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      g.userData.tex = tex;
    }
    this.group.add(g);
    // Lava and ink are also solid floors you can stand in (and get bounced out of).
    return { ...hz, box: box(x0, y0, z0, x1, y1 + 0.35, z1), g };
  }

  makeGate(t, level) {
    const [x0, y0, z0, x1, y1, z1] = t.b;
    const solid = box(x0, y0, z0, x1, y1, z1, { style: 'lightgate' });
    level.solids.push(solid);
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshBasicMaterial({ color: '#ff5ec8', transparent: true, opacity: 0.55, depthWrite: false }));
    beam.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const posts = [];
    for (const px of [[x0, z0], [x1, z1]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, y1 - y0 + 0.4, 10), toon('#3a4556'));
      post.position.set(px[0], (y0 + y1) / 2, px[1]);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff5ec8' }));
      lamp.position.set(px[0], y1 + 0.3, px[1]);
      g.add(post, lamp);
      posts.push(lamp);
    }
    g.add(beam);
    this.group.add(g);
    return { ...t, solid, beam, lamps: posts, period: t.period || 3, onFor: t.on ?? 0.5, offset: t.offset || 0 };
  }

  // A storm cloud with a lightning bolt: the ground under it flashes a warning ring, then it strikes.
  makeLightning(t) {
    const g = new THREE.Group();
    g.position.set(t.x, t.y, t.z);
    const cloudY = t.cloud || 6.5, r = t.r || 1.5;
    const cloud = new THREE.Group();
    for (const [dx, dy, s] of [[0, 0, 1.4], [-1.3, -0.3, 1], [1.3, -0.2, 1.1], [0.5, 0.5, 0.9]]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), toon('#6f7f9f'));
      withOutline(puff, 0.05);
      puff.position.set(dx, dy, 0);
      cloud.add(puff);
    }
    cloud.position.y = cloudY;
    g.add(cloud);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.75, r, 28), new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
    g.add(ring);
    // The bolt: a zigzag, drawn twice crossways so it shows from every camera.
    const s = new THREE.Shape();
    const pts = [[0, cloudY], [0.5, cloudY * 0.72], [-0.2, cloudY * 0.66], [0.4, cloudY * 0.38], [-0.3, cloudY * 0.32], [0.1, 0]];
    s.moveTo(pts[0][0] - 0.22, pts[0][1]);
    for (const [x, y] of pts.slice(1)) s.lineTo(x - 0.22, y);
    for (const [x, y] of pts.slice().reverse()) s.lineTo(x + 0.22, y);
    const boltMat = new THREE.MeshBasicMaterial({ color: '#fff7a0', side: THREE.DoubleSide });
    const bolt = new THREE.Group();
    for (const yaw of [0, Math.PI / 2]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(s), boltMat); m.rotation.y = yaw; bolt.add(m); }
    g.add(bolt);
    this.group.add(g);
    return { ...t, r, g, cloud, ring, bolt, period: t.period || 4, offset: t.offset || 0, struck: false };
  }

  // A lava eruption: the ground bubbles (a glowing ring), then a column of lava shoots up.
  makeEruption(t) {
    const g = new THREE.Group();
    g.position.set(t.x, t.y, t.z);
    const r = t.r || 1.3, h = t.h || 6;
    const vent = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: '#ff6a1a' }));
    vent.rotation.x = -Math.PI / 2; vent.position.y = 0.04;
    g.add(vent);
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r * 1.35, 24), new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
    g.add(ring);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, h, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ff8a1c', transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
    col.position.y = h / 2;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.55, h, 10), new THREE.MeshBasicMaterial({ color: '#ffe14d' }));
    core.position.y = h / 2;
    const plume = new THREE.Group(); plume.add(col, core);
    g.add(plume);
    this.group.add(g);
    return { ...t, r, h, g, vent, ring, plume, period: t.period || 4, offset: t.offset || 0, blew: false };
  }

  makeBell(t) {
    const pivot = new THREE.Group();
    pivot.position.set(t.x, t.y, t.z);
    const len = t.len || 3;
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 6), toon('#8a5a3a'));
    rope.position.y = -len / 2;
    pivot.add(rope);
    const model = makeMergedModel('bell');
    let bell;
    if (model) { bell = model; bell.position.y = -len; } // the model's origin is its hook
    else {
      bell = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.8, 1.1, 16), toon('#ffc94d'));
      bell.position.y = -len - 0.3;
    }
    pivot.add(bell);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.25, 0.8), toon('#3a4556'));
    pivot.add(hook);
    this.group.add(pivot);
    return { ...t, len, pivot, swing: t.swing || 1.1, speed: t.speed || 1.6, phase: t.phase || 0, tip: new THREE.Vector3() };
  }

  // ---- Effects on the hero ------------------------------------------------------------------
  // Called before the hero moves; returns tweaks the game applies this step.
  effects(h) {
    const cx = h.x, cy = h.y + h.h * 0.5, cz = h.z;
    const fx = { gravity: 1, speed: 1, accel: 1, jump: 1, lift: 0, liftCap: 0, push: null, pushStrength: 4 };
    for (const f of this.fields) {
      // Wading: feet in the water but not deep enough to swim (a flooded square, the shallows).
      if (f.kind === 'water' && !pointInBox(cx, cy, cz, f.box) && pointInBox(cx, h.y + 0.15, cz, f.box)) { fx.speed *= 0.6; fx.jump *= 0.9; fx.wade = true; continue; }
      if (!pointInBox(cx, cy, cz, f.box) && !(f.look.floor && pointInBox(cx, h.y + 0.1, cz, { min: f.box.min, max: [f.box.max[0], f.box.min[1] + 0.6, f.box.max[2]] }))) continue;
      switch (f.kind) {
        case 'updraft': fx.lift = Math.max(fx.lift, f.strength || 20); fx.liftCap = Math.max(fx.liftCap, f.cap || 9); break;
        case 'antigrav': fx.gravity *= 0.22; break;
        case 'flipgate': fx.flipgate = true; break;
        case 'pollen': fx.gravity *= 0.45; fx.liftCap = Math.max(fx.liftCap, 0.01); break;
        case 'boost': fx.speed *= 1.6; fx.push = forwardOf(f.dir || 0); break;
        case 'sticky': fx.speed *= 0.5; fx.jump *= 0.8; break;
        case 'slick': fx.accel *= 0.12; break;
        case 'water': fx.swim = true; fx.surface = f.box.max[1]; fx.deep = !!f.deep; break;
        case 'current': fx.push = forwardOf(f.dir || 0); fx.pushStrength = f.strength || 6; fx.current = true; break;
        case 'wind': {
          const k = this.gustK(f);
          if (k > 0.05) { fx.push = forwardOf(f.dir || 0); fx.pushStrength = (f.strength || 5) * k; fx.wind = true; }
          break;
        }
        case 'quicksand': fx.speed *= 0.4; fx.jump *= 0.62; fx.sink = true; break;
        case 'slide': fx.slide = forwardOf(f.dir || 0); fx.slideSpeed = f.strength || 12; fx.accel *= 0.35; break;
        case 'vortex': {
          const mx = (f.box.min[0] + f.box.max[0]) / 2, mz = (f.box.min[2] + f.box.max[2]) / 2;
          const dx = mx - h.x, dz = mz - h.z, d = Math.hypot(dx, dz) || 1;
          // Pulled in and round, like stirring batter.
          fx.push = { x: dx / d * 0.7 - dz / d * 0.7, z: dz / d * 0.7 + dx / d * 0.7 }; fx.pushStrength = f.strength || 5; fx.vortex = true;
          break;
        }
        default: break;
      }
    }
    return fx;
  }

  // Streaks of sand (or snow) blowing along with the wind, thick while a gust is blowing.
  windMotes(f, h) {
    const k = this.gustK(f), b = f.box, g = this.game;
    if (f.gust) f.mesh.material.opacity = 0.03 + 0.22 * k;
    const n = k > 0.3 ? 3 : Math.random() < 0.35 ? 1 : 0;
    const fw = forwardOf(f.dir || 0), sp = (f.strength || 5) * (0.6 + k * 1.4);
    for (let i = 0; i < n; i++) {
      const x = b.min[0] + Math.random() * (b.max[0] - b.min[0]), z = b.min[2] + Math.random() * (b.max[2] - b.min[2]);
      if (Math.abs(x - h.x) > 30) continue;
      const y = b.min[1] + Math.random() * Math.min(4, b.max[1] - b.min[1]);
      g.particles.spawn(x, y, z, f.color || f.look.particle, 0.3, 1.1, fw.x * sp, 0.2, fw.z * sp);
    }
  }

  update(dt, h) {
    const g = this.game, t = g.level.time;
    // Water: tides rise and fall; the surface ripples.
    for (const f of this.fields) {
      if (f.kind !== 'water') continue;
      const top = f.baseTop + this.tideY(f.tide);
      f.box.max[1] = top;
      const u = f.mesh.userData;
      f.mesh.position.y = top;
      u.tex.offset.set(t * 0.02, t * 0.013);
      if (f.tide) { const hh = top - f.box.min[1]; u.body.scale.y = hh / u.h; u.body.position.y = -hh / 2; }
      if (Math.random() < 0.25) {
        const x = f.box.min[0] + Math.random() * (f.box.max[0] - f.box.min[0]), z = f.box.min[2] + Math.random() * (f.box.max[2] - f.box.min[2]);
        if (Math.abs(x - h.x) < 25) g.particles.spawn(x, f.box.min[1] + Math.random() * (top - f.box.min[1]), z, '#ffffff', 0.25, 1.2, 0, 1.2, 0);
      }
    }
    for (const f of this.fields) if (f.mesh?.userData.spin) f.mesh.rotation.z += dt * 0.9;
    // Floating motes in the air fields.
    for (const f of this.fields) {
      if (f.kind === 'wind') { this.windMotes(f, h); continue; }
      if (f.look.floor || f.kind === 'water' || Math.random() > 0.35) continue;
      const b = f.box;
      const x = b.min[0] + Math.random() * (b.max[0] - b.min[0]), z = b.min[2] + Math.random() * (b.max[2] - b.min[2]);
      const y = b.min[1] + Math.random() * (b.max[1] - b.min[1]);
      if (Math.abs(x - h.x) > 30) continue;
      g.particles.spawn(x, y, z, f.look.particle, 0.35, 0.9, 0, f.kind === 'updraft' ? 6 : f.kind === 'antigrav' ? 1 : f.kind === 'flipgate' ? (Math.random() < 0.5 ? 4 : -4) : 0.4, 0);
    }
    // Hazards hurt and bounce the hero out.
    const hb = bodyBox(h);
    for (const hz of this.hazards) {
      if (hz.g.userData.tex) hz.g.userData.tex.offset.set(t * 0.05, t * 0.03);
      if (!overlaps(hb, hz.box)) continue;
      if (h.hurt <= 0) g.hurt(1, null);
      h.vy = (h.gravDir || 1) > 0 ? Math.max(h.vy, 12) : Math.min(h.vy, -12); // bounced away from it
      h.onGround = false;
      if (hz.kind === 'lava' && Math.random() < 0.5) g.particles.burst(h.x, h.y, h.z, 4, ['#ffa53a', '#ff5e5e'], 3);
    }
    // Light gates tick on and off.
    for (const gt of this.gates) {
      const phase = ((t + gt.offset) % gt.period) / gt.period;
      const on = phase < gt.onFor;
      const warn = !on && phase > 0.85;
      gt.solid.disabled = !on;
      gt.beam.visible = on || (warn && Math.floor(t * 10) % 2 === 0);
      gt.beam.material.opacity = on ? 0.55 : 0.2;
      for (const l of gt.lamps) l.material.color.set(on ? '#ff5ec8' : warn ? '#ffe14d' : '#62d66b');
      // Standing inside a gate as it switches on nudges you out (and stings a little).
      if (on && overlaps(hb, gt.solid)) { if (h.hurt <= 0) g.hurt(1, { x: -Math.sign(h.vx || 1), z: 0 }); }
    }
    // Lightning: a warning ring, then the strike.
    for (const L of this.bolts) {
      const phase = ((t + L.offset) % L.period) / L.period;
      const warn = phase > 0.6 && phase < 0.85, strike = phase >= 0.85 && phase < 0.93;
      L.ring.visible = warn && Math.floor(t * 8) % 2 === 0;
      L.bolt.visible = strike;
      for (const p of L.cloud.children) p.material.color.set(warn || strike ? '#4a5575' : '#6f7f9f');
      if (strike && !L.struck) {
        L.struck = true;
        const near = Math.hypot(h.x - L.x, h.z - L.z);
        if (near < 30) { g.audio.play('boom', { volume: Math.max(0.2, 1 - near / 30) }); g.rig.shake(0.18 * Math.max(0, 1 - near / 20)); }
        g.particles.burst(L.x, L.y + 0.3, L.z, 14, ['#fff7a0', '#ffffff'], 5);
      }
      if (!strike) L.struck = false;
      if (strike && h.hurt <= 0 && Math.hypot(h.x - L.x, h.z - L.z) < L.r + 0.3 && h.y < L.y + 3) g.hurt(1, { x: Math.sign(h.x - L.x) || 1, z: 0 });
    }
    // Lava eruptions: bubbling, then the column of lava.
    for (const E of this.eruptions) {
      const phase = ((t + E.offset) % E.period) / E.period;
      const warn = phase > 0.55 && phase < 0.75, blow = phase >= 0.75 && phase < 0.95;
      E.ring.visible = warn && Math.floor(t * 8) % 2 === 0;
      const k = blow ? Math.min(1, (phase - 0.75) / 0.05) * Math.min(1, (0.95 - phase) / 0.05) : 0;
      E.plume.visible = k > 0.02;
      E.plume.scale.set(1, Math.max(0.01, k), 1);
      if (warn && Math.random() < 0.3) g.particles.spawn(E.x + (Math.random() - 0.5) * E.r * 2, E.y + 0.2, E.z + (Math.random() - 0.5) * E.r * 2, '#ffb400', 0.3, 0.5, 0, 2, 0);
      if (blow && !E.blew) {
        E.blew = true;
        const near = Math.hypot(h.x - E.x, h.z - E.z);
        if (near < 30) g.audio.play('flame', { volume: Math.max(0.2, 1 - near / 30) });
        g.particles.burst(E.x, E.y + E.h * 0.8, E.z, 18, ['#ffb400', '#ff6a1a', '#ffe14d'], 7);
      }
      if (!blow) E.blew = false;
      if (k > 0.5 && h.hurt <= 0 && Math.hypot(h.x - E.x, h.z - E.z) < E.r + 0.3 && h.y < E.y + E.h * k) {
        g.hurt(1, { x: Math.sign(h.x - E.x) || 1, z: 0 });
        h.vy = Math.max(h.vy, 10); h.onGround = false;
      }
    }
    // Swinging bells.
    for (const b of this.bells) {
      const a = Math.sin(t * b.speed + b.phase) * b.swing;
      if (b.axis === 'z') b.pivot.rotation.x = a; else b.pivot.rotation.z = a;
      b.tip.set(0, -b.len - 0.8, 0).applyEuler(b.pivot.rotation).add(b.pivot.position); // middle of the bell
      if (h.hurt <= 0 && Math.abs(b.tip.x - h.x) < 0.9 && Math.abs(b.tip.z - h.z) < 0.9 && b.tip.y > h.y - 0.4 && b.tip.y < h.y + h.h + 0.4) {
        g.hurt(1, { x: Math.sign(h.x - b.tip.x) || 1, z: Math.sign(h.z - b.tip.z) * 0.3 });
        g.audio.play('bosshit');
      }
    }
  }
}
