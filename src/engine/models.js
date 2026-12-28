// Loads the Blender-made GLB models and adapts them to the game's look:
// cel-shaded colors, ink outlines, and (for scenery) single vertex-colored geometries
// that can be drawn hundreds of times in one instanced draw call.
import { THREE, toonGradient, INK } from './gfx.js';
import { GLTFLoader, mergeGeometries, mergeVertices } from '../../vendor/three.min.js';
import { inSpaces } from '../host.js';

const loader = new GLTFLoader();
// All the Spaces compresses models' geometry (meshopt) when it publishes the game. The files here
// aren't compressed, so on its own the game never loads the decoder (which isn't in this repo).
if (inSpaces) loader.setMeshoptDecoder((await import('../../vendor/meshopt_decoder.module.js')).MeshoptDecoder);
const scenes = new Map(); // name -> gltf scene (raw)
const pending = new Map();
const templates = new Map();
const instGeos = new Map();

export function modelUrl(name) { return new URL(`../../assets/models/${name}.glb`, import.meta.url).href; }

export function loadModels(names) {
  return Promise.all(names.map((n) => {
    if (scenes.has(n)) return scenes.get(n);
    if (!pending.has(n)) {
      pending.set(n, new Promise((resolve) => {
        loader.load(modelUrl(n), (g) => { scenes.set(n, g.scene); resolve(g.scene); }, undefined, () => { scenes.set(n, null); resolve(null); });
      }));
    }
    return pending.get(n);
  }));
}

export const hasModel = (n) => !!scenes.get(n);

// ---- Materials ------------------------------------------------------------------------------
const toonCache = new Map();
function toonFrom(m) {
  const color = m.color ? m.color.getHexString() : 'ffffff';
  const glow = m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.01 ? (m.emissiveIntensity || 1) : 0;
  const alpha = m.opacity ?? 1;
  const key = `${m.name}:${color}:${glow}:${alpha}`;
  if (toonCache.has(key)) return toonCache.get(key);
  const t = new THREE.MeshToonMaterial({ color: `#${color}`, gradientMap: toonGradient(), name: m.name });
  if (glow) { t.emissive = new THREE.Color(`#${color}`); t.emissiveIntensity = Math.min(1, glow * 0.4); }
  if (alpha < 1) { t.transparent = true; t.opacity = alpha; t.depthWrite = false; }
  toonCache.set(key, t);
  return t;
}

// All the Spaces compresses models when it publishes the game: positions and normals can arrive as
// small whole numbers that the model's own transform scales back (meshopt quantization). Moving a
// part into model space needs plain numbers, or everything outside -1..1 is clipped (a costume
// squashed into a column). The game's own files are plain already, and are copied as they are.
function plainCopy(geo) {
  const g = geo.clone();
  for (const k of ['position', 'normal']) {
    const a = g.attributes[k];
    if (!a || (!a.normalized && a.array instanceof Float32Array)) continue;
    const n = a.itemSize, f = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) {
      f[i * n] = a.getX(i);
      if (n > 1) f[i * n + 1] = a.getY(i);
      if (n > 2) f[i * n + 2] = a.getZ(i);
      if (n > 3) f[i * n + 3] = a.getW(i);
    }
    g.setAttribute(k, new THREE.BufferAttribute(f, n));
  }
  return g;
}

// ---- Outlines ---------------------------------------------------------------------------------
const outlineCache = new WeakMap();
function smoothOutlineGeometry(geo) {
  if (outlineCache.has(geo)) return outlineCache.get(geo);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position.clone());
  if (geo.index) g.setIndex(geo.index.clone());
  const merged = mergeVertices(g.index ? g : g, 1e-4);
  merged.deleteAttribute('normal');
  merged.computeVertexNormals();
  outlineCache.set(geo, merged);
  return merged;
}

