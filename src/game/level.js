// Builds a playable world from level data: batched platform meshes, colliders, camera-view
// zones with rainbow gates, collectibles, checkpoints, scenery and sky.
import { THREE, toon, markerTexture, worldUV, skyDome, INK, sparkleTexture } from '../engine/gfx.js';
import { RoundedBoxGeometry, mergeGeometries } from '../../vendor/three.min.js';
import { box, floorHeight, pointInBox } from '../core/physics.js';
import { VIEWS } from '../core/views.js';
import { forwardOf, rightOf } from '../core/math.js';
import { instancedProps, crayonMesh, starGeometry, outlineGeometry, PROP_MODELS } from './props.js';
import { makeMergedModel, vertexColorToon } from '../engine/models.js';
import { enemyModels } from './entities.js';
import { rampSlices } from '../levels/kit.js';
import { THEMES } from './themes.js';

export const CRAYON_COLORS = ['#e8453c', '#f28c28', '#f6d32d', '#52b95a', '#2f7fe0', '#8c55c8'];

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function roundedBox(x0, y0, z0, x1, y1, z1, r = 0.12) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const rr = Math.max(0.01, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  const g = new RoundedBoxGeometry(w, h, d, 2, rr);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

// Split a platform into a colored cap and a body, like frosting on a cake.
// Swapping x and z mirrors a mesh, which turns its faces inside out; flip them back.
function flipWinding(g) {
  const idx = g.index;
  if (idx) { for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); } idx.needsUpdate = true; }
  g.computeVertexNormals();
  return g;
}

function platformPieces(b, style) {
  const [x0, y0, z0, x1, y1, z1] = b;
  const h = y1 - y0;
  if (h <= 0.55) return [{ part: 'cap', geo: roundedBox(x0, y0, z0, x1, y1, z1, 0.12) }];
  const capH = Math.min(0.38, h * 0.4);
  const lip = style === 'hedge' || style === 'cardboard' ? 0.02 : 0.1;
  return [
    { part: 'body', geo: roundedBox(x0, y0, z0, x1, y1 - capH * 0.5, z1, 0.14) },
    { part: 'cap', geo: roundedBox(x0 - lip, y1 - capH, z0 - lip, x1 + lip, y1, z1 + lip, 0.12) },
  ];
}

function styleMaterial(theme, style, part, seed) {
  const col = theme.styles[style]?.[part] || THEMES.meadow.styles[style]?.[part] || '#cccccc';
  return toon('#ffffff', { map: markerTexture(col, seed + (part === 'cap' ? 1 : 7)) });
}

