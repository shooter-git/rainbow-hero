// Renderer, shared materials, and procedural "marker on paper" textures.
import * as THREE from '../../vendor/three.min.js';
import { fileUrl } from '../files.js';
import { inSpaces, hostTier } from '../host.js';

export { THREE };

export const INK = 0x2a2f36;

export function createRenderer(canvas) {
  const lowPower = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4;
  // Antialiasing is cheap on phone GPUs and keeps the ink outlines smooth.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // The sun's shadows, except inside All the Spaces on a low-powered device, where the shaders that
  // draw them take too long to make (the round blob shadows under everyone stay).
  renderer.shadowMap.enabled = !(inSpaces && hostTier() === 'low');
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.lowPower = lowPower;
  return renderer;
}

// Three-band toon ramp: the cel-shaded look that matches flat marker coloring.
let toonRamp = null;
export function toonGradient() {
  if (toonRamp) return toonRamp;
  const data = new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255]);
  toonRamp = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter;
  toonRamp.needsUpdate = true;
  return toonRamp;
}

const matCache = new Map();
export function toon(color, opts = {}) {
  const key = opts.map || opts.emissive || opts.transparent || opts.side ? null : `toon:${color}`;
  if (key && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...opts });
  if (key) matCache.set(key, m);
  return m;
}

// Ink outline shell: back faces pushed out along the normals, drawn in dark ink.
const outlineMats = new Map();
export function outlineMaterial(thickness = 0.035, color = INK) {
  const key = `${thickness}:${color}`;
  if (outlineMats.has(key)) return outlineMats.get(key);
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { thickness: { value: thickness }, color: { value: new THREE.Color(color) } }]),
    vertexShader: `
      uniform float thickness;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position + normalize(normal) * thickness;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 color;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: THREE.BackSide,
    fog: true,
  });
  outlineMats.set(key, m);
  return m;
}

export function withOutline(mesh, thickness = 0.035) {
  const shell = new THREE.Mesh(mesh.geometry, outlineMaterial(thickness));
  shell.name = 'outline';
  shell.castShadow = false;
  shell.receiveShadow = false;
  mesh.add(shell);
  return mesh;
}

// ---- Procedural textures -------------------------------------------------------------

function canvasTexture(w, h, draw, { repeat = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return `#${c.getHexString()}`;
}

// Marker scribble fill: overlapping slanted strokes like a kid coloring in a shape.
const texCache = new Map();
export function markerTexture(color, seed = 1, { density = 1, lines = true } = {}) {
  const key = `marker:${color}:${seed}:${density}:${lines}`;
  if (texCache.has(key)) return texCache.get(key);
  const t = canvasTexture(256, 256, (g, w, h) => {
    const r = rng(seed * 97 + 13);
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    const n = Math.floor(70 * density);
    for (let i = 0; i < n; i++) {
      const x = r() * w * 1.3 - w * 0.15, y = r() * h;
      const len = 40 + r() * 90, a = -0.9 + r() * 0.3;
      g.strokeStyle = r() > 0.5 ? shade(color, -0.05 - r() * 0.05) : shade(color, 0.04 + r() * 0.05);
      g.globalAlpha = 0.35 + r() * 0.35;
      g.lineWidth = 7 + r() * 9;
      for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) {
        g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * len, y + dy + Math.sin(a) * len); g.stroke();
      }
    }
    if (lines) {
      g.globalAlpha = 0.08; g.fillStyle = '#fff';
      for (let i = 0; i < 400; i++) g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    g.globalAlpha = 1;
  });
  texCache.set(key, t);
  return t;
}

// Hero shirt: horizontal rainbow bands with marker texture, like the drawing.
export function rainbowShirtTexture() {
  if (texCache.has('shirt')) return texCache.get('shirt');
  const bands = ['#e8453c', '#f28c28', '#f6d32d', '#52b95a', '#2f7fe0', '#8c55c8'];
  const t = canvasTexture(128, 256, (g, w, h) => {
    const r = rng(42);
    const bh = h / bands.length;
    bands.forEach((c, i) => {
      g.fillStyle = c; g.fillRect(0, i * bh, w, bh + 1);
      g.strokeStyle = shade(c, -0.06); g.globalAlpha = 0.45; g.lineWidth = 5;
      for (let k = 0; k < 10; k++) { const x = r() * w; g.beginPath(); g.moveTo(x, i * bh + 2); g.lineTo(x + 10, i * bh + bh - 2); g.stroke(); }
      g.globalAlpha = 1;
    });
  }, { repeat: false });
  texCache.set('shirt', t);
  return t;
}

// Soft round shadow blob used under the hero and enemies so jumps are easy to judge in 3D.
export function blobTexture() {
  if (texCache.has('blob')) return texCache.get('blob');
  const t = canvasTexture(128, 128, (g) => {
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, 'rgba(20,24,40,0.55)');
    grd.addColorStop(0.6, 'rgba(20,24,40,0.28)');
    grd.addColorStop(1, 'rgba(20,24,40,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  }, { repeat: false });
  texCache.set('blob', t);
  return t;
}

export function sparkleTexture() {
  if (texCache.has('sparkle')) return texCache.get('sparkle');
  const t = canvasTexture(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.3, 'rgba(255,255,255,0.7)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  }, { repeat: false });
  texCache.set('sparkle', t);
  return t;
}

export function loadTexture(url) {
  if (texCache.has(url)) return texCache.get(url);
  const t = new THREE.TextureLoader().load(fileUrl(url));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(url, t);
  return t;
}

// Big sky dome with a vertical gradient and a few scribbled clouds painted on.
export function skyDome(top, horizon, bottom = horizon) {
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, horizon: { value: new THREE.Color(horizon) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; varying vec3 vPos;
      void main(){
        float h = normalize(vPos).y;
        vec3 c = h > 0.0 ? mix(horizon, top, pow(h, 0.6)) : mix(horizon, bottom, pow(-h, 0.5));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

// Rewrite a geometry's UVs from world position so marker textures tile evenly on big
// and small platforms alike (top faces use x/z, sides use x/y or z/y).
export function worldUV(geo, scale = 0.25) {
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    let u, v;
    if (ny >= nx && ny >= nz) { u = x; v = z; } else if (nx >= nz) { u = z; v = y; } else { u = x; v = y; }
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
