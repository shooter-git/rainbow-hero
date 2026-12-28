// Little pictures of gear and toys, drawn from their real 3D models in the game's own
// cel-shaded style, for the menus and buttons. Made on demand and kept for the session.
import { THREE } from './gfx.js';
import { loadModels, makeMergedModel, hasModel } from './models.js';

const SIZE = 128;
// Gear worn on the back is pictured from behind.
const FROM_BEHIND = new Set(['gear_trampoline', 'gear_jetpack', 'gear_balloon', 'gear_wings', 'gear_butterfly', 'gear_angel', 'gear_batwings', 'gear_fairy', 'gear_dragonfly', 'gear_flight', 'gear_beavertail']);
const cache = new Map();
const ready = new Map(); // finished pictures, readable right away
let r = null, scene = null, camera = null;

function setup() {
  if (r) return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(SIZE, SIZE, false);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#b8c4d8', 1.6));
  const sun = new THREE.DirectionalLight('#fff4e0', 2.2);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
}

// Draw a picture right now (the model must already be loaded). Returns a data URL or null.
export function thumbnailNow(modelName) {
  if (ready.has(modelName)) return ready.get(modelName);
  if (!hasModel(modelName)) return null;
  setup();
  const obj = makeMergedModel(modelName, { fade: false });
  const holder = new THREE.Group();
  holder.add(obj);
  // A friendly three-quarter view, framed to fit.
  holder.rotation.y = FROM_BEHIND.has(modelName) ? Math.PI - 0.6 : -0.65;
  scene.add(holder);
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z) * 0.62;
  const dist = radius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  camera.position.set(center.x + dist * 0.25, center.y + dist * 0.3, center.z + dist * 0.92);
  camera.lookAt(center);
  camera.near = dist / 20; camera.far = dist * 4;
  camera.updateProjectionMatrix();
  r.render(scene, camera);
  const url = r.domElement.toDataURL('image/png');
  scene.remove(holder);
  ready.set(modelName, url);
  return url;
}

// Returns a data URL (or null if the model doesn't exist), loading the model first if needed.
export async function thumbnail(modelName) {
  if (ready.has(modelName)) return ready.get(modelName);
  if (cache.has(modelName)) return cache.get(modelName);
  const job = loadModels([modelName]).then(() => thumbnailNow(modelName)).catch(() => null);
  cache.set(modelName, job);
  return job;
}

function show(el, url) {
  const img = el.querySelector('img.thumb') || document.createElement('img');
  img.alt = '';
  img.className = 'thumb';
  if (img.src !== url) img.src = url;
  if (el.firstChild !== img || el.childNodes.length !== 1) el.replaceChildren(img);
}

// Show an item's picture in an element: at once if it's already made, otherwise the emoji
// until it's ready (the emoji stays if the item has no model).
export function setIcon(el, emoji, modelName) {
  el.dataset.thumb = modelName || '';
  // Already made, or the model is loaded so it can be drawn right now: no emoji flash.
  const url = modelName && (ready.get(modelName) || thumbnailNow(modelName));
  if (url) { show(el, url); return; }
  el.replaceChildren(document.createTextNode(emoji));
  if (!modelName) return;
  thumbnail(modelName).then((u) => { if (u && el.dataset.thumb === modelName) show(el, u); });
}

// Kept for older callers: picture only, no emoji change.
export function applyThumb(el, modelName) {
  el.dataset.thumb = modelName;
  const url = ready.get(modelName);
  if (url) { show(el, url); return; }
  thumbnail(modelName).then((u) => { if (u && el.dataset.thumb === modelName) show(el, u); });
}

// Make pictures ahead of time (e.g. every toy the hero owns when a level starts).
export function warm(modelNames) {
  let chain = Promise.resolve();
  for (const n of modelNames) chain = chain.then(() => thumbnail(n)).then(() => new Promise((r) => setTimeout(r, 30)));
  return chain;
}