function labelTexture(icon, text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#fffdf6';
  g.strokeStyle = '#2a2f36';
  g.lineWidth = 10;
  g.beginPath(); g.roundRect(8, 8, 496, 144, 36); g.fill(); g.stroke();
  g.fillStyle = '#2a2f36';
  g.font = '700 84px Fredoka, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(icon, 88, 84);
  g.font = '700 50px Fredoka, system-ui, sans-serif';
  g.fillText(text, 300, 84, 380);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A rainbow arch as one vertex-colored mesh (one draw call).
const emojiCache = new Map();
function emojiTexture(ch) {
  if (emojiCache.has(ch)) return emojiCache.get(ch);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = '96px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(ch, 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  emojiCache.set(ch, t);
  return t;
}

function rainbowArch(width, height) {
  const cols = ['#e8453c', '#f28c28', '#f6d32d', '#52b95a', '#2f7fe0', '#8c55c8'];
  const R = width / 2;
  const parts = cols.map((c, i) => {
    const g = new THREE.TorusGeometry(R + 0.55 - i * 0.22, 0.13, 8, 40, Math.PI).toNonIndexed();
    g.scale(1, height / R, 1);
    const n = g.attributes.position.count, col = new THREE.Color(c), arr = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { arr[k * 3] = col.r; arr[k * 3 + 1] = col.g; arr[k * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(0.15), 1));
    g.deleteAttribute('uv');
    return g;
  });
  // No near-camera fade: the arches are thin, never hide the hero, and the fade's see-through
  // dots looked like tearing when the camera passed close by or under one.
  const mesh = new THREE.Mesh(mergeGeometries(parts, false), vertexColorToon(false));
  mesh.castShadow = true;
  return mesh;
}

// Every Blender model a level needs, so they can load before it's built.
export function requiredModels(data, loadout = {}) {
  const theme = THEMES[data.theme] || THEMES.meadow;
  const outfit = [
    ...(loadout.weapons || []).map((w) => `weapon_${w}`),
    ...(data.pickups || []).filter((p) => p[0] === 'weapon').map((p) => `weapon_${p[1]}`),
    loadout.gear && `gear_${loadout.gear}`, loadout.power && loadout.power !== 'none' && `power_${loadout.power}`,
    loadout.power === 'bucees' && 'buc_beaver', // (the plush he throws, and the giant one in his super)
    'weapon_chicken', 'weapon_pop', 'weapon_paint',
  ].filter(Boolean);
  const props = new Set([...(data.props || []).map((p) => p[0]), ...theme.scatter]);
  const extra = [];
  if (data.boss) extra.push(...({ prism: ['boss_prism', 'crystal'], king: ['boss_king', 'slime'], moon: ['boss_moon', 'bat'], wyrm: ['boss_wyrm_head', 'boss_wyrm_segment', 'boss_wyrm_tail', 'ember'], scarecrow: ['boss_scarecrow', 'crow'], gingerbread: [] }[data.boss.type || 'prism']));
  if ((data.traps || []).some((t) => t.kind === 'bell')) extra.push('bell');
  if ((data.enemies || []).some((e) => e[0] === 'bomber')) extra.push('bomb');
  for (const t of data.targets || []) if (t[4]) extra.push(t[4]);
  for (const r of data.rollers || []) if (r.model) extra.push(r.model); // (tumbleweeds are built in code)
  for (const r of data.rides || []) if (['croc', 'sneaker'].includes(r.model)) extra.push(r.model); // (rides made in Blender)
  for (const c of data.chasers || []) if (c.model && c.model !== 'boulder') extra.push(c.model);
  if (data.roads) extra.push('weapon_crayon');
  for (const c of data.critters || []) extra.push(c.model, ...(c.model === 'windmill' ? ['windmill_blades'] : []));
  for (const p of data.planets || []) for (const [name] of p.dress || []) extra.push(name);
  return [...new Set(['house', ...[...props].map((p) => PROP_MODELS[p]).filter(Boolean), ...enemyModels(data.enemies || []), ...extra, ...outfit])];
}

export function buildLevel(data) {
  const theme = THEMES[data.theme] || THEMES.meadow;
  const group = new THREE.Group();
  const solids = [];
  const movers = [];
  const hazards = [];
  const random = rng(data.seed || 11);
  const outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  outlineMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.05;');
  };

  // ---- Platforms ----------------------------------------------------------------------
  // Blocks that overlap an earlier block at the same top height (common where one kind of ground
  // meets the next, often right under a view-change arch) would flicker and tear as the two
  // surfaces fight to be drawn. Those get drawn a centimetre or so taller and wider; collision
  // still uses the real size.
  const shown = [];
  const drawnBox = (b) => {
    let k = 0;
    for (const o of shown) { // compared at their real heights, so each overlap gets its own step
      if (Math.abs(o[4] - b[4]) > 0.004) continue;
      if (Math.min(o[3], b[3]) - Math.max(o[0], b[0]) > 0.001 && Math.min(o[5], b[5]) - Math.max(o[2], b[2]) > 0.001) k++;
    }
    const e = 0.012 * k;
    const d = k ? [b[0] - e, b[1], b[2] - e, b[3] + e, b[4] + e, b[5] + e] : b;
    shown.push(b);
    return d;
  };
  const batches = new Map(); // "style:part" -> geometries
  // Wedge geometry for a ramp: a box whose top edge follows the slope.
  const wedge = (R, topOff, thick) => {
    const len = R.a1 - R.a0, wid = R.c1 - R.c0;
    const g = new THREE.BoxGeometry(len, 1, wid, Math.max(1, Math.round(len / 2)), 1, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / len + 0.5, top = R.y0 + (R.y1 - R.y0) * u + topOff;
      const y = pos.getY(i) > 0 ? top : (thick ? top - thick : R.bottom);
      const a = R.a0 + u * len, c = R.c0 + (pos.getZ(i) / wid + 0.5) * wid;
      if (R.axis === 'x') pos.setXYZ(i, a, y, c); else pos.setXYZ(i, c, y, a);
    }
    if (R.axis === 'z') g.scale(1, 1, 1); // (positions already swapped)
    g.computeVertexNormals();
    return R.axis === 'z' ? flipWinding(g) : g;
  };
  for (const p of data.platforms) {
    if (p.ramp) {
      // Collision: thin steps no taller than a stair, so he walks (and slides) smoothly.
      const R = p.ramp;
      for (const b of rampSlices(R)) solids.push(box(...b, { style: p.style, ramp: true }));
      for (const [part, geo] of [['body', wedge(R, -0.12, 0)], ['cap', wedge(R, 0.02, 0.3)]]) {
        worldUV(geo);
        const key = `${p.style}:${part}`;
        if (!batches.has(key)) batches.set(key, []);
        batches.get(key).push(geo);
      }
      continue;
    }
    const b = p.b;
    const solid = box(b[0], b[1], b[2], b[3], b[4], b[5], { oneWay: !!p.oneWay, style: p.style, noCamera: !!p.noCamera || !!p.invisible, bouncy: p.bouncy || 0 });
    solids.push(solid);
    if (p.invisible) continue; // collision only (e.g. the wall above a guard rail)
    const pieces = platformPieces(p.move ? b : drawnBox(b), p.style);
    if (p.move) {
      const g = new THREE.Group();
      for (const pc of pieces) {
        worldUV(pc.geo);
        const m = new THREE.Mesh(pc.geo, styleMaterial(theme, p.style, pc.part, 3));
        m.castShadow = m.receiveShadow = true;
        const o = new THREE.Mesh(outlineGeometry(pc.geo), outlineMat);
        m.add(o);
        g.add(m);
      }
      group.add(g);
      movers.push({ solid, group: g, base: [...solid.min], baseMax: [...solid.max], ...p.move, phase: p.move.phase || 0, dx: 0, dy: 0, dz: 0 });
      continue;
    }
    for (const pc of pieces) {
      worldUV(pc.geo);
      const key = `${p.style}:${pc.part}`;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(pc.geo);
    }
  }
  const outlineParts = [];
  for (const [key, geos] of batches) {
    const [style, part] = key.split(':');
    // (Everything must be indexed, or nothing, for the merge.)
    const same = geos.every((g) => g.index) || geos.every((g) => !g.index);
    const merged = mergeGeometries(same ? geos : geos.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    const mesh = new THREE.Mesh(merged, styleMaterial(theme, style, part, style.length));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    outlineParts.push(merged);
  }
  // One ink-outline mesh for the whole static level.
  if (outlineParts.length) {
    const allIndexed = outlineParts.every((g) => g.index);
    const og = mergeGeometries(outlineParts.map((g) => {
      const src = allIndexed || !g.index ? g : g.toNonIndexed();
      const c = new THREE.BufferGeometry(); c.setAttribute('position', src.attributes.position); c.setAttribute('normal', src.attributes.normal);
      if (allIndexed) c.setIndex(src.index);
      return c;
    }), false);
    group.add(new THREE.Mesh(og, outlineMat));
  }

  // ---- Water / floor far below ------------------------------------------------------------
  const waterY = data.waterY ?? -5;
  // (levels on dry land give the backdrop their own colour: a lawn, a meadow, a desert)
  const waterTex = markerTexture(data.backdrop || theme.water, 5, { density: 1.4 }).clone();
  waterTex.needsUpdate = true;
  waterTex.repeat.set(60, 60);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshToonMaterial({ map: waterTex, color: '#ffffff' }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(data.center?.[0] ?? 150, waterY, data.center?.[2] ?? 0);
  water.receiveShadow = true;
  if (!data.space) group.add(water); // (out in space there's nothing down there to see)
  hazards.push({ kind: 'water', min: [-1e4, -1e4, -1e4], max: [1e4, waterY + 0.2, 1e4] });

  // ---- Sky ----------------------------------------------------------------------------------
  const sky = skyDome(...theme.sky);
  group.add(sky);
  if (theme.stars) {
    const pos = new Float32Array(theme.stars * 3), col = new Float32Array(theme.stars * 3);
    const tint = [new THREE.Color('#ffffff'), new THREE.Color('#ffe98a'), new THREE.Color('#a8e8ff'), new THREE.Color('#ffb8e0')];
    for (let i = 0; i < theme.stars; i++) {
      const u = random() * 2 - 1, a = random() * Math.PI * 2, r = 360;
      const y = Math.abs(u) * 0.95 + 0.05;
      const k = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * k * r, y * r, Math.sin(a) * k * r], i * 3);
      const c = tint[Math.floor(random() * tint.length)];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, vertexColors: true, fog: false, map: sparkleTexture(), transparent: true, depthWrite: false }));
    stars.renderOrder = -9;
    stars.frustumCulled = false;
    sky.add(stars);
  }

  // ---- View zones and rainbow gates -------------------------------------------------------
  const zones = (data.zones || []).map((z, i) => ({
    ...z,
    index: i,
    yaw: z.yaw || 0,
    box: box(...z.b),
  }));
  const signs = [];
  for (const z of zones) {
    if (z.gate === false) continue;
    const f = forwardOf(z.yaw), r = rightOf(z.yaw);
    const cx = (z.box.min[0] + z.box.max[0]) / 2, cz = (z.box.min[2] + z.box.max[2]) / 2;
    const hx = (z.box.max[0] - z.box.min[0]) / 2, hz = (z.box.max[2] - z.box.min[2]) / 2;
    const half = hx * Math.abs(f.x) + hz * Math.abs(f.z);
    const gx = z.gateAt ? z.gateAt[0] : cx - f.x * half, gz = z.gateAt ? z.gateAt[1] : cz - f.z * half;
    const across = Math.min(8, 2 * (hx * Math.abs(r.x) + hz * Math.abs(r.z)));
    const gy = floorHeight(gx, gz, z.box.max[1], solids);
    const y = Number.isFinite(gy) ? gy : z.box.min[1];
    const width = Math.max(4, across);
    const arch = rainbowArch(width, 4.4);
    arch.position.set(gx, y, gz);
    arch.rotation.y = z.yaw + Math.PI / 2;
    group.add(arch);
    const view = VIEWS[z.view];
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(view.icon, view.name), depthWrite: false }));
    sign.scale.set(3.2, 1.0, 1);
    sign.position.set(gx, y + 5.3, gz);
    group.add(sign);
    sign.userData.arch = arch;
    signs.push(sign);
  }

  // ---- Floor arrows that point the way through mazes: [x, y, z, yaw] ------------------------
  const arrows = [];
  if (data.arrows?.length) {
    const shape = new THREE.Shape();
    shape.moveTo(-0.7, -0.22); shape.lineTo(0.1, -0.22); shape.lineTo(0.1, -0.55); shape.lineTo(0.8, 0);
    shape.lineTo(0.1, 0.55); shape.lineTo(0.1, 0.22); shape.lineTo(-0.7, 0.22); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
    geo.rotateX(Math.PI / 2); // lie flat, pointing +x
    const mat = toon('#ffe14d', { emissive: '#ffb400', emissiveIntensity: 0.45 });
    for (const [x, y, z, yaw = 0] of data.arrows) {
      const m = new THREE.Mesh(geo, mat);
      m.add(new THREE.Mesh(outlineGeometry(geo), outlineMat));
      m.position.set(x, y + 0.1, z);
      m.rotation.y = yaw;
      group.add(m);
      arrows.push(m);
    }
  }

  // ---- Collectibles ---------------------------------------------------------------------
  const crayons = (data.crayons || []).map((p, i) => {
    const m = crayonMesh(CRAYON_COLORS[i % CRAYON_COLORS.length]);
    m.position.set(p[0], p[1] + 0.9, p[2]);
    m.rotation.z = 0.5;
    group.add(m);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color: CRAYON_COLORS[i % 6], transparent: true, depthWrite: false, opacity: 0.8, blending: THREE.AdditiveBlending }));
    glow.scale.setScalar(1.8);
    m.add(glow);
    return { x: p[0], y: p[1] + 0.9, z: p[2], mesh: m, taken: false, color: CRAYON_COLORS[i % 6] };
  });

  const sparkleList = [];
  for (const s of data.sparkles || []) {
    if (s.line) {
      const [a, b2, n] = s.line;
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0 : i / (n - 1);
        sparkleList.push([a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t + (s.arc ? Math.sin(t * Math.PI) * s.arc : 0), a[2] + (b2[2] - a[2]) * t]);
      }
    } else sparkleList.push(s);
  }
  const starGeo = starGeometry(0.3, 0.13, 0.1);
  const sparkleMesh = new THREE.InstancedMesh(starGeo, toon('#ffffff', { emissive: '#664400', emissiveIntensity: 0.35 }), Math.max(1, sparkleList.length));
  sparkleMesh.count = sparkleList.length;
  const sparkleOutline = new THREE.InstancedMesh(outlineGeometry(starGeo), outlineMat, Math.max(1, sparkleList.length));
  sparkleOutline.count = sparkleList.length;
  sparkleOutline.instanceMatrix = sparkleMesh.instanceMatrix;
  const sparkles = sparkleList.map((p, i) => {
    sparkleMesh.setColorAt(i, new THREE.Color(CRAYON_COLORS[i % 6]));
    return { x: p[0], y: p[1] + 0.8, z: p[2], taken: false, i, scale: 1 };
  });
  if (sparkleMesh.instanceColor) sparkleMesh.instanceColor.needsUpdate = true;
  sparkleMesh.frustumCulled = sparkleOutline.frustumCulled = false;
  group.add(sparkleMesh, sparkleOutline);

  const hearts = (data.hearts || []).map((p) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.35);
    shape.bezierCurveTo(-0.5, 0.0, -0.4, 0.42, 0, 0.2);
    shape.bezierCurveTo(0.4, 0.42, 0.5, 0.0, 0, -0.35);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
    g.center();
    const m = new THREE.Mesh(g, toon('#ff4f7b'));
    m.add(new THREE.Mesh(outlineGeometry(g), outlineMat));
    m.position.set(p[0], p[1] + 0.9, p[2]);
    group.add(m);
    return { x: p[0], y: p[1] + 0.9, z: p[2], mesh: m, taken: false };
  });

  // ---- Toy pickups: ['weapon', id, x, y, z] | ['fuel', x, y, z] | ['shield', x, y, z] -------------
  const pickups = (data.pickups || []).map((p) => {
    const [type] = p;
    const value = type === 'weapon' ? p[1] : null;
    const [x, y, z] = type === 'weapon' ? p.slice(2) : p.slice(1);
    const g = new THREE.Group();
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), new THREE.MeshToonMaterial({ color: type === 'fuel' ? '#ffe14d' : type === 'shield' ? '#7fe3f5' : '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }));
    g.add(bubble);
    const inner = value ? makeMergedModel(`weapon_${value}`) : null;
    if (inner) { inner.scale.setScalar(1.2); g.add(inner); }
    else {
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture(type === 'fuel' ? '⛽' : type === 'shield' ? '🛡️' : '🎁'), depthWrite: false }));
      icon.scale.setScalar(0.8);
      g.add(icon);
    }
    g.position.set(x, y + 1, z);
    group.add(g);
    return { type, value, x, y: y + 1, z, mesh: g, inner: inner || g.children[1], taken: false };
  });

  // ---- Checkpoints --------------------------------------------------------------------------
  const checkpoints = (data.checkpoints || []).map((p, i) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3, 8), toon('#fffaf0'));
    pole.position.y = 1.5;
    pole.add(new THREE.Mesh(outlineGeometry(pole.geometry), outlineMat));
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8, 8, 1), toon('#ffffff', { side: THREE.DoubleSide }));
    flag.position.set(0.62, 2.55, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), toon('#f6d32d'));
    knob.position.y = 3.05;
    g.add(pole, flag, knob);
    g.position.set(p[0], p[1], p[2]);
    g.rotation.y = p[3] || 0;
    group.add(g);
    return { x: p[0], y: p[1], z: p[2], group: g, flag, on: false, index: i, view: p[4] };
  });

  // ---- Exit: the red house from the drawing ----------------------------------------------
  let exit = null;
  if (data.exit) {
    const [ex, ey, ez, doorYaw = 0] = data.exit;
    const ry = doorYaw + Math.PI / 2; // the fallback house below is built with its door on +z
    let house = new THREE.Group();
    const walls = new THREE.Mesh(new RoundedBoxGeometry(3.2, 2.6, 3, 2, 0.1), toon('#e5423a'));
    walls.position.y = 1.3;
    const roofGeo = new THREE.CylinderGeometry(0.01, 2.6, 1.8, 4, 1);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, toon('#8d939c'));
    roof.position.y = 3.5; roof.scale.set(1.0, 1, 0.95);
    const door = new THREE.Mesh(new RoundedBoxGeometry(0.9, 1.5, 0.12, 2, 0.05), toon('#2a2f36'));
    door.position.set(0, 0.75, 1.52);
    const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.4), new THREE.MeshBasicMaterial({ color: '#ffe89a' }));
    doorGlow.position.set(0, 0.75, 1.59);
    doorGlow.visible = false;
    const win = (x, y) => {
      const w = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.7, 0.1, 2, 0.04), toon('#2f6fe0'));
      w.position.set(x, y, 1.52);
      return w;
    };
    house.add(walls, roof, door, doorGlow, win(-1.0, 1.7), win(1.0, 1.7));
    for (const m of [walls, roof, door]) { m.add(new THREE.Mesh(outlineGeometry(m.geometry), outlineMat)); m.castShadow = true; }
    house.position.set(ex, ey, ez);
    house.rotation.y = ry;
    const blenderHouse = makeMergedModel('house');
    if (blenderHouse) {
      house = new THREE.Group();
      house.add(blenderHouse);
      doorGlow.position.set(1.6, 0.78, 0);
      doorGlow.rotation.y = Math.PI / 2;
      doorGlow.scale.set(1.1, 1.05, 1);
      house.add(doorGlow);
      house.position.set(ex, ey, ez);
      house.rotation.y = doorYaw;
    }
    group.add(house);
    solids.push(box(ex - 1.6, ey, ez - 1.6, ex + 1.6, ey + 2.6, ez + 1.6));
    const f = forwardOf(doorYaw);
    exit = { x: ex + f.x * 2.3, y: ey, z: ez + f.z * 2.3, house, doorGlow, r: 1.6 };
  }

  // ---- Scenery --------------------------------------------------------------------------------
  const scatter = new Map();
  const addProp = (type, x, y, z, s = 1, ry = random() * Math.PI * 2) => {
    if (!scatter.has(type)) scatter.set(type, []);
    scatter.get(type).push({ x, y, z, s, ry });
  };
  for (const p of data.props || []) addProp(p[0], p[1], p[2], p[3], p[4] || 1, p[5] ?? random() * 6.28);

  // Automatic dressing along platform edges, kept out of the way of play.
  if (data.autoScatter !== false) {
    for (const p of data.platforms) {
      if (p.oneWay || p.move || p.noScatter || p.ramp || !['grass', 'path'].includes(p.style)) continue;
      const [x0, , z0, x1, y1, z1] = p.b;
      const zone = zones.find((z) => pointInBox((x0 + x1) / 2, y1 + 0.5, (z0 + z1) / 2, z.box));
      // The camera sweeps low over the last stretch before a sky ride; keep it clear.
      const nearLaunch = (x) => zones.some((z) => z.view === 'rail' && x > z.box.min[0] - 14 && x < z.box.min[0] + 2);
      const sideView = !zone || zone.view === 'side';
      const area = (x1 - x0) * (z1 - z0);
      const n = Math.min(40, Math.floor((area / (sideView ? 3 : 7)) * (theme.scatterDensity ?? 1)));
      for (let i = 0; i < n; i++) {
        const type = theme.scatter[Math.floor(random() * theme.scatter.length)];
        let x = x0 + 0.4 + random() * (x1 - x0 - 0.8);
        let z;
        if (sideView) {
          // Behind the running lane (big things) or at the very front edge (small things).
          const big = type !== 'flower' && type !== 'tulip';
          z = big ? z0 + 0.3 + random() * Math.max(0.2, Math.min(1.2, -1.4 - z0)) : (random() < 0.5 ? z1 - 0.3 : z0 + 0.4 + random() * 0.8);
          if (big && z > -1.3) continue;
          if (!big && z > 0 && random() < 0.6) continue;
        } else {
          // 3D areas: hug the edges, but keep the entrance clear for the camera.
          const edge = random() < 0.5;
          z = edge ? (random() < 0.5 ? z0 + 0.5 : z1 - 0.5) : z0 + 0.5 + random() * (z1 - z0 - 1);
          if (!edge) x = random() < 0.5 ? x0 + 0.5 : x1 - 0.5;
          if (type === 'tree' && random() < 0.5) continue;
          if (zone && x - zone.box.min[0] < 7) continue;
          // Roads you run down stay clear of anything tall enough to block the camera.
          if (zone && (zone.view === 'chase' || zone.view === 'rail') && !['flower', 'tulip', 'mushroom', 'rock', 'trafficCone'].includes(type)) continue;
        }
        const s = type === 'tree' ? 0.8 + random() * 0.5 : 0.8 + random() * 0.5;
        if (nearLaunch(x)) continue;
        addProp(type, x, y1, z, s);
      }
    }
  }
  // Clouds and distant hills frame every view (but not out in space).
  const [cx, , cz] = data.center || [150, 0, 0];
  const span = data.span || 220;
  for (let i = 0; i < (data.space || data.noClouds ? 0 : 26); i++) addProp('cloud', cx + (random() - 0.5) * span * 1.4, 22 + random() * 18, cz + (random() - 0.5) * span, 1.5 + random() * 2.5, random() * 6);
  for (let i = 0; i < (data.space ? 0 : 22); i++) {
    const a = (i / 22) * Math.PI * 2;
    addProp(theme.snow ? 'snowHill' : 'hill', cx + Math.cos(a) * span * 0.9, waterY, cz + Math.sin(a) * span * 0.7, 18 + random() * 22, 0);
  }
  for (const [type, items] of scatter) {
    const big = type === 'cloud' || type === 'hill' || type === 'snowHill';
    const tiny = type === 'flower' || type === 'tulip' || type === 'mushroom';
    group.add(instancedProps(type, items, { outline: !big && !tiny, shadows: !big && !tiny }));
  }

  // ---- Enemy spawns are handled by the game, but expose them here ---------------------------
  const level = {
    data, theme, group, solids, movers, hazards, zones, crayons, sparkles, sparkleMesh, hearts, checkpoints, exit, signs, water, pickups,
    killY: data.killY ?? waterY - 2, // (a level with a subway under its streets sets its own)
    sky,
    time: 0,
    zoneAt(x, y, z) {
      let best = null;
      for (const zn of zones) if (pointInBox(x, y, z, zn.box) && (!best || zn.priority > (best.priority || 0))) best = zn;
      return best;
    },
    update(dt) {
      this.time += dt;
      const t = this.time;
      for (const mv of movers) {
        const off = Math.sin(t * mv.speed + mv.phase) * mv.range;
        const ax = { x: 0, y: 1, z: 2 }[mv.axis];
        const prev = mv.solid.min[ax];
        mv.solid.min[ax] = mv.base[ax] + off;
        mv.solid.max[ax] = mv.baseMax[ax] + off;
        mv.dx = ax === 0 ? mv.solid.min[0] - prev : 0;
        mv.dy = ax === 1 ? mv.solid.min[1] - prev : 0;
        mv.dz = ax === 2 ? mv.solid.min[2] - prev : 0;
        mv.solid.delta = [mv.dx, mv.dy, mv.dz];
        mv.group.position.set(mv.solid.min[0] - mv.base[0], mv.solid.min[1] - mv.base[1], mv.solid.min[2] - mv.base[2]);
      }
      for (const c of crayons) {
        if (c.taken) continue;
        c.mesh.rotation.y = t * 1.6;
        c.mesh.position.y = c.y + Math.sin(t * 2.2 + c.x) * 0.15;
      }
      for (const p of pickups) {
        if (p.taken) continue;
        p.mesh.position.y = p.y + Math.sin(t * 2 + p.x) * 0.15;
        p.inner.rotation.y = t * 1.5;
      }
      for (const h of hearts) {
        if (h.taken) continue;
        h.mesh.rotation.y = t * 2;
        h.mesh.position.y = h.y + Math.sin(t * 3 + h.x) * 0.12;
      }
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
      for (const sp of sparkles) {
        if (sp.taken && sp.scale > 0) sp.scale = Math.max(0, sp.scale - dt * 6);
        const sc = sp.taken ? sp.scale : 1;
        q.setFromEuler(e.set(0, t * 2.5 + sp.i * 0.4, 0));
        m.compose(p.set(sp.x, sp.y + Math.sin(t * 3 + sp.i) * 0.08 + (sp.taken ? (1 - sc) * 1.2 : 0), sp.z), q, s.setScalar(sc));
        sparkleMesh.setMatrixAt(sp.i, m);
      }
      sparkleMesh.instanceMatrix.needsUpdate = true;
      for (const cp of checkpoints) {
        const pos = cp.flag.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i) + 0.6;
          pos.setZ(i, Math.sin(t * 5 + x * 3) * 0.12 * x);
        }
        pos.needsUpdate = true;
      }
      water.material.map.offset.set(t * 0.01, t * 0.006);
      for (const [i, a] of arrows.entries()) a.scale.setScalar(1 + Math.sin(t * 4 - i * 0.7) * 0.08);
    },
  };
  return level;
}
