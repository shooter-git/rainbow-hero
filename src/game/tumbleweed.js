// A cartoon tumbleweed: a light, airy ball of fine curly dry stems you can see through, wispy round
// the edges (no heavy ink outline, which would make it look like a solid ball of twigs). About
// 0.95 m across, sitting on the ground at the origin. Built once and shared.
import { THREE } from '../engine/gfx.js';
import { vertexColorToon } from '../engine/models.js';

let cached = null;

function build() {
  const R = 0.46, C = new THREE.Vector3(0, R, 0);
  const rand = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const tones = ['#e9d39c', '#dcbf82', '#cfa868', '#b88a4c', '#f2e2b4'].map((c) => new THREE.Color(c));
  const pos = [], col = [], idx = [];
  const add = (geo, color) => {
    const o = pos.length / 3, p = geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); col.push(color.r, color.g, color.b); }
    for (const i of geo.index.array) idx.push(i + o);
    geo.dispose();
  };
  const sph = (theta, phi, r) => new THREE.Vector3(Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi)).multiplyScalar(r).add(C);
  // Curly strands looping round and round the ball, at different depths (so it's see-through).
  const n = 90;
  for (let i = 0; i < n; i++) {
    let theta = Math.acos(1 - 2 * (i + 0.5) / n), phi = i * 2.39996;
    const r0 = R * (0.55 + rand() * 0.45), dth = (rand() - 0.5) * 0.9, dph = (1.2 + rand() * 1.6) * (rand() < 0.5 ? -1 : 1);
    const curl = 0.12 + rand() * 0.18, cf = 3 + rand() * 4;
    const pts = [];
    for (let k = 0; k <= 9; k++) {
      const t = k / 9;
      pts.push(sph(Math.min(Math.PI - 0.05, Math.max(0.05, theta + dth * t + Math.sin(t * cf) * curl)), phi + dph * t, r0 * (1 + Math.cos(t * cf * 1.3) * 0.08)));
    }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.006 + rand() * 0.006, 4, false), tones[i % tones.length]);
  }
  // A few darker main stems through the middle holding it together.
  for (let i = 0; i < 6; i++) {
    const a = sph(rand() * Math.PI, rand() * Math.PI * 2, R * 0.85), b = sph(rand() * Math.PI, rand() * Math.PI * 2, R * 0.85);
    const mid = a.clone().add(b).multiplyScalar(0.5).lerp(C, 0.4).add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.15));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b]), 12, 0.013, 4, false), tones[3]);
  }
  // Wispy fine bits sticking out all round the edge.
  for (let i = 0; i < 48; i++) {
    const theta = Math.acos(1 - 2 * (i + 0.5) / 48), phi = i * 2.39996 + 1.3;
    const a = sph(theta, phi, R * 0.9), b = sph(theta + (rand() - 0.5) * 0.4, phi + (rand() - 0.5) * 0.4, R * (1.12 + rand() * 0.18));
    const m = a.clone().lerp(b, 0.5).add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.05));
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, b]), 6, 0.005, 3, false), tones[(i + 2) % tones.length]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // (the attributes the scenery's toon material expects)
  const nv = pos.length / 3;
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(nv * 2), 2));
  geo.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(nv), 1));
  return geo;
}

// The shape on its own (for scenery, drawn many times over).
export function tumbleweedGeometry() { return (cached ||= { geo: build() }).geo; }

export function makeTumbleweed() {
  const m = new THREE.Mesh(tumbleweedGeometry(), vertexColorToon());
  m.castShadow = true;
  const g = new THREE.Group();
  g.add(m);
  return g;
}
