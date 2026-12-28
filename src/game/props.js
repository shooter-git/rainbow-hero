// Scenery and collectible shapes, built as single vertex-colored geometries so every copy of
// a prop in a level renders as one instanced draw call (plus one for its ink outline).
import { THREE, toon, INK } from '../engine/gfx.js';
import { hasModel, instanceGeometry, vertexColorToon, NEAR_FADE_GLSL, sceneryNear } from '../engine/models.js';
import { mergeGeometries, mergeVertices, RoundedBoxGeometry } from '../../vendor/three.min.js';
import { tumbleweedGeometry } from './tumbleweed.js';

function paint(geo, color) {
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  // Keep attribute sets identical so geometries can merge.
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const flat = geo.index ? geo.toNonIndexed() : geo;
  flat.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(flat.attributes.position.count), 1));
  return flat;
}

function part(geo, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
  geo.applyMatrix4(m);
  return paint(geo, color);
}

const merge = (parts) => {
  const g = mergeGeometries(parts, false);
  g.computeBoundingSphere();
  return g;
};

const ball = (r, d = 1) => new THREE.SphereGeometry(r, d ? 14 : 7, d ? 10 : 5);
const cyl = (r0, r1, h, s = 10) => new THREE.CylinderGeometry(r0, r1, h, s);

