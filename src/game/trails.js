// The trails from the star shop: a rainbow ribbon that streams out behind him, or little pictures
// (bubbles, hearts, notes, snowflakes, sparks) left in the air as he runs.
import { THREE } from '../engine/gfx.js';

const COLORS = ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'];
const POINTS = 26, ROWS = COLORS.length;

const pictures = new Map();
function picture(kind, draw) {
  if (!pictures.has(kind)) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); x.translate(32, 32); x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#2a2f36'; x.lineWidth = 5;
    draw(x);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    pictures.set(kind, t);
  }
  return pictures.get(kind);
}
const heart = (color) => (x) => { x.beginPath(); x.moveTo(0, 22); x.bezierCurveTo(-36, -4, -20, -30, 0, -12); x.bezierCurveTo(20, -30, 36, -4, 0, 22); x.fillStyle = color; x.fill(); x.stroke(); };
const note = (color) => (x) => { x.beginPath(); x.moveTo(6, 14); x.lineTo(6, -22); x.quadraticCurveTo(12, -10, 22, -8); x.stroke(); x.beginPath(); x.ellipse(-3, 16, 11, 8, -0.4, 0, 7); x.fillStyle = color; x.fill(); x.stroke(); };
const bubble = (x) => { x.beginPath(); x.arc(0, 0, 22, 0, 7); x.fillStyle = 'rgba(190,240,255,.45)'; x.fill(); x.strokeStyle = '#7fd6ff'; x.stroke(); x.beginPath(); x.arc(-8, -8, 5, 0, 7); x.fillStyle = '#ffffff'; x.fill(); };
const flake = (x) => { for (const [w, c] of [[11, '#4a78c8'], [6, '#ffffff']]) { x.lineWidth = w; x.strokeStyle = c; for (let i = 0; i < 6; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -23); x.moveTo(-7, -20); x.lineTo(0, -12); x.lineTo(7, -20); x.stroke(); } } };
const spark = (color) => (x) => { const g = x.createRadialGradient(0, 0, 2, 0, 0, 28); g.addColorStop(0, '#fff8c2'); g.addColorStop(0.45, color); g.addColorStop(1, 'rgba(255,90,30,0)'); x.fillStyle = g; x.fillRect(-32, -32, 64, 64); };

// size, how long each picture lasts, how fast it rises, how far apart they are, and which pictures
const KINDS = {
  bubbles: { size: 0.42, life: 1.4, rise: 0.9, gap: 0.55, art: () => [picture('bubble', bubble)] },
  hearts: { size: 0.42, life: 1.0, rise: 0.8, gap: 0.6, art: () => ['#ff6fae', '#ff5e5e', '#ffb3d1'].map((c) => picture(`heart${c}`, heart(c))) },
  notes: { size: 0.5, life: 1.1, rise: 1.1, gap: 0.7, art: () => ['#4aa8ff', '#ffa53a', '#b76ef0', '#62d66b'].map((c) => picture(`note${c}`, note(c))) },
  snow: { size: 0.4, life: 1.5, rise: -0.35, gap: 0.5, art: () => [picture('flake', flake)] },
  fire: { size: 0.75, life: 0.5, rise: 1.2, gap: 0.2, shrink: true, art: () => ['#ffa53a', '#ff5e2e', '#ffd23f'].map((c) => picture(`spark${c}`, spark(c))) },
};

export class Trail {
  constructor(scene) {
    this.scene = scene;
    this.id = null;
    this.bits = [];
    this.history = [];
    this.fade = 0;
  }

  set(id) {
    if (id === this.id) return;
    this.id = id;
    this.clear();
    if (id === 'rainbow' && !this.ribbon) this.makeRibbon();
    if (KINDS[id]) this.art = KINDS[id].art();
  }

  // (after a jump to somewhere else: no streak across the whole world)
  clear() {
    this.history.length = 0;
    this.last = null;
    if (this.ribbon) this.ribbon.visible = false;
    for (const b of this.bits) { b.life = 0; b.s.visible = false; }
  }