const outlineMats = {};
export function modelOutlineMaterial(fade = true) {
  if (outlineMats[fade]) return outlineMats[fade];
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vCamDist;')
      .replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.028;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCamDist = -mvPosition.z;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vCamDist;\n${fade ? NEAR_FADE_GLSL : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fade ? 'nearFade(vCamDist);' : ''}`);
  };
  m.customProgramCacheKey = () => `outline-${fade}`;
  outlineMats[fade] = m;
  return m;
}

const NO_OUTLINE = /shine|pupil|stripe|window|frame|dot|knob|crater|spot|rib|berry|fruit|petal|center|bloom|mouth|beacon/i;

// A ready-to-clone character/object: toon materials + outlines.
export function modelTemplate(name) {
  if (templates.has(name)) return templates.get(name);
  const src = scenes.get(name);
  if (!src) return null;
  const root = src.clone(true);
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  meshes.forEach((o) => {
    o.material = toonFrom(o.material);
    o.castShadow = true;
    if (!NO_OUTLINE.test(o.name) && !o.material.transparent) {
      const shell = new THREE.Mesh(smoothOutlineGeometry(o.geometry), modelOutlineMaterial());
      shell.name = `${o.name}-outline`;
      o.add(shell);
    }
  });
  templates.set(name, root);
  return root;
}

// Clone a template; `tint` recolors the material named "body".
export function makeModel(name, { tint } = {}) {
  const t = modelTemplate(name);
  if (!t) return null;
  const obj = t.clone(true);
  if (tint) {
    obj.traverse((o) => {
      if (o.isMesh && o.material?.name === 'body') { o.material = o.material.clone(); o.material.color.set(tint); }
    });
  }
  return obj;
}

// ---- Instanced scenery --------------------------------------------------------------------
// One geometry per model: every part moved into model space, material colors baked into a
// vertex color, and glowing parts marked with a "glow" attribute.
export function instanceGeometry(name) {
  if (instGeos.has(name)) return instGeos.get(name);
  const src = scenes.get(name);
  if (!src) return null;
  src.updateMatrixWorld(true);
  const parts = [];
  src.traverse((o) => {
    if (!o.isMesh) return;
    let g = plainCopy(o.geometry);
    g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count;
    const c = o.material.color || new THREE.Color(1, 1, 1);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const e = o.material.emissive;
    const glow = e && (e.r + e.g + e.b) > 0.01 ? Math.min(1, (o.material.emissiveIntensity || 1) * 0.4) : 0;
    g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
    parts.push(g);
  });
  const merged = mergeGeometries(parts, false);
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  instGeos.set(name, merged);
  return merged;
}

// Things right in front of the camera dissolve in a dither pattern instead of filling the
// screen (a tree between the camera and the hero, for example).
export const NEAR_FADE_GLSL = `
void nearFade(float d) {
  float k = clamp((d - 1.2) / 2.3, 0.0, 1.0);
  if (k >= 1.0) return;
  vec2 p = floor(mod(gl_FragCoord.xy, 4.0));
  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  if (k * 16.0 < m[int(p.y * 4.0 + p.x)] + 0.5) discard;
}`;

// Scenery can dissolve from further off (`sceneryNear`, in metres): in a boss fight, whatever stands
// between the camera and the hero gets out of the way.
export const sceneryNear = { value: 0 };

// Vertex-colored toon material that also understands the "glow" attribute.
// fade: true = dissolves right in front of the camera, 'scenery' = see above, false = never.
const vcMats = {};
export function vertexColorToon(fade = true) {
  if (vcMats[fade]) return vcMats[fade];
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradient() });
  m.onBeforeCompile = (s) => {
    const far = fade === 'scenery';
    if (far) s.uniforms.uNear = sceneryNear;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;\nvarying float vCamDist;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCamDist = -mvPosition.z;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vGlow;\nvarying float vCamDist;\n${far ? 'uniform float uNear;' : ''}\n${fade ? NEAR_FADE_GLSL : ''}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${fade ? `nearFade(vCamDist${far ? ' - uNear' : ''});` : ''}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;');
  };
  m.customProgramCacheKey = () => `vctoon-${fade}`;
  vcMats[fade] = m;
  return m;
}

export { smoothOutlineGeometry };

// ---- Merged characters ---------------------------------------------------------------------
// Characters are made of many small parts (eyes, stripes, legs). For phones, bake every part
// that doesn't animate into one vertex-colored mesh (+ one outline mesh) and keep only the
// named moving parts (wings, claws, ...) separate. Transparent parts stay separate too.
const mergedTemplates = new Map();

function isUnder(o, names) {
  for (let p = o; p; p = p.parent) if (names.includes(p.name)) return p;
  return null;
}

// head: costume pieces worn on the head (hats, antennae, earmuffs, crowns...) that aren't part of
// a kept group are baked into their own group "headGear", pivoting at the head centre (0, 1.5, 0),
// so the hero can turn them with his hand-drawn face.
export const HEAD_CENTER_Y = 1.5;
export function makeMergedModel(name, { tint, keep = [], fade = true, head = false } = {}) {
  const key = `${name}:${tint || ''}:${keep.join(',')}:${fade}:${head}`;
  if (!mergedTemplates.has(key)) {
    const src = scenes.get(name);
    if (!src) return null;
    const root = new THREE.Group();
    src.updateMatrixWorld(true);
    const baked = [], outlined = [], headBaked = [], headOutlined = [];
    const kept = new Map(); // keep-root name -> Group
    const tintColor = tint ? new THREE.Color(tint) : null;
    const box = new THREE.Box3(), mid = new THREE.Vector3();
    src.traverse((o) => {
      if (!o.isMesh) return;
      const keepRoot = isUnder(o, keep);
      // Worn on the head: its middle is above the neck (and it isn't a hood, helmet or parrot).
      const onHead = head && !keepRoot && !o.material.transparent && box.setFromObject(o).getCenter(mid).y > HEAD_CENTER_Y - 0.05;
      if (keepRoot || o.material.transparent || (o.material.opacity ?? 1) < 1) {
        // Moving or see-through part: its own mesh, positioned in model space.
        const holderName = keepRoot ? keepRoot.name : o.name;
        if (!kept.has(holderName)) {
          const holder = new THREE.Group();
          holder.name = holderName;
          const ref = keepRoot || o;
          ref.getWorldPosition(holder.position);
          root.add(holder);
          kept.set(holderName, holder);
        }
        const holder = kept.get(holderName);
        const m = new THREE.Mesh(o.geometry, toonFrom(o.material));
        o.matrixWorld.decompose(m.position, m.quaternion, m.scale);
        m.position.sub(holder.position);
        m.castShadow = true;
        if (!NO_OUTLINE.test(o.name) && !m.material.transparent) m.add(new THREE.Mesh(smoothOutlineGeometry(o.geometry), modelOutlineMaterial(fade)));
        holder.add(m);
        return;
      }
      let g = plainCopy(o.geometry);
      g.applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      if (g.index) g = g.toNonIndexed();
      const n = g.attributes.position.count;
      const c = (tintColor && o.material.name === 'body') ? tintColor : (o.material.color || new THREE.Color(1, 1, 1));
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const e = o.material.emissive;
      const glow = e && (e.r + e.g + e.b) > 0.01 ? Math.min(1, (o.material.emissiveIntensity || 1) * 0.4) : 0;
      g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
      if (onHead) g.translate(0, -HEAD_CENTER_Y, 0);
      (onHead ? headBaked : baked).push(g);
      if (!NO_OUTLINE.test(o.name)) (onHead ? headOutlined : outlined).push(g);
    });
    const bake = (list, outl, holder) => {
      const body = new THREE.Mesh(mergeGeometries(list, false), vertexColorToon(fade));
      body.name = 'baked';
      body.castShadow = true;
      if (outl.length) {
        const og = mergeGeometries(outl.map((g) => { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position); return c; }), false);
        body.add(new THREE.Mesh(smoothOutlineGeometry(og), modelOutlineMaterial(fade)));
      }
      holder.add(body);
    };
    if (headBaked.length) {
      const hg = new THREE.Group();
      hg.name = 'headGear';
      hg.position.set(0, HEAD_CENTER_Y, 0);
      bake(headBaked, headOutlined, hg);
      root.add(hg);
    }
    if (baked.length) {
      const body = new THREE.Mesh(mergeGeometries(baked, false), vertexColorToon(fade));
      body.name = 'baked';
      body.castShadow = true;
      if (outlined.length) {
        const og = mergeGeometries(outlined.map((g) => { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position); return c; }), false);
        body.add(new THREE.Mesh(smoothOutlineGeometry(og), modelOutlineMaterial(fade)));
      }
      root.add(body);
    }
    mergedTemplates.set(key, root);
  }
  return mergedTemplates.get(key).clone(true);
}