// Each factory returns a geometry whose origin sits on the ground.
export const PROP_SHAPES = {
  tree: () => merge([
    part(cyl(0.18, 0.26, 1.8, 8), '#8a5a3a', { y: 0.9 }),
    part(ball(0.95, 1), '#4cb857', { y: 2.3 }),
    part(ball(0.7, 1), '#5fcf66', { x: 0.55, y: 2.0, z: 0.3 }),
    part(ball(0.7, 1), '#3fa84f', { x: -0.5, y: 2.1, z: -0.3 }),
    part(ball(0.13, 0), '#ff7a59', { x: 0.5, y: 2.6, z: 0.75 }),
    part(ball(0.13, 0), '#ff7a59', { x: -0.7, y: 2.4, z: 0.5 }),
    part(ball(0.13, 0), '#ff7a59', { x: 0.1, y: 3.05, z: -0.6 }),
  ]),
  pine: () => merge([
    part(cyl(0.14, 0.18, 1.0, 8), '#7a4e32', { y: 0.5 }),
    part(new THREE.ConeGeometry(0.95, 1.4, 9), '#2f9e6a', { y: 1.5 }),
    part(new THREE.ConeGeometry(0.75, 1.2, 9), '#3bb57a', { y: 2.2 }),
    part(new THREE.ConeGeometry(0.5, 1.0, 9), '#4bc98a', { y: 2.85 }),
  ]),
  bush: () => merge([
    part(ball(0.55, 1), '#47b659', { y: 0.35 }),
    part(ball(0.45, 1), '#5acb6a', { x: 0.5, y: 0.3 }),
    part(ball(0.42, 1), '#3fa351', { x: -0.45, y: 0.28, z: 0.1 }),
  ]),
  flower: () => {
    const petals = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      petals.push(part(ball(0.13, 0), '#ff6fae', { x: Math.cos(a) * 0.15, y: 0.62, z: Math.sin(a) * 0.15 }));
    }
    return merge([part(cyl(0.025, 0.03, 0.6, 5), '#3f9a4a', { y: 0.3 }), part(ball(0.1, 0), '#ffd23f', { y: 0.63 }), ...petals]);
  },
  tulip: () => merge([
    part(cyl(0.025, 0.03, 0.7, 5), '#3f9a4a', { y: 0.35 }),
    part(new THREE.ConeGeometry(0.16, 0.3, 6), '#ffb02e', { y: 0.78, rx: Math.PI }),
    part(ball(0.12, 0), '#ff8d1f', { y: 0.88 }),
  ]),
  rock: () => merge([
    part(new THREE.DodecahedronGeometry(0.55, 0), '#a39fb8', { y: 0.3, sy: 0.7 }),
    part(new THREE.DodecahedronGeometry(0.32, 0), '#8e8aa6', { x: 0.5, y: 0.2, z: 0.2, sy: 0.7 }),
  ]),
  mushroom: () => merge([
    part(cyl(0.12, 0.16, 0.5, 8), '#fff4e0', { y: 0.25 }),
    part(new THREE.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ee4444', { y: 0.45 }),
    part(ball(0.07, 0), '#ffffff', { x: 0.2, y: 0.7, z: 0.1 }),
    part(ball(0.06, 0), '#ffffff', { x: -0.15, y: 0.72, z: -0.15 }),
  ]),
  fence: () => merge([
    part(new RoundedBoxGeometry(0.14, 0.9, 0.14, 1, 0.03), '#fff4dd', { x: -0.9, y: 0.45 }),
    part(new RoundedBoxGeometry(0.14, 0.9, 0.14, 1, 0.03), '#fff4dd', { x: 0, y: 0.45 }),
    part(new RoundedBoxGeometry(0.14, 0.9, 0.14, 1, 0.03), '#fff4dd', { x: 0.9, y: 0.45 }),
    part(new RoundedBoxGeometry(2, 0.12, 0.08, 1, 0.03), '#fff4dd', { y: 0.65 }),
    part(new RoundedBoxGeometry(2, 0.12, 0.08, 1, 0.03), '#fff4dd', { y: 0.3 }),
  ]),
  cloud: () => merge([
    part(ball(1.3, 1), '#ffffff', { y: 0 }),
    part(ball(1.0, 1), '#ffffff', { x: 1.3, y: -0.2 }),
    part(ball(1.05, 1), '#ffffff', { x: -1.3, y: -0.25 }),
    part(ball(0.8, 1), '#f3f6ff', { x: 0.4, y: 0.7, z: 0.3 }),
  ]),
  snowHill: () => merge([part(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#cfd8f6')]),
  hill: () => merge([part(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#6ccf7a')]),
  crayonBox: () => merge([
    part(new RoundedBoxGeometry(1.2, 1.6, 0.6, 2, 0.06), '#2f7fe0', { y: 0.8 }),
    part(new RoundedBoxGeometry(1.22, 0.4, 0.62, 2, 0.05), '#f6d32d', { y: 1.2 }),
  ]),
  lamp: () => merge([
    part(cyl(0.07, 0.09, 2.6, 8), '#3a4556', { y: 1.3 }),
    part(ball(0.28, 1), '#fff2a8', { y: 2.75 }),
  ]),
};

// Scenery names that map to Blender models (assets/models/*.glb).
export const PROP_MODELS = {
  bucBeaver: 'buc_beaver', nuggetBag: 'weapon_nuggets',
  tree: 'tree_round', pine: 'tree_pine', bush: 'bush', flower: 'flower', tulip: 'tulip', mushroom: 'mushroom',
  rock: 'rock', fence: 'fence', mailbox: 'mailbox', cactus: 'cactus', mesa: 'mesa', barrel: 'barrel',
  tumbleweed: 'tumbleweed', building: 'building', streetlamp: 'streetlamp', neonStar: 'neon_star',
  trafficCone: 'cone_traffic', crystals: 'crystal_cluster', telescope: 'telescope', planet: 'planet', moonRock: 'moon_rock',
  castleTower: 'castle_tower', banner: 'banner', torch: 'torch', coral: 'coral', seaweed: 'seaweed', shell: 'shell',
  lighthouse: 'lighthouse', volcanoRock: 'volcano_rock', charredTree: 'charred_tree', lollipopTree: 'lollipop_tree',
  candyCane: 'candy_cane', gumdrop: 'gumdrop', cupcake: 'cupcake', atticLamp: 'attic_lamp', trunk: 'trunk',
  rockingChair: 'rocking_chair', cobweb: 'cobweb', palm: 'palm', fern: 'fern', bigLeaf: 'big_leaf', jungleBell: 'jungle_bell', temple: 'temple', stoneHead: 'stone_head',
  shoebox: 'shoebox', sneaker: 'sneaker', spool: 'spool', pottedPlant: 'potted_plant', bigFlower: 'big_flower',
  wateringCan: 'watering_can', butterfly: 'butterfly', snowyPine: 'snowy_pine', iceCrystal: 'ice_crystal', igloo: 'igloo',
  balloon: 'balloon', paradeDrum: 'parade_drum', flagPole: 'flag_pole', clockTower: 'clock_tower', bigGear: 'big_gear',
  caveMushroom: 'cave_mushroom', stalagmite: 'stalagmite', lantern: 'lantern', sealStamp: 'seal_stamp',
  // Around the World.
  sunkenShip: 'sunken_ship', treasure: 'treasure_chest', clam: 'clam', starfish: 'starfish',
  veniceHouse: 'venice_house', veniceHouse2: 'venice_house2', veniceHouse3: 'venice_house3', venicePole: 'venice_pole',
  iceberg: 'iceberg', pyramid: 'pyramid', sphinx: 'sphinx', obelisk: 'obelisk', urn: 'urn',
  barn: 'barn', alpPeak: 'alp_peak', windmill: 'windmill', haybale: 'haybale', corn: 'corn', pumpkin: 'pumpkin', sunflower: 'sunflower',
  chalet: 'chalet', swissFlag: 'swiss_flag', cerealBox: 'cereal_box', milkCarton: 'milk_carton', mug: 'mug',
  apple: 'apple', saltShaker: 'salt_shaker', cloudCastle: 'cloud_castle',
};

const shapeCache = new Map();
export function propGeometry(type) {
  if (type === 'tumbleweed') return tumbleweedGeometry(); // (built in code: airy, without an ink outline)
  const model = PROP_MODELS[type];
  if (model && hasModel(model)) return instanceGeometry(model);
  if (!shapeCache.has(type)) shapeCache.set(type, PROP_SHAPES[type] ? PROP_SHAPES[type]() : PROP_SHAPES.rock());
  return shapeCache.get(type);
}

// Outline shells need normals averaged across hard edges, or the shell cracks open at corners.
const outlineCache = new WeakMap();
export function outlineGeometry(geo) {
  if (outlineCache.has(geo)) return outlineCache.get(geo);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.attributes.position.clone());
  const merged = mergeVertices(g, 1e-3);
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  outlineCache.set(geo, merged);
  return merged;
}

// Outline for instanced meshes.
let instOutline = null;
function instancedOutlineMaterial() {
  if (instOutline) return instOutline;
  instOutline = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { color: { value: new THREE.Color(INK) }, thickness: { value: 0.04 } }]),
    vertexShader: `
      uniform float thickness;
      varying float vCamDist;
      #include <fog_pars_vertex>
      void main() {
        vec3 p = position + normalize(normal) * thickness;
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        vCamDist = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 color;
      varying float vCamDist;
      #include <fog_pars_fragment>
      uniform float uNear;
      ${NEAR_FADE_GLSL}
      void main() { nearFade(vCamDist - uNear); gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: THREE.BackSide,
    fog: true,
  });
  instOutline.uniforms.uNear = sceneryNear;
  return instOutline;
}


// items: [{ x, y, z, s, ry }]
export function instancedProps(type, items, { outline = true, shadows = true } = {}) {
  const geo = propGeometry(type);
  const mesh = new THREE.InstancedMesh(geo, vertexColorToon('scenery'), items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  items.forEach((it, i) => {
    q.setFromEuler(e.set(0, it.ry || 0, 0));
    const s = it.s || 1;
    m.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.sx || s, it.sy || s, it.sz || s));
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = shadows;
  mesh.receiveShadow = false;
  mesh.computeBoundingSphere();
  const group = new THREE.Group();
  group.add(mesh);
  if (outline && type !== 'tumbleweed') {
    const o = new THREE.InstancedMesh(outlineGeometry(geo), instancedOutlineMaterial(), items.length);
    o.instanceMatrix = mesh.instanceMatrix;
    o.computeBoundingSphere();
    group.add(o);
  }
  return group;
}

// A crayon collectible: one vertex-colored mesh plus its outline.
const crayonGeos = new Map();
export function crayonMesh(color) {
  if (!crayonGeos.has(color)) {
    crayonGeos.set(color, merge([
      part(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 14), color),
      part(new THREE.CylinderGeometry(0.168, 0.168, 0.46, 14), '#fffaf0'),
      part(new THREE.CylinderGeometry(0.172, 0.172, 0.05, 14), color, { y: 0.16 }),
      part(new THREE.CylinderGeometry(0.172, 0.172, 0.05, 14), color, { y: -0.16 }),
      part(new THREE.ConeGeometry(0.16, 0.3, 14), color, { y: 0.55 }),
    ]));
  }
  const geo = crayonGeos.get(color);
  const m = new THREE.Mesh(geo, vertexColorToon());
  m.castShadow = true;
  m.add(new THREE.Mesh(outlineGeometry(geo), instancedOutlineFallback()));
  const g = new THREE.Group();
  g.add(m);
  return g;
}

let plainOutline = null;
function instancedOutlineFallback() {
  if (plainOutline) return plainOutline;
  plainOutline = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  plainOutline.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.035;');
  };
  return plainOutline;
}

export function starGeometry(outer = 0.35, inner = 0.15, depth = 0.12) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? inner : outer;
    const x = Math.cos(a) * r, y = -Math.sin(a) * r;
    if (i) shape.lineTo(x, y); else shape.moveTo(x, y);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  g.center();
  return g;
}