  makeRibbon() {
    const n = POINTS * ROWS * 2, geo = new THREE.BufferGeometry(), color = new Float32Array(n * 4), index = [], c = new THREE.Color();
    for (let i = 0; i < POINTS; i++) for (let r = 0; r < ROWS; r++) for (let e = 0; e < 2; e++) {
      const k = (i * ROWS + r) * 2 + e;
      c.set(COLORS[r]); color.set([c.r, c.g, c.b, 0.92 * (1 - i / (POINTS - 1)) ** 0.8], k * 4);
    }
    for (let i = 0; i < POINTS - 1; i++) for (let r = 0; r < ROWS; r++) { const a = (i * ROWS + r) * 2, b = a + ROWS * 2; index.push(a, a + 1, b, a + 1, b + 1, b); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(color, 4));
    geo.setIndex(index);
    this.ribbon = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.ribbon.frustumCulled = false;
    this.ribbon.visible = false;
    this.scene.add(this.ribbon);
  }

  update(dt, hero, camera, hidden) {
    for (const b of this.bits) {
      if (b.life <= 0) continue;
      b.life -= dt;
      const k = Math.max(0, b.life / b.max);
      b.s.position.y += b.rise * dt; b.s.position.x += Math.sin(b.life * 5 + b.seed) * 0.25 * dt;
      b.s.scale.setScalar(b.size * (b.shrink ? k : Math.min(1, (1 - k) * 8)));
      b.s.material.opacity = Math.min(1, k * 2.5);
      if (b.life <= 0) b.s.visible = false;
    }
    if (!this.id) return;
    const x = hero.x, y = hero.y, z = hero.z;
    if (this.last && Math.hypot(x - this.last.x, y - this.last.y, z - this.last.z) > 4) this.clear();
    this.last = { x, y, z };
    if (this.id === 'rainbow') this.flow(dt, x, y, z, camera, hidden); else if (!hidden) this.drop(x, y, z, KINDS[this.id]);
  }

  drop(x, y, z, K) {
    const p = this.dropped;
    if (p && Math.hypot(x - p.x, y - p.y, z - p.z) < K.gap) return;
    this.dropped = { x, y, z };
    if (!p) return;
    let b = this.bits.find((q) => q.life <= 0);
    if (!b) {
      if (this.bits.length > 40) return;
      b = { s: new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })) };
      this.scene.add(b.s); this.bits.push(b);
    }
    b.s.material.map = this.art[Math.floor(Math.random() * this.art.length)];
    b.s.material.needsUpdate = true;
    Object.assign(b, { life: K.life, max: K.life, rise: K.rise, size: K.size * (0.8 + Math.random() * 0.4), shrink: K.shrink, seed: Math.random() * 6 });
    b.s.position.set(p.x + (Math.random() - 0.5) * 0.4, p.y + 0.3 + Math.random() * 0.9, p.z + (Math.random() - 0.5) * 0.4);
    b.s.scale.setScalar(0.01);
    b.s.visible = true;
  }

  // The ribbon follows where he's just been, always turned to face the camera.
  flow(dt, x, y, z, camera, hidden) {
    const H = this.history, head = H[0];
    if (!head || Math.hypot(x - head[0], y - head[1], z - head[2]) > 0.1) { H.unshift([x, y, z]); if (H.length > POINTS) H.length = POINTS; this.still = 0; }
    else if ((this.still = (this.still || 0) + dt) > 0.05 && H.length > 1) { H.pop(); this.still = 0; } // (it reels in when he stops)
    this.ribbon.visible = !hidden && H.length > 3;
    if (!this.ribbon.visible) return;
    const pos = this.ribbon.geometry.attributes.position, cam = camera.position, w = 0.13;
    for (let i = 0; i < POINTS; i++) {
      const a = H[Math.min(i, H.length - 1)], b = H[Math.min(i + 1, H.length - 1)], c = H[Math.max(0, Math.min(i, H.length - 1) - 1)];
      let tx = c[0] - b[0], ty = c[1] - b[1], tz = c[2] - b[2];
      const vx = cam.x - a[0], vy = cam.y - a[1] - 0.8, vz = cam.z - a[2];
      let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx, m = Math.hypot(sx, sy, sz);
      if (m < 1e-4) { sx = 0; sy = 1; sz = 0; m = 1; }
      const flip = sy < 0 ? -1 : 1, wave = Math.sin(performance.now() / 130 - i * 0.55) * 0.05 * Math.min(1, i / 6);
      sx *= flip / m; sy *= flip / m; sz *= flip / m;
      for (let r = 0; r < ROWS; r++) for (let e = 0; e < 2; e++) {
        const o = (ROWS / 2 - r - e) * w + wave;
        pos.setXYZ((i * ROWS + r) * 2 + e, a[0] + sx * o, a[1] + 0.8 + sy * o, a[2] + sz * o);
      }
    }
    pos.needsUpdate = true;
  }
}
