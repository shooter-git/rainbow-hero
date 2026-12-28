// Power suit moves: each suit's own attack, with its own effects, sounds and hero animation.
// Ninja: three-hit katana combo. Mech: arm cannon. Wizard: magic circle + homing stars.
// Dragon: fire breath. Pirate: a pop-up cannon. Donut: flung donuts. Super: eye lasers.
// Smash: leap and ground pound. Disco: mirror-ball light show. Chicken: a flock of chickens.
// Knight: lance charge. Chef: soup splash. Snow: freezing snowballs. Bee: stinger dash.
// Phoenix: fire feathers. Boxer: jab, jab, uppercut.
import { THREE, toon, toonGradient, withOutline, sparkleTexture, INK } from '../engine/gfx.js';
import { forwardOf, clamp } from '../core/math.js';
import { floorHeight, overlaps } from '../core/physics.js';
import { makeMergedModel, hasModel } from '../engine/models.js';
import { makeTumbleweed } from './tumbleweed.js';

const RAINBOW = ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'];
// Screen flash colour for each suit's super move, and its name for the tips.
const SUPER_TINT = { bucees: '#fff0b0', artist: '#ffd6f0', cowboy: '#ffe3b0', magician: '#e6d6ff', rocker: '#ffd0e0', shark: '#bfe6ff', snow: '#dff6ff', dragon: '#ffb37a', phoenix: '#ffc27a', wizard: '#e7c6ff', mech: '#b8f6ff', pirate: '#ffe0a0', bee: '#fff2a0', flock: '#ffffff', knight: '#fff2b0', chef: '#ffd9a0', donut: '#ffd0ea', super: '#ffb0c0', smash: '#c8ffc0', disco: '#ffd0f0', ninja: '#c8f8ff', boxer: '#ffd0c0' };
export const SUPER_NAMES = { bucees: 'Buc-ee Bonanza', artist: 'Masterpiece', cowboy: 'Rodeo Roundup', magician: 'Ta-Da', rocker: 'Encore', shark: 'Feeding Frenzy', snow: 'Blizzard', dragon: 'Inferno', phoenix: 'Firebird', wizard: 'Starfall', ninja: 'Blade Storm', mech: 'Missile Barrage', pirate: 'Cannon Barrage', bee: 'Swarm', flock: 'Stampede', knight: 'Shield Nova', chef: 'Soup Wave', donut: 'Donut Tornado', super: 'Heat Vision', smash: 'Earthquake', disco: 'Dance Party', boxer: 'Punch Flurry' };
// Each suit's own colour and its comic words for landing a hit.
const ACCENT = { bucees: '#ffd23f', ninja: '#5fe8ff', mech: '#39d7ff', wizard: '#c77dff', dragon: '#ff8a1c', pirate: '#ffc72c', donut: '#ff7cc8', super: '#ff2d55', smash: '#62d66b', disco: '#ff6fae', flock: '#ff4d4d', knight: '#ffc72c', chef: '#f4a13a', snow: '#7fd6ff', bee: '#ffd23f', phoenix: '#ff5a1f', boxer: '#ff3b3b', artist: '#ff6fae', cowboy: '#e0a860', magician: '#b76ef0', rocker: '#ff4fa0', shark: '#4aa8ff' };
const HIT_WORDS = { bucees: ['CRUNCH!', 'SQUEAK!', 'YEEHAW!'], ninja: ['SLICE!', 'SHING!', 'HI-YA!'], mech: ['ZZAP!', 'KA-BLAM!', 'BZZT!'], wizard: ['ZAP!', 'POOF!', 'ZING!'], dragon: ['FWOOSH!', 'SIZZLE!', 'ROAR!'], pirate: ['KA-BOOM!', 'ARRR!', 'BOOM!'], donut: ['SPLAT!', 'YUM!', 'BOINK!'], super: ['ZAAP!', 'POW!', 'WHOOSH!'], smash: ['SMASH!', 'CRUNCH!', 'KA-THUD!'], disco: ['GROOVY!', 'BOOGIE!', 'FUNKY!'], flock: ['BAWK!', 'PECK!', 'CLUCK!'], knight: ['CLANG!', 'HUZZAH!', 'CLONK!'], chef: ['SIZZLE!', 'SPLOSH!', 'YUM!'], snow: ['BRRR!', 'FREEZE!', 'CHILL!'], bee: ['BZZT!', 'STING!', 'BUZZ!'], phoenix: ['FWOOSH!', 'BLAZE!', 'SCORCH!'], boxer: ['BAM!', 'POW!', 'WHAM!'], artist: ['SPLAT!', 'DAB!', 'SPLOTCH!'], cowboy: ['YEEHAW!', 'THWACK!', 'WHIP!'], magician: ['POOF!', 'TA-DA!', 'ABRACADABRA!'], rocker: ['TWANG!', 'ROCK!', 'WAILING!'], shark: ['CHOMP!', 'SPLASH!', 'GULP!'] };
const rightOf = (yaw) => ({ x: Math.sin(yaw), z: Math.cos(yaw) });
const easeOut = (p) => 1 - (1 - p) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;

// ---- Shapes --------------------------------------------------------------------------------

// A crescent blade trail in the XY plane, centred on +X: thick in the middle, pointed ends.
// sx/sy stretch it into a long swoosh.
function crescentGeometry(arc, R, W, seg = 28, flip = false, sx = 1, sy = 1) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const u = flip ? 1 - i / seg : i / seg;
    const a = -arc / 2 + u * arc;
    const w = W * Math.sin(Math.PI * u) ** 0.7;
    pos.push(Math.cos(a) * R * sx, Math.sin(a) * R * sy, 0, Math.cos(a) * (R - w) * sx, Math.sin(a) * (R - w) * sy, 0);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function starShape(outer, inner, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i <= n * 2; i++) {
    const a = Math.PI / 2 + (i / (n * 2)) * Math.PI * 2, r = i % 2 ? inner : outer;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}

const geoCache = new Map();
const cached = (key, make) => { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); };
const glowSprite = (color, size, opacity = 0.9, additive = true) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkleTexture(), color, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.setScalar(size);
  return s;
};
const fadeMat = (color, opacity = 1, additive = false) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide,
  blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
});

// A plush Buc-ee to throw (the mascot model, small; centred on its middle so it tumbles nicely).
function plushMesh() {
  const g = new THREE.Group();
  if (hasModel('buc_beaver')) { const m = makeMergedModel('buc_beaver'); m.scale.setScalar(0.42); m.position.y = -0.47; g.add(m); }
  else g.add(withOutline(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), toon('#9a6234')), 0.02));
  return g;
}

// A wrapped Christmas present with a ribbon and a bow.
function presentMesh(i) {
  const g = new THREE.Group(), col = ['#e3262a', '#3fb04a', '#4aa8ff', '#b76ef0'][i % 4], rib = i % 2 ? '#ffd23f' : '#ffffff';
  const box = withOutline(new THREE.Mesh(cached('presentBox', () => new THREE.BoxGeometry(0.8, 0.7, 0.8)), toon(col)), 0.03);
  box.position.y = 0.35; g.add(box);
  for (const r of [0, Math.PI / 2]) { const band = new THREE.Mesh(cached('presentBand', () => new THREE.BoxGeometry(0.82, 0.72, 0.14)), toon(rib)); band.position.y = 0.35; band.rotation.y = r; g.add(band); }
  for (const s of [-1, 1]) { const loop = withOutline(new THREE.Mesh(cached('presentBow', () => new THREE.TorusGeometry(0.13, 0.05, 6, 12)), toon(rib)), 0.02); loop.position.set(s * 0.12, 0.78, 0); loop.rotation.y = Math.PI / 2; loop.rotation.x = s * 0.5; g.add(loop); }
  return g;
}

// ---- Props the hero holds ---------------------------------------------------------------------

// A toy katana. The grip is at the origin and the blade points up +Y.
export function makeKatana() {
  const g = new THREE.Group();
  g.name = 'katana';
  // A gently curved blade: the cutting edge on the outside of the curve (+x), the back (-x)
  // curving away toward the tip, which is cut at a slant.
  const bend = (y) => -0.07 * y * y;
  const shape = new THREE.Shape();
  shape.moveTo(-0.028, 0);
  shape.lineTo(0.028, 0);
  for (let i = 1; i <= 8; i++) { const y = i * 0.115; shape.lineTo(bend(y) + 0.028 - (i === 8 ? 0.012 : 0), y); }
  shape.lineTo(bend(1.05) - 0.028, 1.06);
  for (let i = 8; i >= 1; i--) { const y = i * 0.115; shape.lineTo(bend(y) - 0.028, y); }
  shape.lineTo(-0.028, 0);
  const bladeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false });
  bladeGeo.translate(0, 0.05, -0.015);
  const blade = withOutline(new THREE.Mesh(bladeGeo, toon('#eaf6ff', { emissive: '#7fe3f5', emissiveIntensity: 0.35 })), 0.012);
  const guard = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 14), toon('#ffc72c')), 0.012);
  guard.position.y = 0.04;
  const grip = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 8), toon('#ff3b5c')), 0.012);
  grip.position.y = -0.09;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), toon(INK));
  cap.position.y = -0.22;
  g.add(blade, guard, grip, cap);
  g.userData.tip = new THREE.Vector3(0, 1.05, 0);
  return g;
}

// A chunky toy arm cannon that sits over the forearm. The muzzle points down -Y (along the arm).
export function makeArmCannon() {
  const g = new THREE.Group();
  g.name = 'armCannon';
  const body = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.44, 14), toon('#ff9f1c')), 0.02);
  body.position.y = -0.36;
  const band = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.07, 14), toon('#3d8bff')), 0.015);
  band.position.y = -0.26;
  const muzzle = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 14), toon('#8a93a6')), 0.015);
  muzzle.position.y = -0.62;
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.075, 14), new THREE.MeshBasicMaterial({ color: '#8ff4ff' }));
  core.rotation.x = Math.PI / 2;
  core.position.y = -0.675;
  const glow = glowSprite('#7fe3f5', 0.35, 0.7);
  glow.position.y = -0.7;
  g.add(body, band, muzzle, core, glow);
  g.userData.glow = glow;
  return g;
}

// ---- Shot models (all point along +X) -----------------------------------------------------------

function plasmaMesh() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(cached('plasmaCore', () => new THREE.SphereGeometry(0.2, 14, 10)), new THREE.MeshBasicMaterial({ color: '#ffffff' })));
  const shell = new THREE.Mesh(cached('plasmaShell', () => new THREE.SphereGeometry(0.34, 16, 12)), fadeMat('#39d7ff', 0.55, true));
  g.add(shell);
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(cached('plasmaRing', () => new THREE.TorusGeometry(0.42, 0.03, 6, 24)), fadeMat('#b8f6ff', 0.9, true));
    ring.rotation.set(i ? 1.2 : 0.3, i ? 0.4 : 1.3, 0);
    ring.userData.spinRing = i ? 9 : -12;
    g.add(ring);
  }
  g.add(glowSprite('#39d7ff', 1.6, 0.8));
  return g;
}

function magicStarMesh() {
  const g = new THREE.Group();
  const geo = cached('magicStar', () => {
    const e = new THREE.ExtrudeGeometry(starShape(0.32, 0.14), { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
    e.translate(0, 0, -0.05);
    e.rotateY(Math.PI / 2);
    return e;
  });
  g.add(withOutline(new THREE.Mesh(geo, toon('#ffdf3d', { emissive: '#ffb800', emissiveIntensity: 0.5 })), 0.025));
  g.add(glowSprite('#c77dff', 1.5, 0.85));
  g.userData.tumble = true;
  return g;
}

function cannonballMesh() {
  const g = new THREE.Group();
  g.add(withOutline(new THREE.Mesh(cached('ball', () => new THREE.SphereGeometry(0.2, 14, 10)), toon('#3a3f4a')), 0.025));
  const shine = new THREE.Mesh(cached('shine', () => new THREE.SphereGeometry(0.05, 8, 6)), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  shine.position.set(0.08, 0.12, 0.08);
  const fuse = glowSprite('#ffa53a', 0.45, 1);
  fuse.position.set(-0.12, 0.18, 0);
  g.add(shine, fuse);
  return g;
}

const DONUT_FROST = ['#ff7cc8', '#8fd3ff', '#ffe066', '#b46bcb', '#ffffff'];
function donutMesh() {
  const g = new THREE.Group();
  const d = new THREE.Group();
  d.add(withOutline(new THREE.Mesh(cached('dough', () => new THREE.TorusGeometry(0.2, 0.1, 10, 20)), toon('#d9954a')), 0.02));
  const frost = new THREE.Mesh(cached('frost', () => {
    const t = new THREE.TorusGeometry(0.2, 0.085, 8, 20, Math.PI * 2);
    t.scale(1, 1, 0.6);
    t.translate(0, 0, 0.045);
    return t;
  }), toon(DONUT_FROST[Math.floor(Math.random() * DONUT_FROST.length)]));
  d.add(frost);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + Math.random() * 0.4;
    const sp = new THREE.Mesh(cached('sprinkle', () => new THREE.BoxGeometry(0.06, 0.018, 0.018)), toon(RAINBOW[i % 6]));
    sp.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.11);
    sp.rotation.z = Math.random() * Math.PI;
    d.add(sp);
  }
  d.rotation.x = 0.4; // a wheel, tipped a little so the frosting shows as it rolls
  g.add(d);
  return g;
}

function snowballMesh() {
  const g = new THREE.Group();
  g.add(withOutline(new THREE.Mesh(cached('snow', () => new THREE.IcosahedronGeometry(0.2, 1)), toon('#ffffff')), 0.02));
  g.add(glowSprite('#bfefff', 0.55, 0.35));
  return g;
}

function soupMesh() {
  const g = new THREE.Group();
  const blob = withOutline(new THREE.Mesh(cached('soup', () => new THREE.SphereGeometry(0.24, 14, 10)), toon('#f4a13a')), 0.02);
  blob.scale.set(1.2, 0.85, 1);
  g.add(blob);
  const bits = [['#62d66b', 0.07], ['#ff7a3a', 0.06], ['#fff1c9', 0.06]];
  bits.forEach(([c, s], i) => {
    const b = new THREE.Mesh(cached(`bit${i}`, () => new THREE.BoxGeometry(s, s, s)), toon(c));
    const a = i * 2.1;
    b.position.set(Math.cos(a) * 0.2, 0.12, Math.sin(a) * 0.2);
    b.rotation.set(a, a * 2, 0);
    g.add(b);
  });
  return g;
}

function stingerMesh() {
  const g = new THREE.Group();
  const tip = withOutline(new THREE.Mesh(cached('sting', () => { const c = new THREE.ConeGeometry(0.07, 0.36, 10); c.rotateZ(-Math.PI / 2); c.translate(0.18, 0, 0); return c; }), toon(INK)), 0.012);
  const band1 = new THREE.Mesh(cached('stingBand', () => { const c = new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10); c.rotateZ(Math.PI / 2); return c; }), toon('#ffd23f'));
  const band2 = band1.clone();
  band2.material = toon(INK);
  band2.position.x = -0.08;
  const band3 = band1.clone();
  band3.position.x = -0.16;
  g.add(tip, band1, band2, band3, glowSprite('#ffe14d', 0.7, 0.7));
  return g;
}

function gloveMesh() {
  const g = new THREE.Group();
  const fist = withOutline(new THREE.Mesh(cached('gloveFist', () => new THREE.SphereGeometry(0.28, 14, 10)), toon('#e8453c')), 0.025);
  fist.scale.set(1.15, 0.95, 1);
  const thumb = withOutline(new THREE.Mesh(cached('gloveThumb', () => new THREE.SphereGeometry(0.11, 10, 8)), toon('#e8453c')), 0.02);
  thumb.position.set(0.05, 0.05, 0.25);
  const cuff = withOutline(new THREE.Mesh(cached('gloveCuff', () => { const c = new THREE.CylinderGeometry(0.2, 0.22, 0.2, 14); c.rotateZ(Math.PI / 2); return c; }), toon('#ffffff')), 0.02);
  cuff.position.x = -0.3;
  const trail = new THREE.Mesh(cached('gloveTrail', () => { const b = new THREE.BoxGeometry(1.2, 0.05, 0.05); b.translate(-0.9, 0, 0); return b; }), fadeMat('#ffffff', 0.8));
  const t2 = trail.clone(); t2.position.y = 0.18; const t3 = trail.clone(); t3.position.y = -0.18;
  g.add(fist, thumb, cuff, trail, t2, t3);
  return g;
}

// ---- Pack 2 shapes -----------------------------------------------------------------------------

// A playing card lying flat (spins like a thrown card).
const SUITS = [['♥', '#e8453c'], ['♠', '#2a2f36'], ['♦', '#e8453c'], ['♣', '#2a2f36']];
// facing: a card that always faces the camera and spins in place (for cameras behind him, where
// a flat card is only ever seen edge-on).
function cardMesh(facing = false) {
  const [sym, col] = SUITS[Math.floor(Math.random() * 4)];
  const tex = canvasTex(`card:${sym}`, 128, (g) => {
    g.fillStyle = '#ffffff'; g.strokeStyle = '#2a2f36'; g.lineWidth = 8;
    g.beginPath(); g.roundRect(22, 6, 84, 116, 12); g.fill(); g.stroke();
    g.fillStyle = col; g.font = '700 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(sym, 64, 68);
    g.font = '700 22px sans-serif'; g.fillText(sym, 40, 26);
  });
  const g = new THREE.Group();
  if (facing) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.3 }));
    sp.scale.setScalar(1.05);
    sp.material.rotation = Math.random() * 6;
    g.add(sp, glowSprite('#b76ef0', 0.5, 0.25));
    g.userData.spriteSpin = sp;
    return g;
  }
  // Tipped up 45 degrees so it shows from the side as well as from above while it spins.
  const m = new THREE.Mesh(cached('cardPlane', () => { const p = new THREE.PlaneGeometry(0.5, 0.7); p.rotateX(-Math.PI / 4); return p; }), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
  g.add(m, glowSprite('#e6d6ff', 0.6, 0.5));
  return g;
}

// A music note sprite.
function noteTexture(sym) {
  return canvasTex(`note:${sym}`, 64, (g) => {
    g.font = '900 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = '#2a2f36'; g.strokeText(sym, 32, 34);
    g.fillStyle = '#ffffff'; g.fillText(sym, 32, 34);
  });
}
function noteSprite(color) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTexture(Math.random() < 0.5 ? '♪' : '♫'), color, transparent: true, depthWrite: false }));
  s.scale.setScalar(0.5);
  return s;
}

// A sound wave: a glowing ring standing up, facing the way it travels (+X).
function soundRingMesh() {
  const g = new THREE.Group();
  const ring = withOutline(new THREE.Mesh(cached('soundRing', () => { const t = new THREE.TorusGeometry(0.45, 0.07, 6, 28); t.rotateY(Math.PI / 2); return t; }), toon('#ff6fae', { emissive: '#ff6fae', emissiveIntensity: 0.4 })), 0.02);
  const inner = withOutline(new THREE.Mesh(cached('soundRing2', () => { const t = new THREE.TorusGeometry(0.28, 0.05, 6, 24); t.rotateY(Math.PI / 2); return t; }), toon('#ffe14d', { emissive: '#ffe14d', emissiveIntensity: 0.4 })), 0.02);
  inner.position.x = -0.15;
  g.add(ring, inner);
  return g;
}

// A paint splat decal for the ground.
function splatTexture() {
  return canvasTex('splat', 128, (g) => {
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 36 : 52 + Math.sin(i * 7) * 8; if (i) g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); else g.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
    g.fill();
    for (let i = 0; i < 6; i++) { const a = i * 1.1; g.beginPath(); g.arc(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58, 6, 0, Math.PI * 2); g.fill(); }
  });
}

// A leaping cartoon shark (points +X).
function sharkMesh() {
  const g = new THREE.Group();
  const grey = toon('#7f95ad'), white = toon('#f3f6fa');
  const body = withOutline(new THREE.Mesh(cached('sharkBody', () => new THREE.SphereGeometry(0.4, 14, 10)), grey), 0.03);
  body.scale.set(2.1, 0.8, 0.8);
  const belly = new THREE.Mesh(cached('sharkBelly', () => new THREE.SphereGeometry(0.36, 12, 8)), white);
  belly.scale.set(1.9, 0.6, 0.72); belly.position.set(0.05, -0.1, 0);
  const fin = withOutline(new THREE.Mesh(cached('sharkFin', () => { const c = new THREE.ConeGeometry(0.2, 0.5, 4); c.scale(1, 1, 0.3); return c; }), grey), 0.02);
  fin.position.set(-0.05, 0.42, 0); fin.rotation.z = 0.35;
  const tail = withOutline(new THREE.Mesh(cached('sharkTail', () => { const c = new THREE.ConeGeometry(0.28, 0.5, 4); c.scale(1, 1, 0.25); c.rotateZ(Math.PI / 2); return c; }), grey), 0.02);
  tail.position.set(-0.95, 0.05, 0);
  const eye = new THREE.Mesh(cached('sharkEye', () => new THREE.SphereGeometry(0.06, 8, 6)), toon(INK));
  const eye2 = eye.clone();
  eye.position.set(0.6, 0.12, 0.22); eye2.position.set(0.6, 0.12, -0.22);
  const teeth = new THREE.Mesh(cached('sharkTeeth', () => { const c = new THREE.ConeGeometry(0.2, 0.12, 12, 1, true); c.rotateZ(-Math.PI / 2); return c; }), white);
  teeth.position.set(0.78, -0.08, 0);
  g.add(body, belly, fin, tail, eye, eye2, teeth);
  return g;
}

// Shark jaws bursting up out of the ground: two jaw halves that snap shut.
function jawsMesh() {
  const g = new THREE.Group();
  const grey = toon('#7f95ad'), white = toon('#ffffff'), red = toon('#c7362a');
  for (const s of [1, -1]) {
    const half = new THREE.Group();
    const jaw = withOutline(new THREE.Mesh(cached('jawHalf', () => { const c = new THREE.SphereGeometry(0.45, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); c.scale(1, 0.8, 1); return c; }), grey), 0.03);
    const mouth = new THREE.Mesh(cached('jawMouth', () => { const c = new THREE.CircleGeometry(0.4, 16); c.rotateX(-Math.PI / 2); return c; }), red);
    mouth.position.y = 0.01;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, t = new THREE.Mesh(cached('tooth', () => new THREE.ConeGeometry(0.06, 0.16, 4)), white);
      t.position.set(Math.cos(a) * 0.36, 0.06, Math.sin(a) * 0.36); t.rotation.x = Math.PI;
      half.add(t);
    }
    half.add(jaw, mouth);
    half.rotation.z = s > 0 ? 0 : Math.PI;
    half.userData.s = s;
    g.add(half);
  }
  return g;
}

// A white dove (points +X).
function doveMesh() {
  const g = new THREE.Group();
  const w = toon('#ffffff');
  const body = withOutline(new THREE.Mesh(cached('doveBody', () => new THREE.SphereGeometry(0.16, 10, 8)), w), 0.02);
  body.scale.set(1.6, 0.9, 0.9);
  const head = withOutline(new THREE.Mesh(cached('doveHead', () => new THREE.SphereGeometry(0.09, 8, 6)), w), 0.02);
  head.position.set(0.24, 0.1, 0);
  const beak = new THREE.Mesh(cached('doveBeak', () => { const c = new THREE.ConeGeometry(0.03, 0.08, 6); c.rotateZ(-Math.PI / 2); return c; }), toon('#ffa53a'));
  beak.position.set(0.34, 0.09, 0);
  g.add(body, head, beak);
  for (const s of [1, -1]) {
    const wing = withOutline(new THREE.Mesh(cached('doveWing', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.1, 0.35, -0.12, 0.42); sh.quadraticCurveTo(-0.1, 0.15, -0.2, 0); sh.lineTo(0, 0); const e = new THREE.ShapeGeometry(sh); e.rotateX(-Math.PI / 2); return e; }), new THREE.MeshToonMaterial({ color: '#ffffff', side: THREE.DoubleSide })), 0.015);
    wing.scale.z = s;
    wing.userData.s = s;
    g.add(wing);
  }
  g.userData.wings = g.children.filter((c) => c.userData.s);
  return g;
}

// A big speaker cabinet (front faces +X).
function speakerMesh() {
  const g = new THREE.Group();
  const box = withOutline(new THREE.Mesh(cached('speakerBox', () => new THREE.BoxGeometry(0.9, 1.5, 0.9)), toon('#2a2833')), 0.03);
  box.position.y = 0.75;
  g.add(box);
  for (const [y, r] of [[1.1, 0.24], [0.45, 0.34]]) {
    const cone = new THREE.Mesh(cached(`spk${r}`, () => { const c = new THREE.CylinderGeometry(r, r * 0.4, 0.1, 18); c.rotateZ(-Math.PI / 2); return c; }), toon('#8a93a6'));
    cone.position.set(0.47, y, 0);
    const rim = new THREE.Mesh(cached(`spkRim${r}`, () => { const t = new THREE.TorusGeometry(r, 0.035, 6, 20); t.rotateY(Math.PI / 2); return t; }), toon('#ffc72c'));
    rim.position.set(0.48, y, 0);
    cone.userData.woof = true;
    g.add(cone, rim);
  }
  return g;
}

function missileMesh() {
  const g = new THREE.Group();
  const body = withOutline(new THREE.Mesh(cached('missile', () => { const c = new THREE.CylinderGeometry(0.09, 0.09, 0.55, 10); c.rotateZ(-Math.PI / 2); return c; }), toon('#ff9f1c')), 0.015);
  const nose = withOutline(new THREE.Mesh(cached('missileNose', () => { const c = new THREE.ConeGeometry(0.09, 0.2, 10); c.rotateZ(-Math.PI / 2); c.translate(0.37, 0, 0); return c; }), toon('#e8453c')), 0.015);
  const fin = new THREE.Mesh(cached('missileFin', () => new THREE.BoxGeometry(0.14, 0.3, 0.02)), toon('#3d8bff'));
  fin.position.x = -0.22;
  const fin2 = fin.clone(); fin2.rotation.x = Math.PI / 2;
  g.add(body, nose, fin, fin2, glowSprite('#ffa53a', 0.6, 0.9));
  g.children[4].position.x = -0.35;
  // lookAt turns +z toward the target; turn the +x-pointing missile to match.
  const holder = new THREE.Group();
  g.rotation.y = -Math.PI / 2;
  holder.add(g);
  return holder;
}

function featherMesh() {
  const g = new THREE.Group();
  const leaf = (len, w) => {
    const s = new THREE.Shape();
    s.moveTo(-len / 2, 0);
    s.quadraticCurveTo(0, w, len / 2, 0);
    s.quadraticCurveTo(0, -w, -len / 2, 0);
    return new THREE.ShapeGeometry(s, 8);
  };
  const outer = new THREE.Mesh(cached('featherOut', () => leaf(0.8, 0.3)), fadeMat('#ff5a1f', 0.95));
  const inner = new THREE.Mesh(cached('featherIn', () => leaf(0.55, 0.15)), fadeMat('#ffe14d', 1));
  inner.position.set(0.06, 0, 0.01);
  const flat = new THREE.Group();
  flat.add(outer, inner);
  flat.rotation.x = Math.PI / 2; // lie flat, then flutter
  g.add(flat, glowSprite('#ff8a1c', 0.9, 0.45));
  g.userData.flutter = flat;
  return g;
}

// ---- Canvas textures ----------------------------------------------------------------------------
const texCache = new Map();
function canvasTex(key, size, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

// A glowing magic circle: rings, a star, and little rune dots.
function magicCircleTexture() {
  return canvasTex('magicCircle', 256, (g, n) => {
    const c = n / 2;
    g.strokeStyle = '#ffe98a'; g.lineWidth = 6;
    g.beginPath(); g.arc(c, c, 118, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3; g.strokeStyle = '#e2b8ff';
    g.beginPath(); g.arc(c, c, 98, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(c, c, 52, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 5; g.strokeStyle = '#fff6c4';
    g.beginPath();
    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * (Math.PI * 4 / 5); const x = c + Math.cos(a) * 96, y = c + Math.sin(a) * 96; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.arc(c + Math.cos(a) * 108, c + Math.sin(a) * 108, 4, 0, Math.PI * 2); g.fill(); }
  });
}

// A six-armed cartoon snowflake.
function snowflakeTexture() {
  return canvasTex('snowflake', 64, (g) => {
    g.translate(32, 32); g.lineCap = 'round';
    for (const [w, c] of [[7, 'rgba(95,200,255,0.9)'], [3.5, '#ffffff']]) {
      g.strokeStyle = c; g.lineWidth = w;
      for (let i = 0; i < 6; i++) {
        g.save(); g.rotate((i / 6) * Math.PI * 2);
        g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -26); g.moveTo(0, -15); g.lineTo(-7, -21); g.moveTo(0, -15); g.lineTo(7, -21); g.stroke();
        g.restore();
      }
    }
  });
}

// A soft round flame blob with a solid middle.
function flameTexture() {
  return canvasTex('flame', 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 31);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.95)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  });
}

// Ground cracks from a big smash.
function crackTexture() {
  return canvasTex('crack', 256, (g, n) => {
    const c = n / 2;
    g.strokeStyle = 'rgba(42,47,54,0.9)'; g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      let a = (i / 9) * Math.PI * 2 + Math.random() * 0.3, x = c, y = c, r = 0;
      g.lineWidth = 7;
      g.beginPath(); g.moveTo(x, y);
      while (r < 118) { r += 14 + Math.random() * 12; a += (Math.random() - 0.5) * 0.6; x = c + Math.cos(a) * r; y = c + Math.sin(a) * r; g.lineTo(x, y); g.lineWidth = Math.max(2, 7 - r / 22); }
      g.stroke();
    }
    g.fillStyle = 'rgba(42,47,54,0.35)';
    g.beginPath(); g.arc(c, c, 26, 0, Math.PI * 2); g.fill();
  });
}

// Comic-book words ("POW!", "SLICE!") in the game's marker style.
// Wide (2:1) so long words like "DONUT TORNADO!" fit; the font shrinks to fit too.
function wordTexture(text, color) {
  const key = `word:${text}:${color}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d'), cx = 256, cy = 128;
  g.fillStyle = '#ffffff'; g.strokeStyle = '#2a2f36'; g.lineWidth = 7;
  g.beginPath();
  for (let i = 0; i <= 32; i++) { const a = (i / 32) * Math.PI * 2, r = i % 2 ? 0.8 : 1; const x = cx + Math.cos(a) * 246 * r, y = cy + Math.sin(a) * 118 * r; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  g.closePath(); g.fill(); g.stroke();
  let size = 84;
  const font = (px) => `700 ${px}px "Fredoka", "Arial Rounded MT Bold", sans-serif`;
  g.font = font(size);
  while (g.measureText(text).width > 370 && size > 30) g.font = font(size -= 4);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 12; g.strokeStyle = '#2a2f36'; g.strokeText(text, cx, cy + 4);
  g.fillStyle = color; g.fillText(text, cx, cy + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, t);
  return t;
}

// ---- The moves -------------------------------------------------------------------------------

export class SuitMoves {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.fx = [];
    this.timers = [];
    this.puffs = [];
    this.combo = 0;
    this.comboT = 0;
    this.bossT = 0;
    this.followers = new Set();
  }

  // Called by the game after the hero model is posed for this frame.
  afterDraw() {
    if (!this.followers.size) return;
    this.game.heroModel.root.updateMatrixWorld(true); // the head was just posed; make that current
    for (const f of this.followers) f();
  }

  clear() {
    this.game.scene.remove(this.group);
    this.group = new THREE.Group();
    this.game.scene.add(this.group);
    this.fx = []; this.timers = []; this.puffs = []; this.orbs = null; this.followers.clear(); this.cannon = null; this.charge = null; this.pound = null;
    this.combo = 0; this.comboT = 0;
  }

  get hero() { return this.game.hero; }
  later(t, fn) { this.timers.push({ t, fn }); }
  addFx(obj, dur, tick) { this.group.add(obj); this.fx.push({ obj, t: 0, dur, tick }); return obj; }

  // Start a hero animation (third person and first person hands).
  pose(kind, dur, extra = {}) {
    this.hero.move = { kind, t: 0, dur, ...extra };
    this.game.hands.move?.(kind, dur, extra);
  }

  // Frame around the hero: forward, right, chest height.
  frame(yaw) {
    const h = this.hero, f = forwardOf(yaw), r = rightOf(yaw), sc = this.game.powers.scale();
    return { h, f, r, sc, chest: h.y + 1.05 * sc };
  }

  // Where a thrown shot leaves the hand. In first person it starts low and to the right, from
  // the right hand, so it never flashes up right in front of the camera.
  hand(yaw, dist = 0.7, up = 0.3) {
    const { h, f, r, sc, chest } = this.frame(yaw);
    if (this.game.rig.firstPerson > 0.5) return { x: h.x + f.x * (dist + 0.5) + r.x * 0.3, y: h.y + 1.0, z: h.z + f.z * (dist + 0.5) + r.z * 0.3 };
    // Seen from behind, a shot thrown straight ahead hides behind the hero's own body, so it
    // leaves from out beside his throwing hand instead, on the camera's side.
    if (this.behind()) {
      const cam = this.game.camera.getWorldPosition(new THREE.Vector3());
      const side = (cam.x - h.x) * r.x + (cam.z - h.z) * r.z >= 0 ? 1 : -1;
      return { x: h.x + (f.x * dist + r.x * 0.75 * side) * sc, y: chest + up * sc, z: h.z + (f.z * dist + r.z * 0.75 * side) * sc };
    }
    return { x: h.x + f.x * dist * sc, y: chest + up * sc, z: h.z + f.z * dist * sc };
  }

  // Hit every live enemy whose centre passes test(); returns how many were hit.
  strike(test, dmg, { push = 1, dir = null, stun = 0, launch = 0, freeze = 0, once = null, burst = null } = {}) {
    const g = this.game, h = this.hero;
    let n = 0;
    for (const e of g.enemies.list) {
      if (!e.alive || (once && once.has(e))) continue;
      const cy = e.y + e.h / 2;
      if (!test(e.x, cy, e.z, e)) continue;
      once?.add(e);
      if (stun) e.stun = Math.max(e.stun || 0, stun);
      if (freeze) { e.stun = Math.max(e.stun || 0, freeze); e.frozen = freeze; }
      if (launch && e.def?.kind !== 'flyer') e.vy = launch;
      let d = dir;
      if (!d) { const dx = e.x - h.x, dz = e.z - h.z, m = Math.hypot(dx, dz) || 1; d = { x: dx / m, z: dz / m }; }
      if (burst) this.game.particles.burst(e.x, cy, e.z, 10, burst, 5);
      if (g.enemies.hit(e, dmg, { x: d.x * push, z: d.z * push })) { g.dropSparkles(e); if (this.superT > 0) this.chaos(e, d, true); }
      else if (this.superT > 0) this.chaos(e, d, false);
      n++;
    }
    return n;
  }

  // Bosses and switch targets, at most a few times a second for rapid attacks.
  strikeBoss(x, y, z, dmg, radius, rate = 0) {
    if (rate && this.bossT > 0) return false;
    const hit = this.game.mech.shotHits({ x, y, z, dmg, radius });
    if (hit && rate) this.bossT = rate;
    return hit;
  }

  // Wipe enemy shots that pass test().
  deflect(test, color = '#7fe3f5') {
    for (const s of this.game.mech.hostile) {
      if (s.life > 0 && test(s.x, s.y, s.z)) { s.life = 0; this.game.particles.burst(s.x, s.y, s.z, 8, [color, '#ffffff'], 4); }
    }
  }

  // Local-frame test: forward distance, sideways distance and height from the hero's chest.
  box(yaw, fwd0, fwd1, side, up0, up1, sc = 1) {
    const h = this.hero, f = forwardOf(yaw), r = rightOf(yaw), cy = h.y + 1.0 * sc;
    const lane = this.game.rig.view === 'side';
    return (x, y, z) => {
      const dx = x - h.x, dz = z - h.z;
      const fd = dx * f.x + dz * f.z, sd = dx * r.x + dz * r.z, dy = y - cy;
      return fd > fwd0 * sc && fd < fwd1 * sc && Math.abs(sd) < (lane ? side + 0.6 : side) * sc && dy > up0 * sc && dy < up1 * sc;
    };
  }

  // Fire a suit shot through the toy engine. Seen from behind the hero (over the shoulder, chase,
  // top-down), shots are made bigger so they're still easy to follow as they fly away.
  shoot(def, o, yaw, target) {
    return this.game.arsenal.fire({ ...def, size: (def.size || 1) * (this.behind() ? 1.45 : 1) }, o, yaw, target, { quiet: true });
  }

  behind() { return this.game.rig.firstPerson < 0.5 && ['shoulder', 'chase', 'iso', 'top', 'rail'].includes(this.game.rig.view); }

  // Main entry: the suit's attack. Returns the cooldown before the next one.
  attack(id, o, yaw, target) {
    const fn = this[`move_${id}`];
    if (!fn) return 0;
    // For a moment after a suit attack, its hits land with extra punch (see onHit).
    this.juiceT = 1.4; this.juiceId = id;
    const cd = fn.call(this, o, yaw, target);
    this.flair(id, o, yaw);
    return cd;
  }

  // Every hit from a suit attack lands with a bit of drama: time catches for a split second, an
  // impact star pops, the scribble squashes flat and springs back, now and then a comic word
  // (in the suit's own style), and a knocked-out one goes flying and pops into confetti.
  onHit(e, ko, from) {
    if (!(this.juiceT > 0) || this.superT > 0) return; // (super moves have their own chaos)
    const g = this.game, id = this.juiceId, y = e.y + e.h * 0.6, col = ACCENT[id] || '#ffe14d';
    if (!(this.stopT > 0)) { g.slowMo?.(0.07, 0.08); this.stopT = 0.22; }
    // (smaller when it's right in front of the camera, so it doesn't fill the screen)
    const near = Math.min(1, (g.camera.position.distanceTo(new THREE.Vector3(e.x, y, e.z)) - 2) / 5);
    if (near > 0.15) { this.star(e.x, y, e.z, (ko ? 1.7 : 1.2) * near, col); this.ring(e.x, y, e.z, (ko ? 1.6 : 1.1) * near, col, 0.22); }
    e.squash = 1;
    g.rig.shake(ko ? 0.14 : 0.07);
    const side = g.rig.view === 'side';
    if (ko) {
      const d = from && Math.hypot(from.x, from.z) > 0.01 ? { x: from.x / Math.hypot(from.x, from.z), z: from.z / Math.hypot(from.x, from.z) } : { x: e.x - this.hero.x, z: e.z - this.hero.z };
      const m = Math.hypot(d.x, d.z) || 1;
      e.fling = { vx: d.x / m * (4 + Math.random() * 3), vy: 7 + Math.random() * 3, vz: side ? 0 : d.z / m * (4 + Math.random() * 3), spin: [(Math.random() - 0.5) * 16, (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 8), (Math.random() - 0.5) * 8] };
    }
    const words = HIT_WORDS[id] || ['POW!', 'BAM!'];
    if (!(this.hitWordT > 0) && (ko || Math.random() < 0.4) && g.camera.position.distanceTo(new THREE.Vector3(e.x, e.y, e.z)) > 8) {
      const save = this.wordT; this.wordT = 0; this.wordScale = 0.7;
      this.word(words[Math.floor(Math.random() * words.length)], e.x, e.y + e.h + 0.6, e.z, col);
      this.wordT = save; this.wordScale = 1; this.hitWordT = 0.7;
    }
  }

  // A signature flourish as each suit's attack goes off (on top of the attack's own effect).
  flair(id, o, yaw) {
    const g = this.game, h = this.hero, f = forwardOf(yaw), gy = this.groundY(), P = g.particles, rnd = (a) => (Math.random() - 0.5) * a;
    const fire = ['#fff8c2', '#ffd23f', '#ff8a1c', '#ff4b2b'];
    // In first person the hand is right by the camera: flourishes go off a little way ahead.
    if (this.fp()) o = { x: o.x + f.x * 2.2, y: o.y - 0.2, z: o.z + f.z * 2.2 };
    switch (id) {
      case 'ninja': // speed lines streaking behind him, and a swirl of leaves
        for (let i = 0; i < 4; i++) { const ln = new THREE.Mesh(cached('speedLine', () => new THREE.PlaneGeometry(1.6, 0.05)), fadeMat('#ffffff', 0.8)); ln.position.set(h.x - f.x * (0.8 + i * 0.3), h.y + 0.5 + i * 0.35, h.z - f.z * (0.8 + i * 0.3)); ln.rotation.y = -yaw; this.addFx(ln, 0.25, (m, k) => { m.material.opacity = 0.8 * (1 - k); m.scale.x = 1 + k; }); }
        for (let i = 0; i < 5; i++) P.spawn(h.x + rnd(1), h.y + 0.5 + Math.random(), h.z + rnd(1), i % 2 ? '#62d66b' : '#ff9ee6', 0.3, 0.7, rnd(4), 2, rnd(4));
        break;
      case 'mech': { // a spent shell casing flips out, and a puff of smoke
        const shell = this.toonMesh(cached('casing', () => new THREE.CylinderGeometry(0.07, 0.07, 0.25, 8)), '#ffc72c', undefined, 0.01);
        const r = rightOf(yaw); let px = o.x, py = o.y, pz = o.z, vy = 4; const vx = r.x * 2.5 - f.x, vz = r.z * 2.5 - f.z;
        this.addFx(shell, 0.8, (m, k, dt) => { vy -= 20 * dt; px += vx * dt; pz += vz * dt; py = Math.max(this.groundY(px, pz) + 0.05, py + vy * dt); m.position.set(px, py, pz); m.rotation.x += dt * 20; });
        this.puff(o.x, o.y, o.z, f.x, 1, f.z, { life: 0.6, s0: 0.2, s1: 0.8, ramp: ['#ffffff', '#b8c0ca'], normal: true });
        break;
      }
      case 'wizard': // a little magic circle flashes under his feet, sparkles spiral off the wand
        this.ring(h.x, gy + 0.05, h.z, 1.6, '#c77dff', 0.35);
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; P.spawn(o.x + Math.cos(a) * 0.4, o.y + Math.sin(a) * 0.4, o.z, i % 2 ? '#ffe14d' : '#c77dff', 0.3, 0.6, Math.cos(a) * 2, Math.sin(a) * 2 + 1, 0); }
        break;
      case 'dragon': case 'phoenix': // smoke rings and embers rising
        for (let i = 0; i < 6; i++) P.spawn(o.x + rnd(0.8), o.y + rnd(0.4), o.z + rnd(0.8), fire[i % 4], 0.3, 0.9, rnd(2) + f.x * 3, 2 + Math.random() * 2, rnd(2) + f.z * 3);
        { const sr = new THREE.Mesh(cached('smokeRing', () => new THREE.TorusGeometry(0.4, 0.12, 6, 16)), fadeMat('#9a9ab0', 0.7)); sr.position.set(o.x, o.y + 0.3, o.z); this.addFx(sr, 0.9, (m, k) => { m.position.y += 0.02; m.rotation.x = Math.PI / 2; m.scale.setScalar(1 + k * 1.5); m.material.opacity = 0.7 * (1 - k); }); }
        break;
      case 'pirate': // a big plume of cannon smoke
        for (let i = 0; i < 4; i++) this.puff(o.x + f.x * 0.6, o.y, o.z + f.z * 0.6, f.x * 2 + rnd(1.5), 1 + Math.random(), f.z * 2 + rnd(1.5), { life: 0.9, s0: 0.3, s1: 1.2, ramp: ['#ffffff', '#c8c0ba', '#8a8290'], normal: true });
        break;
      case 'donut': case 'artist': // sprinkles / paint flecks spraying out
        for (let i = 0; i < 12; i++) P.spawn(o.x, o.y, o.z, RAINBOW[i % 6], 0.25, 0.7, f.x * 5 + rnd(4), 2 + Math.random() * 3, f.z * 5 + rnd(4), 12);
        if (id === 'artist' && Math.random() < 0.5) this.splat(h.x + f.x * 1.5 + rnd(1.5), h.z + f.z * 1.5 + rnd(1.5), RAINBOW[Math.floor(Math.random() * 6)], 1.2);
        break;
      case 'super': // his eyes flare
        for (const s of [-1, 1]) { const r = rightOf(yaw), gl = glowSprite('#ff2d55', 1.4, 1); gl.position.set(h.x + f.x * 0.4 + r.x * 0.15 * s, h.y + 1.55, h.z + f.z * 0.4 + r.z * 0.15 * s); this.addFx(gl, 0.25, (m, k) => { m.material.opacity = 1 - k; m.scale.setScalar(1.4 + k); }); }
        break;
      case 'smash': case 'knight': case 'cowboy': case 'boxer': // a cloud of dust kicked up at his feet
        for (let i = 0; i < 4; i++) this.puff(h.x + rnd(1), gy + 0.2, h.z + rnd(1), rnd(3) - f.x * 2, 0.8, rnd(3) - f.z * 2, { life: 0.6, s0: 0.25, s1: 0.8, ramp: ['#fff4dd', '#d9c08a'], normal: true });
        break;
      case 'disco': case 'rocker': // music notes bouncing out
        this.notes(o.x, o.y + 0.3, o.z, 4, 0.8);
        break;
      case 'flock': // feathers everywhere
        for (let i = 0; i < 8; i++) P.spawn(h.x + rnd(1.2), h.y + 0.6 + Math.random(), h.z + rnd(1.2), i % 3 ? '#ffffff' : '#fff1c9', 0.3, 1.1, rnd(3), 1.5, rnd(3), 2);
        break;
      case 'chef': // steam puffing up
        for (let i = 0; i < 3; i++) this.puff(o.x + rnd(0.6), o.y + 0.3, o.z + rnd(0.6), rnd(0.5), 2, rnd(0.5), { life: 0.8, s0: 0.2, s1: 0.9, ramp: ['#ffffff', '#e8eef6'], normal: true, buoy: 1 });
        break;
      case 'snow': // a frosty burst of snowflakes
        for (let i = 0; i < 10; i++) P.spawn(o.x, o.y, o.z, i % 2 ? '#ffffff' : '#bfefff', 0.3, 0.8, f.x * 3 + rnd(4), 1 + rnd(2), f.z * 3 + rnd(4), 3);
        break;
      case 'bee': // a buzzy golden streak of pollen
        for (let i = 0; i < 8; i++) P.spawn(h.x - f.x * i * 0.3, h.y + 1 + rnd(0.4), h.z - f.z * i * 0.3, i % 2 ? '#ffd23f' : '#fff4c0', 0.3, 0.5, 0, 0.5, 0);
        break;
      case 'magician': // sparkles, and now and then a dove flies out of his sleeve!
        for (let i = 0; i < 8; i++) P.spawn(o.x + rnd(0.6), o.y + rnd(0.6), o.z + rnd(0.6), i % 2 ? '#e6d6ff' : '#ffe14d', 0.3, 0.6, rnd(2), 1.5, rnd(2));
        if (Math.random() < 0.2) this.critterPop(o.x + f.x * 1.5, o.y, o.z + f.z * 1.5, 'dove');
        break;
      case 'bucees': // festive sparks and nugget crumbs
        for (let i = 0; i < 8; i++) P.spawn(o.x + rnd(0.6), o.y + rnd(0.5), o.z + rnd(0.6), ['#ffd23f', '#e3262a', '#3fb04a', '#d9922e'][i % 4], 0.28, 0.6, rnd(2) + f.x * 2, 1.5 + Math.random(), rnd(2) + f.z * 2, 6);
        break;
      case 'shark': // a spray of water
        for (let i = 0; i < 14; i++) P.spawn(h.x + f.x + rnd(1), gy + 0.3, h.z + f.z + rnd(1), i % 2 ? '#bfe6ff' : '#ffffff', 0.35, 0.7, f.x * 4 + rnd(4), 3 + Math.random() * 3, f.z * 4 + rnd(4), 14);
        break;
      default: break;
    }
  }

  // ---- Ninja: slash, rising slash, spinning X finisher -------------------------------------------
  move_ninja(o, yaw) {
    const { h, f, sc, chest } = this.frame(yaw);
    const step = this.comboT > 0 ? (this.combo + 1) % 3 : 0;
    this.combo = step;
    this.comboT = 0.75;
    const fin = step === 2;
    // Dash into the cut, safe for a moment.
    h.vx += f.x * (fin ? 9 : 5.5); h.vz += f.z * (fin ? 9 : 5.5);
    h.hurt = Math.max(h.hurt, 0);
    h.guard = Math.max(h.guard || 0, fin ? 0.35 : 0.22);
    this.pose(['slash', 'slash2', 'spin'][step], fin ? 0.42 : 0.26);
    const cx = h.x + f.x * 1.4 * sc, cz = h.z + f.z * 1.4 * sc;
    const color = fin ? '#ffe14d' : '#5fe8ff';
    if (fin) {
      // A big X of two crossing cuts, and a flat ring from the spin.
      this.crescent(yaw, { tilt: 0.75, arc: 2.6, R: 2.4 * sc, color, dur: 0.42, flip: true, width: 0.72 });
      this.later(0.07, () => this.crescent(yaw, { tilt: -0.75, arc: 2.6, R: 2.4 * sc, color, dur: 0.4, width: 0.72 }));
      this.later(0.02, () => this.crescent(yaw, { roll: Math.PI / 2, arc: Math.PI * 1.7, R: 1.7 * sc, color: '#ffffff', dur: 0.34, width: 0.25, sx: 1, sy: 1 }));
      this.game.rig.shake(0.22);
    } else {
      this.crescent(yaw, { tilt: step ? -0.6 : 0.6, arc: 2.5, R: 2.1 * sc, color, dur: 0.3, flip: step === 0, width: 0.7 });
    }
    const test = fin ? this.box(yaw, -0.8, 3.8, 2.6, -1.6, 2.4, sc) : this.box(yaw, -0.3, 3.1, 1.8, -1.3, 2.0, sc);
    const hits = this.strike(test, fin ? 4 : 2, { push: fin ? 2.2 : 1.2, dir: f, stun: fin ? 0.5 : 0.3, burst: [color, '#ffffff'] });
    if (this.strikeBoss(cx, chest, cz, fin ? 3 : 2, 1.8)) this.word('SLICE!', cx, chest + 0.8, cz, '#5fe8ff');
    else if (hits && fin) this.word('SLICE!', cx, chest + 0.8, cz, '#5fe8ff');
    this.deflect(test);
    this.game.audio.play('slash', { pitch: fin ? -5 : step * 3 });
    return fin ? 0.34 : 0.2;
  }

  // Sweep a glowing crescent across the front of the hero. The cut's plane is turned to face the
  // camera (a side-on cut in the side view, a flat sweep from behind); tilt angles it within
  // that plane (+ = from over the shoulder down); flip sweeps it the other way.
  // across: instead, stand the stroke up as an arch across the view a little way in front of him,
  // facing a camera behind him (ahead = how far in front, lift = height of its centre).
  crescent(yaw, { tilt = 0, roll = null, arc = 2.4, R = 1.8, color = '#ffffff', dur = 0.3, flip = false, width = 0.5, sx = 1.35, sy = 0.8, across = false, ahead = 2, lift = 0.4 } = {}) {
    const h = this.hero, sc = this.game.powers.scale();
    if (!across && roll === null) {
      const cam = this.game.camera.getWorldPosition(new THREE.Vector3()), rr = rightOf(yaw);
      const cr = (cam.x - h.x) * rr.x + (cam.z - h.z) * rr.z, cu = cam.y - (h.y + 1 * sc);
      roll = Math.atan2(-cu, cr);
      if (roll > Math.PI / 2) roll -= Math.PI;
      if (roll < -Math.PI / 2) roll += Math.PI;
    }
    const g = new THREE.Group();
    const ink = new THREE.Mesh(crescentGeometry(arc, R + 0.05, width * R * 0.42 + 0.08, 28, flip, sx, sy), fadeMat(INK, 0.8));
    const body = new THREE.Mesh(crescentGeometry(arc, R, width * R * 0.42, 28, flip, sx, sy), fadeMat(color, 0.95));
    const core = new THREE.Mesh(crescentGeometry(arc * 0.92, R - 0.04, width * R * 0.16, 28, flip, sx, sy), fadeMat('#ffffff', 1));
    ink.renderOrder = 3; body.renderOrder = 4; core.renderOrder = 5;
    // Drawn over everything, like the 2D game's slashes, so a cut is never lost behind a prop.
    for (const m of [ink, body, core]) m.material.depthTest = false;
    g.add(ink, body, core);
    const f = forwardOf(yaw);
    const place = () => {
      if (across) g.position.set(this.hero.x + f.x * ahead * sc, this.hero.y + lift * sc, this.hero.z + f.z * ahead * sc);
      else g.position.set(this.hero.x, this.hero.y + 1.0 * sc, this.hero.z);
    };
    place();
    if (across) g.rotation.set(0, yaw + Math.PI / 2, Math.PI / 2 + tilt, 'YXZ');
    else g.rotation.set(roll, yaw, tilt, 'YXZ');
    const meshes = [ink, body, core];
    const total = ink.geometry.index.count;
    const tmp = new THREE.Vector3();
    this.addFx(g, dur, (obj, k) => {
      // Draw on quickly, then the tail chases the tip away.
      const head = clamp(k / 0.35, 0, 1), tail = clamp((k - 0.35) / 0.65, 0, 1);
      const a = Math.floor(easeOut(tail) * total / 6) * 6, b = Math.floor(easeOut(head) * total / 6) * 6;
      for (const m of meshes) { m.geometry.setDrawRange(a, Math.max(0, b - a)); m.material.opacity = (m === ink ? 0.8 : 1) * (1 - tail * 0.6); }
      place();
      g.scale.setScalar(0.92 + k * 0.18);
      if (k < 0.4 && Math.random() < 0.6) {
        const u = flip ? 1 - head : head, ang = -arc / 2 + u * arc;
        tmp.set(Math.cos(ang) * R * sx, Math.sin(ang) * R * sy, 0).applyEuler(g.rotation).add(g.position);
        this.game.particles.spawn(tmp.x, tmp.y, tmp.z, Math.random() < 0.5 ? '#ffffff' : color, 0.35, 0.35, f.x * 2, 1, f.z * 2);
      }
    });
  }

  // ---- Mech: arm cannon plasma shot ----------------------------------------------------------
  // The arm cannon's muzzle (right hand, arm held straight out), where the hero is right now.
  muzzle() {
    const { h, f, r, sc, chest } = this.frame(this.hero.yaw);
    return { x: h.x + f.x * 0.9 * sc + r.x * 0.3 * sc, y: chest + 0.05, z: h.z + f.z * 0.9 * sc + r.z * 0.3 * sc };
  }

  move_mech(o, yaw, target) {
    const { h, f } = this.frame(yaw);
    const m = this.muzzle();
    this.pose('cannon', 0.4);
    this.shoot({ id: 'plasma', speed: 22, dmg: 3, pierce: 3, explode: 1.8, life: 0.9, mesh: plasmaMesh, glow: false, spin: false, trail: { colors: ['#39d7ff', '#b8f6ff', '#ffffff'], size: 0.5, rate: 1 } }, m, yaw, target, { quiet: true });
    // Muzzle flash, recoil and a thump.
    const flash = glowSprite('#b8f6ff', 2.2, 1);
    flash.position.set(m.x, m.y, m.z);
    this.addFx(flash, 0.14, (s, k) => { const q = this.muzzle(); s.position.set(q.x, q.y, q.z); s.material.opacity = 1 - k; s.scale.setScalar(2.2 + k * 1.5); });
    this.ring(m.x, m.y, m.z, 1.2, '#b8f6ff', 0.25, yaw);
    h.vx -= f.x * 3; h.vz -= f.z * 3;
    this.game.rig.shake(0.16);
    this.game.audio.play('cannon', { pitch: 3 });
    return 0.42;
  }

  // ---- Wizard: magic circle, then a homing star --------------------------------------------------
  // Just past the wand tip, where the hero is right now.
  wandTip() {
    const { h, f, r, sc, chest } = this.frame(this.hero.yaw);
    return { x: h.x + f.x * 1.1 * sc + r.x * 0.2, y: chest + 0.35 * sc, z: h.z + f.z * 1.1 * sc + r.z * 0.2 };
  }

  move_wizard(o, yaw, target) {
    this.pose('cast', 0.34);
    const p = this.wandTip();
    const circle = new THREE.Mesh(cached('circlePlane', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: magicCircleTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: '#e7b6ff' }));
    circle.position.set(p.x, p.y, p.z);
    let spin = 0;
    this.addFx(circle, 0.45, (c, k) => {
      const q = this.wandTip();
      c.position.set(q.x, q.y, q.z); // stays at the wand while he runs
      c.quaternion.copy(this.game.camera.quaternion);
      c.rotateZ(spin += 0.08);
      c.scale.setScalar((0.3 + easeOut(Math.min(1, k * 2.5)) * 1.4) * (this.game.rig.firstPerson > 0.5 ? 0.55 : 1));
      c.material.opacity = 1 - k * k;
    });
    this.game.particles.burst(p.x, p.y, p.z, 12, ['#c77dff', '#ffe14d', '#ffffff'], 3);
    this.later(0.08, () => {
      const p = this.wandTip();
      this.shoot({ id: 'magicStar', speed: 15, dmg: 3, homing: 7, life: 1.8, pierce: 4, mesh: magicStarMesh, glow: false, spin: false, trail: { colors: ['#c77dff', '#ffe14d', '#7fe3f5', '#ffffff'], size: 0.4, rate: 1 }, hitBurst: ['#c77dff', '#ffe14d', '#ffffff'] }, p, yaw, target, { quiet: true });
      this.game.audio.play('magic');
    });
    return 0.4;
  }

  // ---- Dragon: fire breath -------------------------------------------------------------------
  move_dragon(o, yaw) {
    const { h, f, sc } = this.frame(yaw);
    this.pose('breathe', 0.22);
    const mouth = this.mouth(yaw);
    // A stream of cartoon fireballs: white-hot at the mouth, yellow, orange, then red.
    const fp = this.game.rig.firstPerson > 0.5 ? 0.6 : 1;
    for (let i = 0; i < 4; i++) {
      const a = (Math.random() - 0.5) * 0.45, c = Math.cos(a), s = Math.sin(a);
      const dx = f.x * c - f.z * s, dz = f.z * c + f.x * s, sp = 9 + Math.random() * 4;
      // Breath is carried along with him, so it leaves his mouth the same way running or standing
      // (otherwise it can't get ahead of him and billows over his face).
      this.puff(mouth.x, mouth.y, mouth.z, dx * sp + h.vx, (Math.random() - 0.35) * 1.8 + h.vy * 0.8, dz * sp + h.vz, {
        life: 0.42 + Math.random() * 0.12, s0: 0.12 * sc, s1: (0.75 + Math.random() * 0.5) * sc * fp,
        ramp: ['#fff8c2', '#ffd23f', '#ff8a1c', '#ff4b2b', '#c7362a'], drag: 1.6, buoy: 2.5, fire: true,
      });
    }
    if (Math.random() < 0.35) this.puff(mouth.x + f.x * 3.5, mouth.y + 0.4, mouth.z + f.z * 3.5, f.x, 1.5, f.z, { life: 0.8, s0: 0.25, s1: 0.8, ramp: ['#8a7f7a', '#c8c0ba'], normal: true, drag: 1 });
    const test = this.box(yaw, 0, 5.2, 1.7, -1.5, 1.6, sc);
    for (const e of this.game.enemies.list) {
      if (!e.alive || (e.burnT || 0) > 0 || !test(e.x, e.y + e.h / 2, e.z)) continue;
      e.burnT = 0.3;
      this.game.particles.burst(e.x, e.y + e.h / 2, e.z, 6, ['#ff8a1c', '#ffe14d'], 3);
      if (this.game.enemies.hit(e, 1, { x: f.x * 0.6, z: f.z * 0.6 })) this.game.dropSparkles(e);
    }
    for (const d of [1.5, 3, 4.5]) this.strikeBoss(h.x + f.x * d, mouth.y, h.z + f.z * d, 1, 0.8, 0.3);
    this.deflect(test, '#ffa53a');
    if ((this.flameT = (this.flameT || 0) - 1) <= 0) { this.flameT = 2; this.game.audio.play('flame'); }
    return 0.09;
  }

  // Where the hero's mouth is (the tongue on the drawing), in the world.
  mouth(yaw) {
    const hm = this.game.heroModel, h = this.hero, f = forwardOf(yaw), sc = this.game.powers.scale();
    // In first person the flames start a little ahead and below the view, so they don't fill it.
    if (this.game.rig.firstPerson > 0.5) return { x: h.x + f.x * 1.1, y: h.y + 1.0, z: h.z + f.z * 1.1 };
    if (hm.showingBack || !hm.head.visible) return { x: h.x + f.x * 0.5 * sc, y: h.y + 1.35 * sc, z: h.z + f.z * 0.5 * sc };
    const v = hm.head.localToWorld(new THREE.Vector3(-0.06, -0.33, 0.05)).add(this.sinceDrawn());
    return { x: v.x + f.x * 0.2, y: v.y, z: v.z + f.z * 0.2 };
  }

  // ---- Pirate: a little cannon pops up and fires a broadside ---------------------------------------
  move_pirate(o, yaw, target) {
    const { h, f, r, sc } = this.frame(yaw);
    this.pose('broadside', 0.5);
    const c = this.pirateCannon(yaw);
    this.later(0.1, () => {
      const tip = { x: c.position.x + f.x * 0.55, y: c.position.y + 0.5, z: c.position.z + f.z * 0.55 };
      this.shoot({ id: 'cannonball', speed: 15, gravity: 9, lift: 0.2, count: 3, spread: 0.26, explode: 1.7, dmg: 3, mesh: cannonballMesh, glow: false, trail: { colors: ['#ffa53a', '#ffe14d'], size: 0.3, rate: 0.6 } }, tip, yaw, null, { quiet: true });
      c.userData.kick = 1;
      const flash = glowSprite('#ffd27a', 1.8, 1);
      flash.position.set(tip.x, tip.y, tip.z);
      this.addFx(flash, 0.12, (s, k) => { s.material.opacity = 1 - k; s.scale.setScalar(1.8 + k); });
      for (let i = 0; i < 5; i++) {
        this.puff(tip.x, tip.y, tip.z, f.x * (1.5 + i * 0.6) + (Math.random() - 0.5), 0.6 + Math.random(), f.z * (1.5 + i * 0.6) + (Math.random() - 0.5),
          { life: 0.9, s0: 0.35, s1: 1.3, ramp: ['#ffffff', '#d9dde4', '#b8bec8'], normal: true, drag: 2.5 });
      }
      this.game.rig.shake(0.2);
      this.game.audio.play('boom');
      h.vx -= f.x * 1.5; h.vz -= f.z * 1.5;
    });
    return 0.6;
  }

  pirateCannon(yaw) {
    const h = this.hero, f = forwardOf(yaw), r = rightOf(yaw);
    let c = this.cannon;
    if (!c || !c.parent) {
      c = this.cannon = new THREE.Group();
      const barrel = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.95, 14), toon('#3a3f4a')), 0.025);
      barrel.rotation.z = -Math.PI / 2 + 0.25;
      barrel.position.set(0.1, 0.48, 0);
      for (const x of [-0.25, 0.2]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 16), toon('#ffc72c'));
        band.rotation.y = Math.PI / 2;
        band.position.set(x * Math.cos(0.25) + 0.1, 0.48 + x * Math.sin(0.25), 0);
        band.rotation.z = 0.25;
        c.add(band);
      }
      const cart = withOutline(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.42), toon('#8a5a36')), 0.02);
      cart.position.y = 0.25;
      c.add(barrel, cart);
      for (const s of [-1, 1]) {
        const wheel = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 14), toon('#e8453c')), 0.02);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(0, 0.2, s * 0.26);
        c.add(wheel);
      }
      this.group.add(c);
      c.userData = { life: 0, kick: 0, pop: 0 };
      this.game.audio.play('pop', { volume: 0.5, pitch: -4 });
    }
    c.userData.life = 0.95;
    this.placeCannon(c);
    return c;
  }

  // Beside the hero, a little ahead, on the ground, on the side away from the camera. Called
  // every step while it's out, so it keeps up with him when he runs.
  placeCannon(c) {
    const h = this.hero, f = forwardOf(h.yaw), r = rightOf(h.yaw);
    const cam = this.game.camera.getWorldPosition(new THREE.Vector3());
    const side = (cam.x - h.x) * r.x + (cam.z - h.z) * r.z > 0 ? -1 : 1;
    const x = h.x + f.x * 0.8 + r.x * 0.7 * side, z = h.z + f.z * 0.8 + r.z * 0.7 * side;
    const fy = floorHeight(x, z, h.y + 1, this.game.level.solids);
    c.position.set(x, Number.isFinite(fy) && h.y - fy < 1.5 ? fy : h.y, z);
    c.rotation.y = h.yaw;
  }

  // ---- Donut Crew: fling a couple of donuts --------------------------------------------------
  move_donut(o, yaw, target) {
    this.pose('toss', 0.3);
    const n = 2 + (Math.random() < 0.4 ? 1 : 0);
    const p = this.hand(yaw, 0.7, 0.2);
    // Low flings that hit the ground and bounce along like wheels.
    this.shoot({ id: 'donutShot', size: 1.5, speed: 12, gravity: 18, lift: 0.1, bounce: 3, life: 1.6, dmg: 2, count: n, spread: 0.3, mesh: donutMesh, glow: false, spin: 'roll', hitBurst: RAINBOW, trail: { colors: ['#ffffff', '#ffb8e0'], size: 0.22, rate: 0.2 } }, p, yaw, null, { quiet: true });
    this.game.heroModel.spinBoost = 1;
    this.game.audio.play('whoosh', { volume: 0.35, pitch: 5 });
    return 0.32;
  }

  // ---- Super Kid: twin eye lasers ------------------------------------------------------------------
  move_super(o, yaw, target) {
    const { h, f, sc } = this.frame(yaw);
    this.pose('beams', 0.32);
    const eyes = this.eyes(yaw);
    const mid = { x: (eyes[0].x + eyes[1].x) / 2, y: (eyes[0].y + eyes[1].y) / 2, z: (eyes[0].z + eyes[1].z) / 2 };
    let end;
    if (target) end = { x: target.x, y: target.y + (target.h || 1) * 0.5, z: target.z };
    else end = { x: h.x + f.x * 16, y: mid.y - 0.45, z: h.z + f.z * 16 };
    // Stop at the first wall.
    const dx = end.x - mid.x, dy = end.y - mid.y, dz = end.z - mid.z, len = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / len, uy = dy / len, uz = dz / len;
    let reach = len;
    for (let t = 0.6; t < len; t += 0.4) {
      const px = mid.x + ux * t, py = mid.y + uy * t, pz = mid.z + uz * t;
      if (this.game.level.solids.some((b) => !b.disabled && !b.oneWay && px > b.min[0] && px < b.max[0] && py > b.min[1] && py < b.max[1] && pz > b.min[2] && pz < b.max[2])) { reach = t; break; }
    }
    end = { x: mid.x + ux * reach, y: mid.y + uy * reach, z: mid.z + uz * reach };
    eyes.forEach((e, i) => this.laser(i, end, this.game.rig.firstPerson > 0.5 ? 0.35 : 1));
    // Everything along the beam gets zapped.
    this.strike((x, y, z) => {
      const px = x - mid.x, py = y - mid.y, pz = z - mid.z, t = px * ux + py * uy + pz * uz;
      if (t < 0 || t > reach + 0.5) return false;
      return Math.hypot(px - ux * t, py - uy * t, pz - uz * t) < 1.0;
    }, 2, { dir: { x: ux, z: uz }, burst: ['#ff4d6d', '#ffe14d'] });
    for (let t = 2; t < reach; t += 2) if (this.strikeBoss(mid.x + ux * t, mid.y + uy * t, mid.z + uz * t, 2, 0.6)) break;
    this.game.particles.burst(end.x, end.y, end.z, 14, ['#ff4d6d', '#ffe14d', '#ffffff'], 5);
    this.ring(end.x, end.y, end.z, 1.1, '#ff8fa3', 0.25);
    // A hot spot where the beams land (easy to see even from behind the hero).
    const hot = glowSprite('#ff5c7a', 2, 1);
    hot.position.set(end.x, end.y, end.z);
    this.addFx(hot, 0.25, (o, k) => { o.material.opacity = 1 - k; o.scale.setScalar(2 + Math.random() * 0.6); });
    this.game.audio.play('laser');
    return 0.3;
  }

  // The two eyes on the drawing (behind the glasses), in the world.
  eyes(yaw) {
    const hm = this.game.heroModel, h = this.hero, f = forwardOf(yaw), r = rightOf(yaw), sc = this.game.powers.scale();
    if (this.game.rig.firstPerson > 0.5) {
      const cam = this.game.camera, a = new THREE.Vector3(-0.1, -0.1, -0.7), b = new THREE.Vector3(0.1, -0.1, -0.7);
      cam.localToWorld(a); cam.localToWorld(b);
      return [a, b];
    }
    if (hm.showingBack || !hm.head.visible) {
      const y = h.y + 1.55 * sc;
      return [-1, 1].map((s) => ({ x: h.x + f.x * 0.45 + r.x * s * 0.14, y, z: h.z + f.z * 0.45 + r.z * s * 0.14 }));
    }
    const d = this.sinceDrawn();
    return [hm.head.localToWorld(new THREE.Vector3(-0.19, -0.05, 0.05)).add(d), hm.head.localToWorld(new THREE.Vector3(0.07, -0.07, 0.05)).add(d)];
  }

  // How far the hero has moved since his model was last drawn. Attacks fire during the game step,
  // before this frame's drawing, so points on the drawn head are shifted by this to match him.
  sinceDrawn() {
    const h = this.hero, r = this.game.heroModel.root.position;
    return new THREE.Vector3(h.x - r.x, h.y - r.y, h.z - r.z);
  }

  // One eye's beam (eye 0 or 1) to the point b. The beam stays fixed to the eye for its whole
  // flash, so it still comes out of his glasses while he runs or jumps.
  laser(eye, b, width = 1) {
    const dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    let len = 1;
    const aim = (o) => {
      const a = this.eyes(this.hero.yaw)[eye];
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      len = Math.hypot(dx, dy, dz) || 1;
      dir.set(dx / len, dy / len, dz / len);
      o.position.set(a.x, a.y, a.z);
      o.quaternion.setFromUnitVectors(up, dir);
      spark.position.set(a.x, a.y, a.z);
    };
    const g = new THREE.Group();
    const geo = (r) => { const c = new THREE.CylinderGeometry(r, r, 1, 8, 1, true); c.translate(0, 0.5, 0); return c; };
    const core = new THREE.Mesh(cached('laserCore', () => geo(0.06)), fadeMat('#ffffff', 1));
    const glow = new THREE.Mesh(cached('laserGlow', () => geo(0.15)), fadeMat('#ff2d55', 0.75));
    core.renderOrder = 4; glow.renderOrder = 3;
    g.add(glow, core);
    const spark = glowSprite('#ff6b81', 0.6, 1);
    this.group.add(spark);
    aim(g);
    g.scale.set(width, len, width);
    // Re-aimed right after the hero is drawn each frame too (see afterDraw), so the beam never
    // trails a frame behind his eyes while he runs.
    const follow = () => { aim(g); g.scale.y = len; };
    this.followers.add(follow);
    this.addFx(g, 0.2, (o, k) => {
      if (k >= 1) this.followers.delete(follow);
      aim(o);
      const w = width * (1 - k) * (0.8 + Math.random() * 0.5);
      o.scale.set(w, len, w);
      core.material.opacity = glow.material.opacity = 1 - k * k;
      spark.material.opacity = 1 - k;
      if (k > 0.95) this.group.remove(spark);
    });
  }

  // ---- Smash: leap up and pound the ground ------------------------------------------------------
  move_smash(o, yaw) {
    const h = this.hero;
    if (this.pound) return 0.1;
    this.pose('pound', 0.6);
    if (h.onGround) { h.vy = 8.5; h.onGround = false; }
    this.pound = { t: 0, yaw, dived: false };
    this.game.audio.play('jump', { pitch: -8 });
    return 0.75;
  }

  // Called every step while a ground pound is under way.
  updatePound(dt) {
    const p = this.pound, h = this.hero;
    p.t += dt;
    if (p.t > 0.22 && !p.dived) { p.dived = true; h.vy = -24; this.game.audio.play('whoosh', { volume: 0.3, pitch: -6 }); }
    // The slam only happens on landing. Falling for ages (off a cliff, into a pit) quietly
    // calls it off rather than smashing thin air.
    if (p.dived && h.onGround) {
      this.pound = null;
      this.impact(h.x, h.y, h.z, 3.8, 3, true);
    } else if (p.t > 3 || h.y < (this.game.level.killY ?? -Infinity) + 2) this.pound = null;
  }

  // A big ground slam: shockwave, cracks, flying rocks and dust.
  impact(x, y, z, R, dmg, big) {
    const g = this.game, sc = g.powers.scale();
    const fy = floorHeight(x, z, y + 0.5, g.level.solids);
    // Cracks, rocks and a ground shockwave need ground right under his feet.
    if (!Number.isFinite(fy) || y - fy > 0.6) return;
    const gy = fy;
    const hits = this.strike((ex, ey, ez) => Math.hypot(ex - x, ez - z) < R && ey - gy < 2.6, dmg, { push: 2.5, stun: big ? 1.4 : 0.6, launch: big ? 9 : 5, burst: ['#62d66b', '#ffffff'] });
    this.strikeBoss(x, gy + 0.8, z, big ? 3 : 2, R);
    this.deflect((sx, sy, sz) => Math.hypot(sx - x, sz - z) < R && sy - gy < 2.5, '#62d66b');
    // Shockwave ring along the ground.
    const ring = new THREE.Mesh(cached('shock', () => new THREE.RingGeometry(0.75, 1, 40)), fadeMat(big ? '#9dff9d' : '#dfe6ee', 0.9));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, gy + 0.06, z);
    this.addFx(ring, 0.45, (m, k) => { m.scale.setScalar(0.5 + easeOut(k) * R); m.material.opacity = 0.9 * (1 - k); });
    const ring2 = ring.clone();
    ring2.material = fadeMat('#ffffff', 0.9);
    this.addFx(ring2, 0.35, (m, k) => { m.scale.setScalar(0.3 + easeOut(k) * R * 0.7); m.material.opacity = 0.9 * (1 - k); });
    if (big) {
      const crack = new THREE.Mesh(cached('crackPlane', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: crackTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      crack.rotation.x = -Math.PI / 2;
      crack.rotation.z = Math.random() * Math.PI;
      crack.position.set(x, gy + 0.05, z);
      crack.scale.setScalar(R * 1.4 * sc);
      this.addFx(crack, 1.6, (m, k) => { m.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; });
      // Rocks.
      const rockGeo = cached('rock', () => new THREE.DodecahedronGeometry(0.16, 0));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4, sp = 3 + Math.random() * 3;
        const rock = withOutline(new THREE.Mesh(rockGeo, toon(['#9b7653', '#62d66b', '#c9d1dd'][i % 3])), 0.02);
        rock.position.set(x + Math.cos(a) * 0.6, gy + 0.2, z + Math.sin(a) * 0.6);
        rock.scale.setScalar(0.6 + Math.random() * 0.9);
        const v = { x: Math.cos(a) * sp, y: 5 + Math.random() * 5, z: Math.sin(a) * sp };
        this.addFx(rock, 0.9, (m, k, dt) => {
          v.y -= 22 * dt;
          m.position.x += v.x * dt; m.position.y += v.y * dt; m.position.z += v.z * dt;
          if (m.position.y < gy + 0.1) { m.position.y = gy + 0.1; v.y = Math.abs(v.y) * 0.35; v.x *= 0.6; v.z *= 0.6; }
          m.rotation.x += dt * 8; m.rotation.z += dt * 6;
          if (k > 0.75) m.scale.setScalar(Math.max(0.01, (1 - k) * 4) * 0.9);
        });
      }
      this.word(hits ? 'SMASH!' : 'BOOM!', x, gy + 2.6 * sc, z, '#62d66b');
      g.heroModel.land(10);
    }
    for (let i = 0; i < (big ? 10 : 6); i++) {
      const a = (i / (big ? 10 : 6)) * Math.PI * 2;
      this.puff(x + Math.cos(a) * 0.9, gy + 0.15, z + Math.sin(a) * 0.9, Math.cos(a) * 5, 0.6, Math.sin(a) * 5, { life: 0.6, s0: 0.25, s1: 0.75, ramp: ['#ffffff', '#e8e2d6'], normal: true, drag: 3 });
    }
    g.rig.shake(big ? 0.5 : 0.25);
    g.audio.play('stomp', { volume: big ? 1 : 0.7 });
  }

  // ---- Disco: a mirror ball drops in and fires rainbow light ---------------------------------------
  move_disco(o, yaw) {
    const { h, sc } = this.frame(yaw);
    this.pose('disco', 0.9);
    const top = h.y + 2.9 * sc;
    const ball = new THREE.Group();
    const geo = cached('disco', () => {
      const g = new THREE.IcosahedronGeometry(0.5, 1).toNonIndexed();
      const col = [], pal = [[1, 1, 1], [0.78, 0.84, 0.95], [0.6, 0.9, 1], [1, 0.8, 0.95]];
      for (let i = 0; i < g.attributes.position.count / 3; i++) { const c = pal[i % pal.length]; for (let k = 0; k < 3; k++) col.push(...c); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      return g;
    });
    const mirror = withOutline(new THREE.Mesh(geo, new THREE.MeshToonMaterial({ vertexColors: true, flatShading: true, emissive: '#6a7390', emissiveIntensity: 0.4 })), 0.025);
    ball.add(mirror, glowSprite('#ffffff', 1.8, 0.7));
    ball.position.set(h.x, top + 1.5, h.z);
    // Light beams, sweeping around.
    const beams = new THREE.Group();
    const coneGeo = cached('discoBeam', () => { const c = new THREE.ConeGeometry(0.45, 4.2, 12, 1, true); c.translate(0, -2.1, 0); return c; });
    for (let i = 0; i < 10; i++) {
      const b = new THREE.Mesh(coneGeo, fadeMat(RAINBOW[i % 6], 0.13, true));
      const holder = new THREE.Group();
      holder.rotation.y = (i / 10) * Math.PI * 2;
      b.rotation.z = -0.95;
      holder.add(b);
      beams.add(holder);
    }
    beams.scale.setScalar(0.01);
    ball.add(beams);
    this.addFx(ball, 1.0, (bo, k, dt) => {
      bo.position.set(this.hero.x, top + (k < 0.15 ? (1 - k / 0.15) * 1.5 : 0), this.hero.z);
      mirror.rotation.y += dt * 4;
      beams.rotation.y += dt * 3;
      const on = clamp((k - 0.12) / 0.15, 0, 1) * (k > 0.8 ? (1 - k) / 0.2 : 1);
      beams.scale.set(on, on, on);
      bo.scale.setScalar(k > 0.85 ? (1 - k) / 0.15 : 1);
      if (Math.random() < 0.5) this.game.particles.spawn(bo.position.x + (Math.random() - 0.5) * 7, top - 2 + Math.random(), bo.position.z + (Math.random() - 0.5) * 7, RAINBOW[Math.floor(Math.random() * 6)], 0.4, 0.5);
    });
    // The blast lands when the lights switch on.
    this.later(0.18, () => {
      const hh = this.hero;
      const fy = floorHeight(hh.x, hh.z, hh.y + 0.5, this.game.level.solids), gy = Number.isFinite(fy) ? fy : hh.y;
      const R = 4.4 * sc;
      const hits = this.strike((x, y, z) => Math.hypot(x - hh.x, z - hh.z) < R && Math.abs(y - hh.y - 1) < 3, 1, { stun: 2.5, push: 1.5, burst: RAINBOW });
      this.strikeBoss(hh.x, hh.y + 1, hh.z, 2, R);
      this.deflect((x, y, z) => Math.hypot(x - hh.x, z - hh.z) < R, '#ff6fae');
      ['#ff6fae', '#7fe3f5', '#ffe14d'].forEach((c, i) => this.later(i * 0.1, () => this.ring(hh.x, gy + 0.08, hh.z, R, c, 0.5)));
      this.game.particles.burst(hh.x, top - 0.5, hh.z, 30, RAINBOW, 7);
      if (hits) this.word('GROOVY!', hh.x, top + 0.9, hh.z, '#ff6fae');
      this.game.rig.shake(0.2);
    });
    this.game.audio.play('disco');
    return 0.95;
  }

  // ---- Chicken Pal: a little flock ----------------------------------------------------------------
  move_flock(o, yaw, target) {
    this.pose('flap', 0.5);
    const p = this.hand(yaw, 0.8, -0.4);
    // Three chickens drop to the ground and hop along after the nearest scribble.
    this.shoot({ id: 'chicken', size: 1.9, speed: 7.5, dmg: 1, swarm: 3, homing: 4, life: 2.4, roll: true, hop: true, spin: false, glow: false, trail: { colors: ['#ffffff', '#fff1c9'], size: 0.22, rate: 0.12 }, hitBurst: ['#ffffff', '#fff1c9', '#ff4d4d'] }, p, yaw, target, { quiet: true });
    this.game.particles.burst(p.x, p.y, p.z, 6, ['#ffffff', '#fff1c9'], 3);
    this.game.heroModel.spinBoost = 1;
    this.game.audio.play('cluck');
    return 0.6;
  }

  // ---- Knight: lance charge -------------------------------------------------------------------
  move_knight(o, yaw) {
    const { h, f } = this.frame(yaw);
    this.pose('lance', 0.42);
    h.vx = f.x * 14; h.vz = f.z * 14;
    h.guard = Math.max(h.guard || 0, 0.35);
    this.charge = { t: 0.32, yaw, hits: new Set(), boss: false };
    this.game.audio.play('whoosh', { volume: 0.5, pitch: -3 });
    this.game.audio.play('charge');
    return 0.55;
  }

  updateCharge(dt) {
    const c = this.charge, { h, f, r, sc, chest } = this.frame(c.yaw);
    c.t -= dt;
    // Keep the charge going.
    const sp = Math.hypot(h.vx, h.vz);
    if (sp < 11) { h.vx = f.x * 11; h.vz = f.z * 11; }
    const tip = { x: h.x + f.x * 2.1 * sc, y: chest, z: h.z + f.z * 2.1 * sc };
    const n = this.strike(this.box(c.yaw, 0.2, 2.6, 1.0, -1.2, 1.4, sc), 3, { push: 3.5, dir: f, stun: 0.6, once: c.hits, burst: ['#ffffff', '#ffc72c', '#7fe3f5'] });
    if (n) { this.game.audio.play('bosshit', { pitch: -2 }); this.game.rig.shake(0.2); this.word('CLANG!', tip.x, tip.y + 0.9, tip.z, '#7fe3f5'); }
    if (!c.boss && this.strikeBoss(tip.x, tip.y, tip.z, 3, 0.8)) c.boss = true;
    this.deflect(this.box(c.yaw, 0, 2.6, 1.0, -1.2, 1.4, sc), '#ffffff');
    // Speed lines and a sparkling tip.
    if (Math.random() < 0.7) {
      const side = (Math.random() - 0.5) * 1.6, up = 0.3 + Math.random() * 1.6;
      const line = new THREE.Mesh(cached('speedLine', () => { const b = new THREE.BoxGeometry(1.4, 0.035, 0.035); return b; }), fadeMat('#ffffff', 0.9));
      line.position.set(h.x - f.x * 0.6 + r.x * side, h.y + up * sc, h.z - f.z * 0.6 + r.z * side);
      line.rotation.y = c.yaw;
      this.addFx(line, 0.18, (m, k) => { m.material.opacity = 0.9 * (1 - k); m.position.x -= f.x * 0.08; m.position.z -= f.z * 0.08; });
    }
    this.game.particles.spawn(tip.x, tip.y, tip.z, Math.random() < 0.5 ? '#ffffff' : '#ffc72c', 0.4, 0.25);
    if (c.t <= 0) this.charge = null;
  }

  // ---- Chef: a ladle of hot soup ------------------------------------------------------------------
  move_chef(o, yaw, target) {
    const { h, f, chest } = this.frame(yaw);
    this.pose('fling', 0.36);
    this.later(0.1, () => {
      const p = this.hand(yaw, 0.9, 0.5);
      this.shoot({ id: 'soup', size: 1.4, speed: 12, gravity: 16, lift: 0.3, dmg: 2, stun: 0.5, puddle: 2.2, puddleColor: '#f4a13a', steam: true, mesh: soupMesh, glow: false, trail: { colors: ['#ffffff', '#ffe0b0'], size: 0.35, rate: 0.5 }, hitBurst: ['#f4a13a', '#62d66b', '#ffffff'] }, p, yaw, target, { quiet: true });
      this.game.audio.play('splash', { volume: 0.4, pitch: 4 });
    });
    return 0.45;
  }

  // ---- Snow Coat: three freezing snowballs --------------------------------------------------------
  move_snow(o, yaw, target) {
    this.pose('toss', 0.3);
    const p = this.hand(yaw, 0.7, 0.35);
    this.shoot({ id: 'snowball', size: 1.5, speed: 15, gravity: 9, lift: 0.14, count: 3, spread: 0.2, dmg: 1, freeze: 2.5, mesh: snowballMesh, glow: false, trail: { colors: ['#ffffff', '#bfefff'], size: 0.3, rate: 0.7 }, hitBurst: ['#ffffff', '#bfefff', '#7fd6ff'], hitSound: 'freeze' }, p, yaw, target, { quiet: true });
    this.game.audio.play('whoosh', { volume: 0.3, pitch: 7 });
    return 0.32;
  }

  // ---- Bee: dive forward and fire a stinger -------------------------------------------------------
  move_bee(o, yaw, target) {
    const { h, f, sc, chest } = this.frame(yaw);
    this.pose('sting', 0.32);
    h.vx = f.x * 12; h.vz = f.z * 12;
    h.vy = Math.max(h.vy, 2.5);
    this.strike(this.box(yaw, 0, 1.8, 1.0, -1.2, 1.4, sc), 1, { push: 1.5, dir: f, burst: ['#ffd23f', '#2b2b3a'] });
    const p = this.hand(yaw, 0.8, -0.1);
    this.shoot({ id: 'stinger', size: 1.4, speed: 24, dmg: 2, pierce: 2, life: 0.5, mesh: stingerMesh, glow: false, spin: false, trail: { colors: ['#ffe14d', '#ffffff'], size: 0.3, rate: 1 }, hitBurst: ['#ffd23f', '#ffffff'] }, p, yaw, target, { quiet: true });
    this.game.heroModel.spinBoost = 1;
    this.game.audio.play('buzz');
    return 0.26;
  }

  // ---- Phoenix: a fan of fire feathers -----------------------------------------------------------
  move_phoenix(o, yaw, target) {
    const { h, f, chest } = this.frame(yaw);
    this.pose('wings', 0.4);
    this.later(0.12, () => {
      const p = this.hand(yaw, 0.8, 0.2);
      this.shoot({ id: 'feather', speed: 17, count: 3, spread: 0.28, pierce: 4, dmg: 2, explode: 1.3, size: 1.3, blastColors: ['#ff5a1f', '#ffa53a', '#ffe14d'], mesh: featherMesh, glow: false, spin: false, trail: { colors: ['#ff5a1f', '#ffa53a'], size: 0.35, rate: 0.6 } }, p, yaw, target, { quiet: true });
      this.game.particles.burst(p.x, p.y, p.z, 16, ['#ff5a1f', '#ffa53a', '#ffe14d'], 5);
      this.game.audio.play('flame', { volume: 1, pitch: 4 });
    });
    this.game.heroModel.flare = 1;
    return 0.42;
  }

  // ---- Boxing Gloves: jab, jab, uppercut ------------------------------------------------------------
  move_boxer(o, yaw) {
    const { h, f, sc, chest } = this.frame(yaw);
    const step = this.comboT > 0 ? (this.combo + 1) % 3 : 0;
    this.combo = step;
    this.comboT = 0.6;
    const upper = step === 2;
    const cx = h.x + f.x * 1.3 * sc, cz = h.z + f.z * 1.3 * sc, cy = chest + (upper ? 0.4 : 0.05) * sc;
    if (upper) {
      this.pose('uppercut', 0.4);
      h.vy = Math.max(h.vy, 5); h.onGround = false;
    } else {
      h.punchSide = step;
      this.pose('jab', 0.18, { side: step });
      h.vx += f.x * 1.5; h.vz += f.z * 1.5;
    }
    const hits = this.strike(this.box(yaw, -0.2, 2.4, 1.3, -1.2, upper ? 2.2 : 1.6, sc), upper ? 3 : 2,
      { push: upper ? 1.5 : 2.2, dir: f, stun: upper ? 1 : 0.25, launch: upper ? 11 : 0, burst: ['#ffe14d', '#ffffff', '#ff3b3b'] });
    const boss = this.strikeBoss(cx, cy, cz, upper ? 3 : 2, 1.2);
    // Speed lines behind the glove and a star pop where it lands.
    const f2 = forwardOf(yaw);
    for (let i = 0; i < 3; i++) {
      const line = new THREE.Mesh(cached('speedLine', () => new THREE.BoxGeometry(1.4, 0.035, 0.035)), fadeMat('#ffffff', 0.9));
      line.position.set(cx - f2.x * 0.6, cy + (i - 1) * 0.22 + (upper ? -0.3 : 0), cz - f2.z * 0.6);
      line.rotation.set(0, yaw, upper ? 1.1 : 0, 'YXZ');
      line.scale.x = 0.5;
      this.addFx(line, 0.14, (m, k) => { m.material.opacity = 0.9 * (1 - k); });
    }
    this.star(cx, cy, cz, upper ? 1.3 : 0.8, upper ? '#ffe14d' : '#ffffff');
    if (hits || boss) {
      if (upper) this.word('POW!', cx, cy + 1.2, cz, '#ff3b3b');
      else if (Math.random() < 0.35) this.word(step ? 'BAM!' : 'BIFF!', cx, cy + 1.0, cz, '#ffb000');
    }
    if (upper) this.game.rig.shake(0.18);
    this.game.audio.play('punch', { pitch: upper ? -4 : step * 2 });
    return upper ? 0.42 : 0.19;
  }

  // ---- Super moves: press Power again while a suit is on --------------------------------------
  // Each suit has one big area attack per use that wipes out the scribbles all around the hero
  // (bosses take a solid hit). The damage comes in waves over the effect, so it lands as the
  // visuals do; the hero can't be hurt while it plays.
  superMove(id) {
    const fn = this[`super_${id}`];
    if (!fn) return false;
    const h = this.hero;
    this.superT = 4; // (hits land over the whole move; set properly below)
    this.chaosSeen = new Set();
    this.pose('super', 1.0, { spin: id === 'ninja' || id === 'super' || id === 'boxer' || id === 'bucees' });
    this.wordT = 0;
    this.bigWord = true;
    this.koForm = null;
    let dur = fn.call(this) || 1.5;
    this.bigWord = false;
    this[`extra_${id}`]?.();
    dur = Math.max(dur, 2);
    h.guard = Math.max(h.guard || 0, dur + 0.3);
    this.superT = dur + 0.6;
    this.spectacle(id, dur);
    this.game.events.flash?.(SUPER_TINT[id] || '#ffffff');
    this.game.audio.play('powerup', { volume: 0.9 });
    this.game.audio.duck?.(0.4, dur);
    this.game.rig.shake(0.3);
    return true;
  }

  // The big moment every super move gets: time slows for a heartbeat, the camera punches in, a
  // comic-book title bursts onto the screen, and a rainbow aura spirals up around the hero.
  spectacle(id, dur) {
    const g = this.game, h = this.hero, tint = SUPER_TINT[id] || '#ffffff';
    g.slowMo?.(0.5, 0.25);
    g.rig.zoomPunch?.(1);
    g.events.superTitle?.(`${(SUPER_NAMES[id] || 'Super').toUpperCase()}!`, tint);
    g.audio.play('whoosh', { volume: 0.8, pitch: -4 });
    // Rings bursting out from his feet.
    for (let i = 0; i < 3; i++) this.later(i * 0.12, () => this.ring(h.x, this.groundY() + 0.08, h.z, 3 + i * 2.2, RAINBOW[(i * 2) % 6], 0.5));
    // A spiral of rainbow sparks winding up around him for the whole move.
    const aura = new THREE.Group();
    const sparks = RAINBOW.map((c) => { const s = glowSprite(c, 0.9, 0.9); aura.add(s); return s; });
    const halo = glowSprite(tint, 4.2, 0.55); halo.position.y = 1.1; aura.add(halo);
    this.addFx(aura, dur + 0.4, (o, k) => {
      const hh = this.hero, sc = g.powers.scale?.() || 1;
      o.position.set(hh.x, hh.y, hh.z);
      sparks.forEach((s, i) => { const a = this.game.extras?.t * 6 + i * 1.05, yy = ((this.game.extras?.t * 1.6 + i / 6) % 1) * 2.6 * sc; s.position.set(Math.cos(a) * 1.1 * sc, yy, Math.sin(a) * 1.1 * sc); });
      halo.material.opacity = 0.55 * (1 - k) + 0.1 * Math.sin(k * 40);
      halo.scale.setScalar((4.2 + Math.sin(k * 30) * 0.4) * sc);
      if (Math.random() < 0.5) g.particles.spawn(hh.x + (Math.random() - 0.5) * 1.6, hh.y + 0.2, hh.z + (Math.random() - 0.5) * 1.6, RAINBOW[Math.floor(Math.random() * 6)], 0.35, 0.8, 0, 3, 0);
    });
  }

  // Super-move chaos for each scribble it hits: sent spinning head over heels with a comic
  // BONK! or POW!; knocked out ones go flying and pop into confetti.
  chaos(e, d, ko) {
    const side = this.game.rig.view === 'side';
    const spin = () => [(Math.random() - 0.5) * 22, (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 10), (Math.random() - 0.5) * 12];
    if (ko && this.koForm) {
      // Turned into a little critter that hops away!
      e.fling = { vx: 0, vy: 0, vz: 0, spin: [0, 0, 0] }; e.dying = 0.74;
      this.critterPop(e.x, e.y + e.h * 0.5, e.z, this.koForm);
    } else if (ko) {
      e.fling = { vx: d.x * (6 + Math.random() * 4), vy: 9 + Math.random() * 5, vz: side ? 0 : d.z * (6 + Math.random() * 4), spin: spin() };
    } else if (!(e.tumble > 0)) {
      e.tumble = 1.1; e.spin = spin();
      if (e.def?.kind !== 'flyer') e.vy = Math.max(e.vy || 0, 8);
    }
    if (this.chaosSeen?.has(e) || this.chaosSeen?.size >= 4) return;
    // (not for one right by the camera: its word would fill the screen)
    if (this.game.camera.position.distanceTo(new THREE.Vector3(e.x, e.y, e.z)) < 7) return;
    this.chaosSeen?.add(e);
    const words = ['BONK!', 'POW!', 'ZAP!', 'WHAM!', 'BOING!', 'KAPOW!', 'SPLAT!', 'BOOM!'];
    const save = this.wordT; this.wordT = 0; this.wordScale = 0.8;
    this.word(words[Math.floor(Math.random() * words.length)], e.x, e.y + e.h + 0.8, e.z, RAINBOW[Math.floor(Math.random() * 6)]);
    this.wordScale = 1; this.wordT = Math.max(save || 0, 0.12);
  }

  // Ground height under the hero, or his feet if there's none.
  groundY(x = this.hero.x, z = this.hero.z) {
    const fy = floorHeight(x, z, this.hero.y + 1, this.game.level.solids);
    return Number.isFinite(fy) && this.hero.y - fy < 3 ? fy : this.hero.y;
  }

  // Waves of damage in a circle around the hero (centred on him at each wave, so it follows).
  storm(R, waves, dur, dmg, opts = {}) {
    for (let i = 0; i < waves; i++) {
      this.later((opts.delay || 0) + (i / Math.max(1, waves - 1)) * dur * 0.85, () => {
        const h = this.hero, y0 = h.y;
        this.strike((x, y, z) => Math.hypot(x - h.x, z - h.z) < R && y > y0 - 2.5 && y < y0 + 5, dmg, { stun: opts.stun || 0.5, freeze: opts.freeze || 0, launch: opts.launch || 0, push: opts.push ?? 1.2, burst: opts.burst });
        this.strikeBoss(h.x, h.y + 1, h.z, 2, R);
        this.deflect((x, y, z) => Math.hypot(x - h.x, z - h.z) < R + 1, opts.burst?.[0]);
      });
    }
  }

  // Where to aim things that fall from the sky: every scribble in range, then random spots.
  targets(R, n) {
    const h = this.hero, pts = [];
    for (const e of this.game.enemies.list) if (e.alive && Math.hypot(e.x - h.x, e.z - h.z) < R) pts.push({ x: e.x, z: e.z });
    while (pts.length < n) { const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * (R - 1.5); pts.push({ x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r }); }
    return pts.slice(0, Math.max(n, pts.length));
  }

  // Drop a mesh from the sky onto a spot, then call onHit there.
  drop(mesh, x, z, delay, fall, onHit, { from = 11, slant = 3 } = {}) {
    this.later(delay, () => {
      const gy = this.groundY(x, z);
      mesh.position.set(x - slant, gy + from, z);
      this.addFx(mesh, fall, (m, k) => {
        m.position.set(x - slant * (1 - k), gy + from * (1 - k * k) + 0.2, z);
        m.lookAt?.(x, gy, z);
        if (Math.random() < 0.6) this.game.particles.spawn(m.position.x, m.position.y, m.position.z, '#ffa53a', 0.4, 0.3);
        if (k >= 1) onHit(x, gy, z);
      });
    });
  }

  // A small bang where something lands.
  blast(x, y, z, colors, R = 1.6) {
    this.game.particles.burst(x, y + 0.3, z, 14, colors, 6);
    this.ring(x, y + 0.08, z, R, colors[0], 0.35);
    const flash = glowSprite(colors[1] || '#ffffff', 2, 1);
    flash.position.set(x, y + 0.5, z);
    this.addFx(flash, 0.2, (o, k) => { o.material.opacity = 1 - k; o.scale.setScalar(2 + k * 2); });
    this.game.audio.play('pop', { volume: 0.6 });
  }

  // Anything that sweeps around the hero: tick(obj, k, dt, centre) with centre = hero now.
  around(obj, dur, tick) {
    this.addFx(obj, dur, (o, k, dt) => { const h = this.hero; o.position.set(h.x, this.groundY(), h.z); tick(o, k, dt, h); });
  }

  // ---- Snow Coat: BLIZZARD --------------------------------------------------------------------
  super_snow() {
    const R = 7, dur = 2.4, gy = this.groundY();
    // A whirling vortex of snowflakes around him.
    const flakes = new THREE.Group();
    const mat = new THREE.SpriteMaterial({ map: snowflakeTexture(), transparent: true, depthWrite: false });
    const list = [];
    for (let i = 0; i < 90; i++) {
      const sp = new THREE.Sprite(mat);
      sp.userData = { a: Math.random() * Math.PI * 2, r: 0.5 + Math.random() * 1.5, y: Math.random() * 4, v: 2 + Math.random() * 3, s: 0.25 + Math.random() * 0.35 };
      sp.scale.setScalar(sp.userData.s);
      flakes.add(sp); list.push(sp);
    }
    this.around(flakes, dur, (o, k, dt) => {
      for (const sp of list) {
        const u = sp.userData;
        u.a += dt * (4 - u.r * 0.25);
        u.r = Math.min(R, u.r + dt * 3.5);
        u.y = (u.y + dt * u.v) % 4.5;
        sp.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r);
      }
      mat.opacity = k > 0.8 ? (1 - k) / 0.2 : 1;
    });
    // Wind streaks and a frost ring spreading over the ground.
    const frost = new THREE.Mesh(cached('frostDisc', () => new THREE.CircleGeometry(1, 40)), fadeMat('#dff6ff', 0.7));
    frost.rotation.x = -Math.PI / 2; frost.renderOrder = 1;
    this.around(frost, dur + 1, (o, k) => { o.position.y += 0.05; o.scale.setScalar(Math.min(1, k * 3) * R); o.material.opacity = 0.65 * (k > 0.7 ? (1 - k) / 0.3 : 1); });
    for (let i = 0; i < 3; i++) this.later(i * 0.6, () => this.ring(this.hero.x, gy + 0.1, this.hero.z, R, '#bfefff', 0.6));
    // Ice spikes burst up under every scribble caught in it.
    for (const [i, t] of this.targets(R, 10).entries()) {
      this.later(0.3 + i * 0.12, () => this.iceSpike(t.x, t.z));
    }
    this.storm(R, 4, dur, 2, { freeze: 3, burst: ['#ffffff', '#bfefff', '#7fd6ff'] });
    this.word('BLIZZARD!', this.hero.x, this.hero.y + 3.2, this.hero.z, '#7fd6ff');
    this.game.audio.play('freeze');
    this.later(0.4, () => this.game.audio.play('whoosh', { volume: 0.8, pitch: -3 }));
    this.later(1.2, () => this.game.audio.play('whoosh', { volume: 0.8, pitch: -6 }));
    return dur;
  }

  iceSpike(x, z) {
    const gy = this.groundY(x, z), g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const c = withOutline(new THREE.Mesh(cached('iceSpike', () => new THREE.ConeGeometry(0.22, 1.4, 6)), toon('#bfefff', { emissive: '#5fc8ff', emissiveIntensity: 0.3 })), 0.02);
      c.position.set((Math.random() - 0.5) * 0.7, 0.7, (Math.random() - 0.5) * 0.7);
      c.rotation.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6);
      c.scale.setScalar(0.7 + Math.random() * 0.6);
      g.add(c);
    }
    g.position.set(x, gy, z);
    this.addFx(g, 1.3, (o, k) => { const u = k < 0.12 ? easeOut(k / 0.12) : k > 0.8 ? (1 - k) / 0.2 : 1; o.scale.set(1, Math.max(0.01, u), 1); });
    this.game.particles.burst(x, gy + 0.5, z, 8, ['#ffffff', '#bfefff'], 4);
    this.game.audio.play('freeze', { volume: 0.5 });
  }

  // ---- Dragon: INFERNO — a ring of fire rolls out all around ----------------------------------
  super_dragon() {
    const R = 6.5, dur = 1.4, h = this.hero, gy = this.groundY();
    for (let w = 0; w < 5; w++) {
      this.later(w * 0.16, () => {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + w * 0.2, sp = 7 + Math.random() * 1.5, r0 = this.fp() ? 1.8 : 0.6;
          const fp = this.fp();
          this.puff(this.hero.x + Math.cos(a) * r0, gy + (fp ? 0.25 : 0.6), this.hero.z + Math.sin(a) * r0, Math.cos(a) * sp, fp ? 0.3 : 0.8 + Math.random(), Math.sin(a) * sp,
            { life: 0.75, s0: 0.2, s1: fp ? 0.6 : 1.2, ramp: ['#fff8c2', '#ffd23f', '#ff8a1c', '#ff4b2b', '#c7362a'], drag: 1.2, buoy: 1.5, fire: true });
        }
      });
    }
    const scorch = new THREE.Mesh(cached('scorch', () => new THREE.RingGeometry(0.7, 1, 40)), fadeMat('#ff7a1c', 0.8));
    scorch.rotation.x = -Math.PI / 2;
    this.around(scorch, dur, (o, k) => { o.position.y += 0.06; o.scale.setScalar(0.5 + easeOut(k) * R); o.material.opacity = 0.8 * (1 - k); });
    this.storm(R, 3, dur, 2, { burst: ['#ff8a1c', '#ffe14d'] });
    this.word('INFERNO!', h.x, h.y + 3, h.z, '#ff8a1c');
    this.game.audio.play('roar');
    this.game.audio.play('flame');
    return dur;
  }

  // ---- Phoenix: FIREBIRD — giant flaming wings, then a burst of flame ----------------------
  super_phoenix() {
    const R = 7, dur = 1.6, h = this.hero;
    h.vy = Math.max(h.vy, 7); h.onGround = false;
    this.game.heroModel.flare = 1;
    const wings = new THREE.Group();
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const f = featherMesh();
        f.scale.setScalar(2.4 - i * 0.25);
        f.rotation.set(0, 0, s * (0.35 + i * 0.28));
        f.position.set(0, 0.2 + i * 0.12, s * (0.9 + i * 0.35));
        f.userData.flutter.rotation.x = 0;
        wings.add(f);
      }
    }
    this.addFx(wings, dur, (o, k) => {
      const hh = this.hero;
      o.position.set(hh.x, hh.y + 1.4, hh.z);
      o.rotation.y = hh.yaw;
      o.scale.setScalar(k < 0.25 ? easeOut(k / 0.25) : k > 0.8 ? (1 - k) / 0.2 : 1);
      o.children.forEach((c, i) => { c.rotation.x = Math.sin(k * 14 + i) * 0.15; });
    });
    this.later(0.45, () => {
      const hh = this.hero;
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2, r0 = this.fp() ? 1.8 : 0;
        this.puff(hh.x + Math.cos(a) * r0, hh.y + (this.fp() ? 0.5 : 1.2), hh.z + Math.sin(a) * r0, Math.cos(a) * 10, (Math.random() - 0.3) * 3, Math.sin(a) * 10,
          { life: 0.6, s0: 0.3, s1: 1.3, ramp: ['#fff8c2', '#ffd23f', '#ff8a1c', '#ff4b2b'], drag: 2, buoy: 1, fire: true });
      }
      this.ring(hh.x, this.groundY() + 0.1, hh.z, R, '#ffa53a', 0.5);
      this.game.rig.shake(0.35);
      this.game.audio.play('boom');
    });
    this.storm(R, 3, dur, 2, { delay: 0.45, burst: ['#ff5a1f', '#ffe14d'] });
    this.word('FIREBIRD!', h.x, h.y + 3.4, h.z, '#ff5a1f');
    this.game.audio.play('roar');
    return dur;
  }

  // ---- Wizard: STARFALL — a huge magic circle, and stars rain down ------------------------
  super_wizard() {
    const R = 7, dur = 2, h = this.hero, gy = this.groundY();
    const circle = new THREE.Mesh(cached('circlePlane', () => new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: magicCircleTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#e7b6ff' }));
    circle.rotation.x = -Math.PI / 2;
    let spin = 0;
    this.around(circle, dur + 0.4, (o, k) => { o.position.y += 0.08; o.rotation.z = spin += 0.02; o.scale.setScalar(easeOut(Math.min(1, k * 4)) * R * 2); o.material.opacity = k > 0.8 ? (1 - k) / 0.2 : 1; });
    for (const [i, t] of this.targets(R, 12).entries()) {
      const star = magicStarMesh();
      star.scale.setScalar(1.4);
      this.drop(star, t.x, t.z, 0.25 + i * 0.12, 0.45, (x, y, z) => this.blast(x, y, z, ['#c77dff', '#ffe14d', '#ffffff']), { slant: 1.5 });
    }
    this.storm(R, 4, dur, 2, { delay: 0.5, burst: ['#c77dff', '#ffe14d'] });
    this.word('STARFALL!', h.x, h.y + 3.2, h.z, '#c77dff');
    this.game.audio.play('magic');
    this.later(0.5, () => this.game.audio.play('magic'));
    return dur;
  }

  // ---- Ninja: BLADE STORM — a whirlwind of slashes all around -----------------------------
  super_ninja() {
    const R = 6, dur = 1.3, h = this.hero;
    for (let i = 0; i < 7; i++) {
      this.later(i * 0.15, () => {
        const yaw = this.hero.yaw + i * 1.9;
        this.crescent(yaw, { roll: Math.PI / 2 + (i % 2 ? 0.25 : -0.25), arc: Math.PI * 1.8, R: 1.6 + i * 0.6, color: i % 2 ? '#5fe8ff' : '#ffe14d', dur: 0.35, width: 0.35, sx: 1, sy: 1 });
        this.game.audio.play('slash', { pitch: i * 2 - 4 });
      });
    }
    const leaves = new THREE.Group();
    const lm = [];
    for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(cached('leaf', () => new THREE.PlaneGeometry(0.22, 0.12)), fadeMat(i % 2 ? '#62d66b' : '#ff9ee6', 1)); m.userData = { a: Math.random() * 6.3, r: 1 + Math.random() * 4, y: Math.random() * 2.5 }; leaves.add(m); lm.push(m); }
    this.around(leaves, dur, (o, k, dt) => { for (const m of lm) { const u = m.userData; u.a += dt * 7; m.position.set(Math.cos(u.a) * u.r, u.y + 0.3, Math.sin(u.a) * u.r); m.rotation.set(u.a * 3, u.a * 2, 0); m.material.opacity = 1 - k; } });
    this.storm(R, 4, dur, 2, { burst: ['#5fe8ff', '#ffffff'], push: 2 });
    this.word('BLADE STORM!', h.x, h.y + 3, h.z, '#5fe8ff');
    return dur;
  }

  // ---- Mech: MISSILE BARRAGE -------------------------------------------------------------------
  super_mech() {
    const R = 8, dur = 2, h = this.hero;
    for (const [i, t] of this.targets(R, 10).entries()) {
      const m = missileMesh();
      // Launch straight up from his back first, then come down on the target.
      this.later(i * 0.1, () => {
        const hh = this.hero, g0 = { x: hh.x + (Math.random() - 0.5) * 0.4, y: hh.y + 1.6, z: hh.z + (Math.random() - 0.5) * 0.4 };
        m.position.set(g0.x, g0.y, g0.z);
        this.addFx(m, 0.35, (o, k) => { o.position.y = g0.y + easeOut(k) * 7; o.rotation.set(0, 0, Math.PI / 2); this.game.particles.spawn(o.position.x, o.position.y - 0.3, o.position.z, Math.random() < 0.5 ? '#ffa53a' : '#ffffff', 0.4, 0.3); });
        this.game.audio.play('shoot', { volume: 0.4, pitch: -6 });
      });
      this.drop(missileMesh(), t.x, t.z, 0.5 + i * 0.1, 0.4, (x, y, z) => this.blast(x, y, z, ['#ffa53a', '#ffe14d', '#2a2f36'], 1.8), { from: 8, slant: 0.5 });
    }
    this.storm(R, 4, dur, 2, { delay: 0.8, burst: ['#ffa53a', '#39d7ff'] });
    this.word('MISSILES!', h.x, h.y + 3, h.z, '#39d7ff');
    this.game.audio.play('cannon');
    return dur;
  }

  // ---- Pirate: BROADSIDE BARRAGE — cannonballs rain from the sky -------------------------
  super_pirate() {
    const R = 8, dur = 2, h = this.hero;
    for (const [i, t] of this.targets(R, 12).entries()) {
      const ball = cannonballMesh();
      ball.scale.setScalar(1.6);
      this.drop(ball, t.x, t.z, 0.2 + i * 0.13, 0.55, (x, y, z) => {
        this.blast(x, y, z, ['#ffa53a', '#ffe14d', '#3a3f4a'], 1.9);
        for (let q = 0; q < 3; q++) this.puff(x, y + 0.4, z, (Math.random() - 0.5) * 2, 1 + Math.random(), (Math.random() - 0.5) * 2, { life: 0.9, s0: 0.3, s1: 1, ramp: ['#ffffff', '#c8c0ba'], normal: true });
      }, { from: 12, slant: 5 });
    }
    this.storm(R, 4, dur, 2, { delay: 0.6, burst: ['#ffa53a', '#3a3f4a'] });
    this.word('FIRE ALL CANNONS!', h.x, h.y + 3, h.z, '#ffc72c');
    this.game.audio.play('boom');
    this.later(0.7, () => this.game.audio.play('boom'));
    this.later(1.3, () => this.game.audio.play('boom'));
    return dur;
  }

  // ---- Bee: SWARM — a cloud of bees spirals out ---------------------------------------------
  super_bee() {
    const R = 7, dur = 2, h = this.hero;
    const swarm = new THREE.Group(), bees = [];
    for (let i = 0; i < 26; i++) {
      const b = stingerMesh();
      b.scale.setScalar(1.2);
      b.userData = { a: Math.random() * 6.3, r: 0.5, y: 0.5 + Math.random() * 2, v: 5 + Math.random() * 4 };
      swarm.add(b); bees.push(b);
    }
    this.around(swarm, dur, (o, k, dt) => {
      for (const b of bees) {
        const u = b.userData;
        u.a += dt * u.v; u.r = Math.min(R, u.r + dt * 5);
        b.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(u.a * 3) * 0.3, Math.sin(u.a) * u.r);
        b.rotation.set(0, -u.a - Math.PI / 2, 0);
      }
      o.scale.setScalar(k > 0.85 ? (1 - k) / 0.15 : 1);
    });
    this.storm(R, 5, dur, 2, { burst: ['#ffd23f', '#2b2b3a'] });
    this.word('SWARM!', h.x, h.y + 3, h.z, '#ffd23f');
    for (let i = 0; i < 4; i++) this.later(i * 0.4, () => this.game.audio.play('buzz'));
    return dur;
  }

  // ---- Chicken Pal: STAMPEDE — chickens charge out in every direction -------------------
  super_flock() {
    const R = 8, dur = 1.6, h = this.hero, gy = this.groundY();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const c = hasModel('weapon_chicken') ? makeMergedModel('weapon_chicken') : glowSprite('#ffffff', 0.6);
      c.scale.setScalar(1.6);
      const x0 = h.x, z0 = h.z;
      c.rotation.y = -a;
      this.addFx(c, dur, (o, k) => {
        const r = 0.6 + easeOut(k) * R;
        o.position.set(x0 + Math.cos(a) * r, gy + Math.abs(Math.sin(k * 30 + i)) * 0.35, z0 + Math.sin(a) * r);
        if (k > 0.85) o.scale.setScalar(1.6 * (1 - k) / 0.15);
        if (Math.random() < 0.15) this.game.particles.spawn(o.position.x, o.position.y + 0.2, o.position.z, '#ffffff', 0.3, 0.4);
      });
    }
    this.storm(R, 4, dur, 2, { burst: ['#ffffff', '#fff1c9', '#ff4d4d'], push: 2.5 });
    this.word('STAMPEDE!', h.x, h.y + 3, h.z, '#ff4d4d');
    for (let i = 0; i < 3; i++) this.later(i * 0.35, () => this.game.audio.play('cluck'));
    return dur;
  }

  // ---- Knight: SHIELD NOVA — a golden dome of light pushes everything back --------------
  super_knight() {
    const R = 6.5, dur = 1.3, h = this.hero;
    const dome = new THREE.Mesh(cached('dome', () => new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)), fadeMat('#ffe98a', 0.45, true));
    const rim = new THREE.Mesh(cached('domeRim', () => new THREE.TorusGeometry(1, 0.03, 6, 48)), fadeMat('#ffffff', 1));
    rim.rotation.x = Math.PI / 2;
    dome.add(rim);
    this.around(dome, dur, (o, k) => { o.scale.setScalar(0.5 + easeOut(k) * R); o.material.opacity = 0.45 * (1 - k); rim.material.opacity = 1 - k; });
    for (let i = 0; i < 3; i++) this.later(i * 0.2, () => this.ring(this.hero.x, this.groundY() + 0.1, this.hero.z, R, '#ffc72c', 0.5));
    this.storm(R, 3, dur * 0.6, 2, { push: 4, stun: 1.2, launch: 6, burst: ['#ffc72c', '#ffffff'] });
    this.word('SHIELD NOVA!', h.x, h.y + 3, h.z, '#ffc72c');
    this.game.audio.play('bosshit', { pitch: -5 });
    this.game.audio.play('charge');
    return dur;
  }

  // ---- Chef: SOUP WAVE — a hot wave of soup washes out over the ground ------------------
  super_chef() {
    const R = 7, dur = 1.6, h = this.hero;
    const wave = new THREE.Mesh(cached('soupWave', () => { const t = new THREE.TorusGeometry(1, 0.08, 8, 48); t.rotateX(Math.PI / 2); return t; }), toon('#f4a13a'));
    const inner = new THREE.Mesh(cached('soupPool', () => { const c = new THREE.CircleGeometry(1, 40); c.rotateX(-Math.PI / 2); return c; }), toon('#f4a13a', { transparent: true, opacity: 0.8 }));
    wave.add(inner);
    this.around(wave, dur, (o, k) => {
      const r = 0.5 + easeOut(k) * R;
      o.scale.set(r, 1 + Math.sin(k * Math.PI) * 4, r);
      o.position.y += 0.1;
      inner.material.opacity = 0.8 * (1 - k);
      if (Math.random() < 0.7) { const a = Math.random() * 6.3; this.game.particles.spawn(o.position.x + Math.cos(a) * r, o.position.y + 0.4, o.position.z + Math.sin(a) * r, Math.random() < 0.5 ? '#ffffff' : '#62d66b', 0.4, 0.6, 0, 2, 0); }
    });
    this.storm(R, 4, dur, 2, { stun: 1, burst: ['#f4a13a', '#62d66b', '#ffffff'] });
    this.word('SOUP WAVE!', h.x, h.y + 3, h.z, '#f4a13a');
    this.game.audio.play('splash', { volume: 1 });
    this.later(0.4, () => this.game.audio.play('splash'));
    return dur;
  }

  // ---- Donut Crew: DONUT TORNADO — donuts orbit out in a spinning ring -----------------------
  super_donut() {
    const R = 7, dur = 1.8, h = this.hero;
    const ring = new THREE.Group(), ds = [];
    for (let i = 0; i < 14; i++) { const d = donutMesh(); d.scale.setScalar(1.8); d.userData.a = (i / 14) * Math.PI * 2; ring.add(d); ds.push(d); }
    this.around(ring, dur, (o, k, dt) => {
      const r = 0.8 + easeOut(k) * R;
      for (const d of ds) { d.userData.a += dt * 5; d.position.set(Math.cos(d.userData.a) * r, 0.6 + Math.sin(d.userData.a * 2) * 0.3, Math.sin(d.userData.a) * r); d.rotation.y = -d.userData.a; d.children[0].rotation.z -= dt * 12; }
      o.scale.setScalar(k > 0.85 ? (1 - k) / 0.15 : 1);
    });
    this.storm(R, 4, dur, 2, { burst: RAINBOW });
    this.word('DONUT TORNADO!', h.x, h.y + 3, h.z, '#ff7cc8');
    this.game.audio.play('whoosh', { volume: 0.8, pitch: 4 });
    return dur;
  }

  // ---- Super Kid: HEAT VISION SPIN — lasers sweep a full circle -----------------------------
  super_super() {
    const R = 9, dur = 1.2, h = this.hero;
    const beams = new THREE.Group();
    for (const s of [0, Math.PI]) {
      const geo = cached('spinBeam', () => { const c = new THREE.CylinderGeometry(0.12, 0.12, 1, 8, 1, true); c.rotateZ(-Math.PI / 2); c.translate(0.5, 0, 0); return c; });
      const b = new THREE.Mesh(geo, fadeMat('#ff2d55', 0.85));
      const core = new THREE.Mesh(geo, fadeMat('#ffffff', 1));
      core.scale.set(1, 0.4, 0.4);
      const holder = new THREE.Group();
      holder.rotation.y = s;
      holder.add(b, core);
      beams.add(holder);
    }
    this.addFx(beams, dur, (o, k) => {
      const hh = this.hero;
      o.position.set(hh.x, hh.y + (this.fp() ? 0.45 : 1.5), hh.z);
      o.rotation.y = k * Math.PI * 2.2;
      o.rotation.z = -0.12;
      o.scale.set(Math.min(1, k * 5) * R, 1, 1);
      o.children.forEach((c) => c.children.forEach((m) => { m.material.opacity = k > 0.85 ? (1 - k) / 0.15 : 1; }));
      if (Math.random() < 0.8) { const a = -o.rotation.y; this.game.particles.spawn(hh.x + Math.cos(a) * R * 0.8, this.groundY() + 0.3, hh.z + Math.sin(a) * R * 0.8, '#ff4d6d', 0.5, 0.4, 0, 2, 0); }
    });
    this.storm(R, 4, dur, 2, { burst: ['#ff4d6d', '#ffe14d'] });
    this.word('HEAT VISION!', h.x, h.y + 3.2, h.z, '#ff2d55');
    this.game.audio.play('laser');
    this.later(0.3, () => this.game.audio.play('laser'));
    this.later(0.6, () => this.game.audio.play('laser'));
    return dur;
  }

  // ---- Smash: EARTHQUAKE — three slams, each bigger ---------------------------------------
  super_smash() {
    const h = this.hero;
    if (!h.onGround) { h.vy = -18; }
    [3, 5, 7.5].forEach((R, i) => this.later(0.15 + i * 0.4, () => { this.impact(this.hero.x, this.hero.y, this.hero.z, R, 3, true); this.pose('pound', 0.5); }));
    this.later(0.1, () => this.storm(7.5, 2, 1, 3, { launch: 9, burst: ['#62d66b', '#9b7653'] }));
    this.word('EARTHQUAKE!', h.x, h.y + 3.4, h.z, '#62d66b');
    return 1.4;
  }

  // ---- Disco: DANCE PARTY — a giant mirror ball and a light-up dance floor ------------------
  super_disco() {
    const R = 8, dur = 2.4, h = this.hero;
    const floor = new THREE.Group(), tiles = [];
    const n = 9, size = (R * 2) / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = (i - (n - 1) / 2) * size, z = (j - (n - 1) / 2) * size;
      if (Math.hypot(x, z) > R) continue;
      const t = new THREE.Mesh(cached('tile', () => { const p = new THREE.PlaneGeometry(1, 1); p.rotateX(-Math.PI / 2); return p; }), fadeMat(RAINBOW[(i + j) % 6], 0.6, true));
      t.scale.setScalar(size * 0.92);
      t.position.set(x, 0.06, z);
      floor.add(t); tiles.push(t);
    }
    this.around(floor, dur, (o, k) => {
      const beat = Math.floor(k * 16);
      tiles.forEach((t, q) => { t.material.color.set(RAINBOW[(q + beat) % 6]); t.material.opacity = ((q + beat) % 3 === 0 ? 0.75 : 0.25) * (k > 0.85 ? (1 - k) / 0.15 : Math.min(1, k * 6)); });
    });
    this.move_disco(null, h.yaw);
    this.later(0.9, () => this.move_disco(null, this.hero.yaw));
    this.storm(R, 4, dur, 2, { stun: 3, burst: RAINBOW });
    this.word('DANCE PARTY!', h.x, h.y + 3.6, h.z, '#ff6fae');
    return dur;
  }

  // ---- Boxing Gloves: PUNCH FLURRY — punches in every direction --------------------------------
  super_boxer() {
    const R = 5.5, dur = 1.4, h = this.hero;
    for (let i = 0; i < 16; i++) {
      this.later(i * 0.08, () => {
        const hh = this.hero, a = i * 2.4, r = 1.5 + Math.random() * (R - 1.5);
        const x = hh.x + Math.cos(a) * r, z = hh.z + Math.sin(a) * r, y = hh.y + 0.8 + Math.random() * 1.2;
        // A big boxing glove shoots out from him and a star pops where it lands.
        const out = this.fp() ? 1.4 : 0, glove = gloveMesh(), x0 = hh.x + Math.cos(a) * out, z0 = hh.z + Math.sin(a) * out, y0 = hh.y + (this.fp() ? 0.6 : 1.1);
        glove.rotation.y = -a;
        this.addFx(glove, 0.22, (o, k) => {
          const e = k < 0.6 ? easeOut(k / 0.6) : 1;
          o.position.set(x0 + (x - x0) * e, y0 + (y - y0) * e, z0 + (z - z0) * e);
          o.scale.setScalar(k > 0.75 ? Math.max(0.01, (1 - k) / 0.25) * 1.3 : 1.3);
        });
        this.star(x, y, z, 1.6, i % 2 ? '#ffe14d' : '#ffffff');
        this.game.particles.burst(x, y, z, 6, ['#ffe14d', '#ff3b3b', '#ffffff'], 4);
        this.pose('jab', 0.08, { side: i % 2 });
        if (i % 3 === 0) this.game.audio.play('punch', { pitch: i % 5 });
      });
    }
    this.later(1.3, () => { this.pose('uppercut', 0.4); this.game.rig.shake(0.3); });
    this.storm(R, 5, dur, 2, { launch: 8, burst: ['#ffe14d', '#ff3b3b'] });
    this.word('PUNCH FLURRY!', h.x, h.y + 3, h.z, '#ff3b3b');
    return dur;
  }

  // ==== Pack 2 suits ==========================================================================

  // ---- Paint Pal: a big rainbow brush stroke --------------------------------------------------
  move_artist(o, yaw) {
    const { h, f, sc, chest } = this.frame(yaw);
    const step = this.comboT > 0 ? (this.combo + 1) % 2 : 0;
    this.combo = step; this.comboT = 0.7;
    this.pose('paint', 0.3, { side: step });
    // Three bands of colour, one inside the other, painted across the front.
    const cols = step ? ['#4aa8ff', '#62d66b', '#ffe14d'] : ['#ff5e5e', '#ffa53a', '#ffe14d'];
    // From behind him (shoulder, chase, top) the stroke is painted as a rainbow arch across the
    // view in front of him, where his head can't hide it.
    const across = this.behind();
    cols.forEach((c, i) => this.later(i * 0.025, () => this.crescent(yaw, across
      ? { across: true, tilt: step ? 0.15 : -0.15, arc: 2.6, R: (2.3 - i * 0.34) * sc, color: c, dur: 0.5, flip: !step, width: 0.8, sx: 0.8, sy: 1.35, ahead: 2.2, lift: 0.3 }
      : { tilt: step ? -0.5 : 0.5, arc: 2.5, R: (2.5 - i * 0.34) * sc, color: c, dur: 0.45, flip: !step, width: 0.8 })));
    const test = this.box(yaw, -0.2, 3.2, 1.8, -1.3, 2.0, sc);
    const hitList = [];
    this.strike((x, y, z, e) => { const ok = test(x, y, z); if (ok) hitList.push(e); return ok; }, 2, { dir: f, stun: 0.6, push: 1, burst: [...cols, '#ffffff'] });
    for (const e of hitList) this.splat(e.x, e.z, cols[0]);
    const cx = h.x + f.x * 1.5 * sc, cz = h.z + f.z * 1.5 * sc;
    this.strikeBoss(cx, chest, cz, 2, 1.8);
    if (hitList.length) this.word(step ? 'SPLAT!' : 'SWOOSH!', cx, chest + 0.9, cz, cols[0]);
    this.deflect(test, cols[1]);
    this.game.audio.play('splash', { volume: 0.4, pitch: 6 + step * 2 });
    this.game.audio.play('slash', { volume: 0.5, pitch: -6 });
    return 0.3;
  }

  // A paint splat on the ground that fades away.
  splat(x, z, color, size = 1.6) {
    const gy = this.groundY(x, z);
    const m = new THREE.Mesh(cached('splatPlane', () => { const p = new THREE.PlaneGeometry(1, 1); p.rotateX(-Math.PI / 2); return p; }), new THREE.MeshBasicMaterial({ map: splatTexture(), color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(x, gy + 0.04, z);
    m.rotation.y = Math.random() * 6;
    this.addFx(m, 2.5, (o, k) => { o.scale.setScalar(size * (k < 0.08 ? easeOut(k / 0.08) : 1)); o.material.opacity = k > 0.7 ? (1 - k) / 0.3 : 1; });
  }

  // ---- Cowboy: throw the lasso, rope a scribble, haul it in, then swing it overhead and SLAM it --
  move_cowboy(o, yaw, target) {
    const { h, f, r } = this.frame(yaw);
    this.pose('lasso', 0.4);
    const hand = () => {
      // First person: the rope leaves the right hand on screen.
      if (this.game.rig.firstPerson > 0.5) { const v = new THREE.Vector3(); this.game.camera.updateMatrixWorld(); this.game.hands.right.getWorldPosition(v); return v; }
      const hh = this.hero, ff = forwardOf(hh.yaw), rr = rightOf(hh.yaw);
      return new THREE.Vector3(hh.x + ff.x * 0.4 + rr.x * 0.35, hh.y + 1.45, hh.z + ff.z * 0.4 + rr.z * 0.35);
    };
    // Who to rope: the aimed-at scribble, or the nearest one ahead within 10.
    let prey = target && target.alive && target.hp !== undefined ? target : null;
    if (!prey) {
      let bd = 10;
      for (const e of this.game.enemies.list) {
        if (!e.alive) continue;
        const dx = e.x - h.x, dz = e.z - h.z, fd = dx * f.x + dz * f.z, d = Math.hypot(dx, dz);
        if (fd > 0.5 && d < bd && Math.abs(dx * r.x + dz * r.z) < (this.game.rig.view === 'side' ? 2.5 : d * 0.6 + 1)) { bd = d; prey = e; }
      }
    }
    const dest = prey ? { x: prey.x, y: prey.y + prey.h * 0.6, z: prey.z } : { x: h.x + f.x * 8, y: h.y + 1.2, z: h.z + f.z * 8 };
    const loop = withOutline(new THREE.Mesh(cached('lassoLoop', () => new THREE.TorusGeometry(0.55, 0.045, 5, 22)), toon('#e0b36a')), 0.02);
    const rope = withOutline(new THREE.Mesh(cached('ropeLine', () => { const c = new THREE.CylinderGeometry(0.035, 0.035, 1, 5, 1, true); c.translate(0, 0.5, 0); return c; }), toon('#e0b36a')), 0.015);
    this.group.add(rope);
    // Seen from behind, the lasso is bigger and loops higher, so it shows over his head.
    const big = this.behind() ? 1.6 : 1, arcUp = this.behind() ? 2.4 : 1.2;
    let caught = false, hauled = null, slammed = false, swingStarted = false;
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    // Timeline (k of 1.3 s): twirl < .07 < throw < .27 < haul in < .5 < swing overhead & slam < .75 < reel in.
    this.addFx(loop, 1.3, (m, k) => {
      const a = hand();
      const hh = this.hero, ff = forwardOf(hh.yaw);
      let p;
      if (k < 0.07) { // twirl overhead
        const t = k / 0.07 * Math.PI * 4;
        p = new THREE.Vector3(a.x + Math.cos(t) * 0.5 * big, a.y + 0.7 * big, a.z + Math.sin(t) * 0.5 * big);
        m.rotation.set(Math.PI / 2, 0, 0);
      } else if (k < 0.27) { // fly out
        const t = easeOut((k - 0.07) / 0.2);
        const tgt = prey && prey.alive ? { x: prey.x, y: prey.y + prey.h * 0.6, z: prey.z } : dest;
        p = new THREE.Vector3(a.x + (tgt.x - a.x) * t, a.y + (tgt.y - a.y) * t + Math.sin(t * Math.PI) * arcUp, a.z + (tgt.z - a.z) * t);
        m.rotation.set(Math.PI / 2, 0, t * 6);
        if (t > 0.95 && prey && prey.alive && !caught) {
          caught = true;
          prey.stun = Math.max(prey.stun || 0, 2);
          prey.harmlessUntil = (this.game.time || 0) + 1.6;
          this.game.audio.play('whoosh', { volume: 0.5, pitch: 5 });
          this.game.particles.burst(prey.x, prey.y + prey.h * 0.6, prey.z, 8, ['#e0b36a', '#ffffff'], 3);
        }
      } else if (caught && prey.alive && k < 0.75) {
        if (k < 0.5) { // haul it in, stopping a couple of steps in front of him
          const t = (k - 0.27) / 0.23;
          const dx = prey.x - hh.x, dz = prey.z - hh.z, d = Math.hypot(dx, dz) || 1;
          const stop = Math.min(d, 2.2 + prey.hw);
          prey.x += (hh.x + dx / d * stop - prey.x) * Math.min(1, 0.1 + t * 0.4);
          prey.z += (hh.z + dz / d * stop - prey.z) * Math.min(1, 0.1 + t * 0.4);
          hauled = { x: prey.x, y: prey.y, z: prey.z };
        } else { // swing it up over his head and slam it down in front of him
          if (!swingStarted) {
            swingStarted = true;
            this.pose('lassoSlam', 0.45);
            this.game.audio.play('whoosh', { volume: 0.7, pitch: -2 });
          }
          const t = (k - 0.5) / 0.25, gy = this.groundY(hauled.x, hauled.z);
          // An arc: up and back over his head, then down hard onto the spot in front of him.
          const side = hh.x - hauled.x, sidez = hh.z - hauled.z;
          const back = Math.sin(t * Math.PI) * 0.35;
          prey.x = hauled.x + side * back;
          prey.z = hauled.z + sidez * back;
          prey.y = gy + Math.sin(t * Math.PI) * 3.2;
          prey.vy = 0;
          if (t >= 0.97 && !slammed) {
            slammed = true;
            prey.y = gy;
            this.lassoSlam(prey, gy);
          }
        }
        p = new THREE.Vector3(prey.x, prey.y + prey.h * 0.6, prey.z);
        m.rotation.set(Math.PI / 2, 0, 0);
      } else { // reel the rope back in
        const from = caught && prey ? { x: prey.x, y: prey.y + (prey.h || 1) * 0.6, z: prey.z } : dest;
        const t = easeOut(Math.min(1, (k - (caught ? 0.75 : 0.27)) / 0.25));
        p = new THREE.Vector3(from.x + (a.x - from.x) * t, from.y + (a.y - from.y) * t, from.z + (a.z - from.z) * t);
        m.rotation.set(Math.PI / 2, 0, 0);
        if (caught && !slammed && prey && !prey.alive) slammed = true; // it popped on the way (e.g. hit by something else)
      }
      m.position.copy(p);
      m.scale.setScalar((caught && k < 0.75 ? 0.6 : 1) * big);
      dir.subVectors(p, a);
      const len = dir.length() || 0.01;
      rope.position.copy(a);
      rope.quaternion.setFromUnitVectors(up, dir.normalize());
      rope.scale.set(big, len, big);
      if (k >= 1) this.group.remove(rope);
    });
    if (!prey) this.later(0.3, () => this.strikeBoss(dest.x, dest.y, dest.z, 2, 1.2));
    this.game.audio.play('whoosh', { volume: 0.4, pitch: 8 });
    return prey ? 1.05 : 0.6;
  }

  // The finisher: the roped scribble hits the ground with a thump that also bowls over its neighbours.
  lassoSlam(prey, gy) {
    const x = prey.x, z = prey.z;
    this.strike((ex, ey, ez, e) => e === prey, 4, { launch: 7, stun: 1, burst: ['#e0b36a', '#ffffff', '#ffc72c'], push: 2.5 });
    this.strike((ex, ey, ez, e) => e !== prey && Math.hypot(ex - x, ez - z) < 2.2 && Math.abs(ey - gy) < 2, 2, { launch: 6, stun: 0.8, burst: ['#e0b36a', '#ffffff'], push: 2 });
    this.strikeBoss(x, gy + 0.6, z, 2, 1.8);
    this.ring(x, gy + 0.08, z, 2.2, '#e0b36a', 0.4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.puff(x + Math.cos(a) * 0.5, gy + 0.15, z + Math.sin(a) * 0.5, Math.cos(a) * 4, 0.6, Math.sin(a) * 4, { life: 0.6, s0: 0.25, s1: 0.8, ramp: ['#fff1c9', '#d9c7a0'], normal: true, drag: 3 });
    }
    this.game.particles.burst(x, gy + 0.5, z, 14, ['#ffc72c', '#ffffff', '#e0b36a'], 6);
    this.word('YEEHAW!', x, gy + 2.2, z, '#e0b36a');
    this.game.rig.shake(0.3);
    this.game.audio.play('stomp', { volume: 0.8 });
    this.game.audio.play('bosshit', { pitch: -5 });
  }

  // ---- Magician: a fan of magic playing cards --------------------------------------------------
  move_magician(o, yaw, target) {
    this.pose('cards', 0.3);
    const p = this.hand(yaw, 0.7, 0.2);
    const facing = this.behind();
    this.shoot({ id: 'card', speed: 20, count: 3, spread: 0.22, pierce: 2, dmg: 1, life: 1.1, mesh: () => cardMesh(facing), glow: false, spin: true, trail: { colors: facing ? ['#b76ef0', '#ff6fae'] : ['#e6d6ff', '#ffffff', '#ff6fae'], size: 0.25, rate: facing ? 0.3 : 0.5 }, hitBurst: ['#ffffff', '#e8453c', '#2a2f36'] }, p, yaw, target);
    this.game.particles.burst(p.x, p.y, p.z, 8, ['#e6d6ff', '#ffffff'], 3);
    this.game.audio.play('slash', { volume: 0.4, pitch: 10 });
    return 0.35;
  }

  // ---- Rock Star: strum a sound wave ----------------------------------------------------------
  move_rocker(o, yaw, target) {
    const { h, f, chest } = this.frame(yaw);
    this.pose('strum', 0.35);
    // Leaves from the guitar; from behind, low and out to his right so his head doesn't hide it.
    const r = rightOf(yaw), side = this.behind() ? 0.55 : 0;
    const p = { x: h.x + f.x * 0.8 + r.x * side, y: this.behind() ? h.y + 0.8 : chest - 0.1, z: h.z + f.z * 0.8 + r.z * side };
    this.shoot({ id: 'soundwave', speed: 14, dmg: 1, pierce: true, stun: 0.5, life: 0.75, grow: 1.6, hitR: 0.5, mesh: soundRingMesh, glow: false, spin: false, trail: { colors: ['#ff6fae', '#ffe14d', '#7fe3f5'], size: 0.3, rate: 0.5 }, hitBurst: ['#ff6fae', '#ffe14d'] }, p, yaw, null);
    if (this.game.rig.firstPerson > 0.5) this.notes(p.x + f.x * 2, p.y + 0.3, p.z + f.z * 2, 2); // not right in front of the camera
    else this.notes(p.x, p.y + 0.3, p.z, 2);
    this.game.audio.play('laser', { volume: 0.4, pitch: -12 });
    this.game.audio.play('bounce', { volume: 0.3, pitch: 12 });
    this.game.heroModel.strum = 1;
    return 0.34;
  }

  // Music notes floating up.
  notes(x, y, z, n, spread = 0.6) {
    const cols = ['#ff6fae', '#ffe14d', '#7fe3f5', '#b76ef0'];
    for (let i = 0; i < n; i++) {
      const sp = noteSprite(cols[Math.floor(Math.random() * 4)]);
      const vx = (Math.random() - 0.5) * spread * 3, vz = (Math.random() - 0.5) * spread * 3;
      sp.position.set(x + (Math.random() - 0.5) * spread, y, z + (Math.random() - 0.5) * spread);
      this.addFx(sp, 1, (o, k, dt) => { o.position.x += vx * dt; o.position.y += 1.6 * dt; o.position.z += vz * dt; o.material.opacity = 1 - k; o.material.rotation = Math.sin(k * 10) * 0.3; });
    }
  }

  // ---- Buc-ee's Elf: throw a bouncy plush Buc-ee; every third throw is a spinning TAIL SLAP -------
  move_bucees(o, yaw, target) {
    const { h, f, sc } = this.frame(yaw);
    this.bucCount = (this.bucCount || 0) + 1;
    if (this.bucCount % 3 === 0) {
      // Spin round and smack everything nearby with the beaver tail.
      const R = 2.9 * sc, gy = this.groundY();
      this.pose('spin', 0.42);
      this.game.heroModel.tailSlap = 1;
      this.crescent(yaw, { roll: Math.PI / 2, arc: Math.PI * 1.85, R: 1.7 * sc, color: '#c98a4b', dur: 0.32, width: 0.5, sx: 1, sy: 1, lift: -0.5 });
      this.later(0.08, () => {
        const hh = this.hero;
        this.ring(hh.x, gy + 0.08, hh.z, R, '#ffd23f', 0.32);
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; this.puff(hh.x + Math.cos(a) * 0.8, gy + 0.2, hh.z + Math.sin(a) * 0.8, Math.cos(a) * 4, 0.6, Math.sin(a) * 4, { life: 0.5, s0: 0.2, s1: 0.7, ramp: ['#fff4dd', '#d9c08a'], normal: true }); }
        const hits = this.strike((x, y, z) => Math.hypot(x - hh.x, z - hh.z) < R && y < hh.y + 2.6 && y > hh.y - 1.5, 3, { push: 2.6, launch: 7.5, stun: 0.6, burst: ['#9a6234', '#f6dfb4'] });
        this.strikeBoss(hh.x, hh.y + 1, hh.z, 3, R);
        this.deflect((x, y, z) => Math.hypot(x - hh.x, z - hh.z) < R + 0.5, '#ffd23f');
        this.game.audio.play('tailslap');
        this.game.rig.shake(0.22);
        if (hits) this.word('TAIL SLAP!', hh.x, hh.y + 2.6, hh.z, '#9a6234');
      });
      return 0.42;
    }
    // A plush Buc-ee, tumbling and bouncing along and squeaking when it bonks something.
    this.pose('toss', 0.3);
    const p = this.hand(yaw, 0.7, 0.25);
    this.shoot({ id: 'plushbuc', speed: 15, dmg: 2, gravity: 17, lift: 0.4, bounce: 3, ricochet: 2, pierce: 2, knock: 2.5, life: 2.2, mesh: plushMesh, glow: false,
      hitBurst: ['#9a6234', '#ffd23f', '#e3262a', '#ffffff'], hitSound: 'squeak' }, p, yaw, target);
    this.game.audio.play('squeak', { pitch: 2 });
    return 0.34;
  }

  // Buc-ee Bonanza: presents pop up all round and burst open, and confetti and sleigh bells fly.
  super_bucees() {
    const R = 8, dur = 2.2, h = this.hero;
    for (const [i, t] of this.targets(R, 9).entries()) {
      this.later(0.15 + i * 0.12, () => {
        const box = presentMesh(i), y0 = this.groundY(t.x, t.z);
        box.position.set(t.x, y0, t.z);
        this.addFx(box, 0.75, (o, k) => {
          o.position.y = y0 + Math.sin(Math.min(1, k * 2) * Math.PI / 2) * 0.4;
          o.scale.setScalar(k < 0.2 ? easeOut(k / 0.2) * 1.3 : 1.3 + Math.sin(k * 60) * 0.06 * k);
          o.rotation.y = k * 3;
          if (k >= 1) {
            this.game.particles.burst(t.x, y0 + 0.7, t.z, 30, ['#e3262a', '#3fb04a', '#ffd23f', '#ffffff'], 7);
            this.ring(t.x, y0 + 0.08, t.z, 2.2, '#ffd23f', 0.3);
            this.game.audio.play('pop', { pitch: 3 + (i % 4) });
          }
        });
      });
    }
    this.storm(R, 4, dur, 2, { launch: 8, burst: ['#ffd23f', '#e3262a', '#3fb04a'], delay: 0.3 });
    this.word('BUC-EE BONANZA!', h.x, h.y + 3.4, h.z, '#e3262a');
    this.game.audio.play('jingle');
    this.later(0.9, () => this.game.audio.play('jingle', { pitch: 5 }));
    return dur;
  }

  // ...and a GIANT Buc-ee rises up beside him, waves, then slams his tail down (a shockwave), while
  // Beaver Nuggets rain from the sky.
  extra_bucees() {
    // (well out ahead of him and to one side, where the camera can see all of him)
    const hh0 = this.hero, f0 = forwardOf(hh0.yaw), r0 = rightOf(hh0.yaw), side = this.game.rig.view === 'side';
    const x = side ? hh0.x + 3 : hh0.x + f0.x * 8 + r0.x * 3.5, z = side ? hh0.z - 6 : hh0.z + f0.z * 8 + r0.z * 3.5;
    const big = hasModel('buc_beaver') ? makeMergedModel('buc_beaver', { keep: ['armR'] }) : this.toonMesh(new THREE.SphereGeometry(1, 16, 12), '#9a6234');
    const arm = big.getObjectByName?.('armR');
    big.userData.size = 2.4;
    let slammed = false;
    this.giant(big, x, z, 2.4, { rise: 0.16, fall: 0.14, tick: (o, k) => {
      const cam = this.game.camera.position;
      o.rotation.y = Math.atan2(-(cam.z - o.position.z), cam.x - o.position.x);
      if (arm) arm.rotation.x = Math.sin(k * 30) * 0.5;
      o.position.y += k > 0.45 && k < 0.6 ? Math.sin((k - 0.45) / 0.15 * Math.PI) * 1.4 : 0;
      if (k > 0.6 && !slammed) {
        slammed = true;
        const gy = this.groundY(x, z);
        for (let i = 0; i < 3; i++) this.later(i * 0.1, () => this.ring(x, gy + 0.1, z, 4 + i * 3, i % 2 ? '#e3262a' : '#ffd23f', 0.45));
        this.game.particles.burst(x, gy + 0.3, z, 40, ['#9a6234', '#f6dfb4', '#ffffff'], 8);
        this.game.rig.shake(0.6);
        this.game.audio.play('tailslap', { pitch: -8 });
        this.game.audio.play('boom', { volume: 0.7 });
        this.strike((ex, ey, ez) => Math.hypot(ex - x, ez - z) < 10, 3, { launch: 10, stun: 1 });
      }
    } });
    this.rain(9, 14, () => this.toonMesh(new THREE.IcosahedronGeometry(0.22, 1), Math.random() < 0.5 ? '#e0a03a' : '#d08a2a', { flatShading: true }, 0.02),
      (x2, y2, z2) => { this.game.particles.burst(x2, y2 + 0.2, z2, 8, ['#ffd23f', '#d9922e', '#ffffff'], 4); this.game.audio.play('crunch', { volume: 0.5, pitch: Math.random() * 6 }); },
      { delay: 0.5, gap: 0.08, from: 10, slant: 1 });
  }

  // ---- Shark: a fin zooms along the ground and chomps ------------------------------------------
  move_shark(o, yaw) {
    const { h, f } = this.frame(yaw);
    this.pose('finThrow', 0.32);
    h.vx += f.x * 4; h.vz += f.z * 4;
    // A real dorsal fin: curved front edge sweeping back to the tip, which trails behind (-X).
    const fin = withOutline(new THREE.Mesh(cached('finShot', () => {
      const sh = new THREE.Shape();
      sh.moveTo(0.4, 0);
      sh.quadraticCurveTo(0.3, 0.45, -0.22, 0.78);
      sh.quadraticCurveTo(-0.12, 0.35, -0.32, 0);
      sh.lineTo(0.4, 0);
      const e = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 8 });
      e.translate(0, 0, -0.04);
      return e;
    }), toon('#7f95ad')), 0.025);
    const once = new Set();
    let x = h.x + f.x * 0.8, z = h.z + f.z * 0.8, dist = 0;
    const yawNow = yaw;
    this.addFx(fin, 0.6, (m, k, dt) => {
      const step = 16 * dt;
      x += f.x * step; z += f.z * step; dist += step;
      const gy = this.groundY(x, z);
      m.position.set(x, gy + Math.sin(k * 30) * 0.03, z);
      m.rotation.set(0, yawNow, 0);
      if (Math.random() < 0.8) this.game.particles.spawn(x - f.x * 0.3, gy + 0.1, z - f.z * 0.3, Math.random() < 0.5 ? '#ffffff' : '#7fd6ff', 0.4, 0.4, (Math.random() - 0.5) * 2, 1.5, (Math.random() - 0.5) * 2);
      if (Math.random() < 0.35) this.ring(x, gy + 0.05, z, 0.8, '#7fd6ff', 0.4);
      for (const e of this.game.enemies.list) {
        if (!e.alive || once.has(e) || Math.hypot(e.x - x, e.z - z) > 1.1 + e.hw || Math.abs(e.y - gy) > 2.5) continue;
        once.add(e);
        this.chomp(e.x, e.z);
        this.later(0.12, () => this.strike((ex, ey, ez, en) => en === e, 2, { launch: 8, stun: 0.6, burst: ['#7fd6ff', '#ffffff'] }));
      }
      if (this.strikeBoss(x, gy + 0.8, z, 2, 1, 0.5)) this.chomp(x, z);
    });
    this.game.audio.play('splash', { volume: 0.6, pitch: 3 });
    return 0.45;
  }

  // Jaws burst up out of the ground and snap shut.
  chomp(x, z, size = 1) {
    const gy = this.groundY(x, z), j = jawsMesh();
    j.position.set(x, gy, z);
    j.scale.setScalar(size);
    this.addFx(j, 0.6, (o, k) => {
      const rise = k < 0.2 ? easeOut(k / 0.2) : k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
      o.position.y = gy - 0.6 * size + rise * 1.1 * size;
      const open = k < 0.3 ? 1 : Math.max(0, 1 - (k - 0.3) / 0.12);
      for (const half of o.children) half.rotation.z = (half.userData.s > 0 ? 0 : Math.PI) + half.userData.s * (-Math.PI / 2 + 0.2 + open * 0.9);
    });
    this.later(0.35, () => { this.game.audio.play('bosshit', { volume: 0.7, pitch: -8 }); this.game.particles.burst(x, gy + 0.8, z, 10, ['#7fd6ff', '#ffffff'], 4); });
    this.word('CHOMP!', x, gy + 2.2, z, '#39a9ff');
    this.game.audio.play('splash', { volume: 0.5 });
  }

  // ---- Pack 2 super moves ------------------------------------------------------------------------
  // Paint Pal: MASTERPIECE — giant rainbow brush strokes painted out across the ground.
  super_artist() {
    const R = 7.5, dur = 1.8, h = this.hero, gy = this.groundY();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2, col = RAINBOW[i % 6];
      const strip = new THREE.Mesh(cached('strokeStrip', () => { const p = new THREE.PlaneGeometry(1, 1); p.rotateX(-Math.PI / 2); p.translate(0.5, 0, 0); return p; }), new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      const x0 = h.x, z0 = h.z;
      strip.position.set(x0, gy + 0.05 + i * 0.002, z0);
      strip.rotation.y = -a;
      this.addFx(strip, dur + 0.8, (o, k) => {
        const g = Math.min(1, k * 2.2 - i * 0.04);
        o.scale.set(Math.max(0.01, easeOut(Math.max(0, g)) * R), 1, 0.7 + Math.sin(k * 20 + i) * 0.05);
        o.material.opacity = k > 0.75 ? (1 - k) / 0.25 : 1;
        if (g > 0 && g < 1 && Math.random() < 0.5) this.game.particles.spawn(x0 + Math.cos(a) * g * R, gy + 0.3, z0 + Math.sin(a) * g * R, col, 0.5, 0.5, 0, 2, 0);
      });
    }
    for (const t of this.targets(R, 6)) this.later(0.3 + Math.random() * 0.6, () => this.splat(t.x, t.z, RAINBOW[Math.floor(Math.random() * 6)], 2.4));
    this.storm(R, 4, dur, 2, { stun: 1, burst: RAINBOW });
    this.word('MASTERPIECE!', h.x, h.y + 3.2, h.z, '#ff6fae');
    this.game.audio.play('splash', { volume: 1 });
    this.later(0.5, () => this.game.audio.play('magic'));
    return dur;
  }

  // Cowboy: RODEO ROUNDUP — a giant lasso spins overhead, drops over everyone and pulls them in.
  super_cowboy() {
    const R = 7, dur = 2, h = this.hero;
    this.pose('twirl', dur);
    const loop = withOutline(new THREE.Mesh(cached('bigLasso', () => new THREE.TorusGeometry(1, 0.03, 5, 48)), toon('#e0b36a')), 0.01);
    const caught = [];
    this.addFx(loop, dur, (o, k, dt) => {
      const hh = this.hero, gy = this.groundY();
      const r = k < 0.45 ? 0.6 + easeOut(k / 0.45) * R : Math.max(2.4, R * (1 - easeOut((k - 0.55) / 0.45)));
      const y = k < 0.45 ? hh.y + 2.6 : k < 0.55 ? hh.y + 2.6 - (k - 0.45) / 0.1 * 2.2 : gy + 0.4;
      o.position.set(hh.x, y, hh.z);
      o.rotation.set(Math.PI / 2, 0, k * 30);
      o.scale.set(r, r, 1);
      o.material && (o.material.opacity = 1);
      if (k > 0.55) {
        if (!caught.length) for (const e of this.game.enemies.list) if (e.alive && Math.hypot(e.x - hh.x, e.z - hh.z) < R) { caught.push(e); e.stun = Math.max(e.stun || 0, 2); }
        for (const e of caught) {
          if (!e.alive) continue;
          e.harmlessUntil = (this.game.time || 0) + 0.8;
          // The loop tightens around them, but they end up in a ring a couple of steps away.
          const dx = e.x - hh.x, dz = e.z - hh.z, d = Math.hypot(dx, dz) || 1, keep = Math.max(r * 0.9, 2.2 + e.hw);
          if (d > keep) { e.x = hh.x + dx / d * keep; e.z = hh.z + dz / d * keep; }
        }
      }
      if (Math.random() < 0.3) this.game.particles.spawn(hh.x + (Math.random() - 0.5) * r * 2, y, hh.z + (Math.random() - 0.5) * r * 2, '#e0b36a', 0.3, 0.4);
    });
    this.later(dur * 0.95, () => {
      const hh = this.hero;
      this.strike((x, y, z) => Math.hypot(x - hh.x, z - hh.z) < R, 6, { launch: 11, stun: 1, burst: ['#e0b36a', '#ffc72c', '#ffffff'], push: 2.5 });
      this.strikeBoss(hh.x, hh.y + 1, hh.z, 3, R);
      this.ring(hh.x, this.groundY() + 0.1, hh.z, 3, '#e0b36a', 0.5);
      this.game.rig.shake(0.3);
      this.game.audio.play('stomp');
    });
    this.later(0.2, () => this.storm(R, 2, dur * 0.6, 1, { burst: ['#e0b36a'] }));
    this.word('YEEHAW!', h.x, h.y + 3.4, h.z, '#e0b36a');
    for (let i = 0; i < 4; i++) this.later(i * 0.3, () => this.game.audio.play('whoosh', { volume: 0.5, pitch: 6 - i }));
    return dur;
  }

  // Magician: TA-DA — a puff of smoke on every scribble, and out fly white doves.
  super_magician() {
    const R = 7.5, dur = 1.8, h = this.hero, f = forwardOf(h.yaw);
    // A giant top hat with a rabbit popping out, in front of him.
    const hat = new THREE.Group();
    const crown = withOutline(new THREE.Mesh(cached('bigHat', () => new THREE.CylinderGeometry(0.55, 0.5, 1, 16, 1, true)), new THREE.MeshToonMaterial({ color: '#25222c', side: THREE.DoubleSide })), 0.03);
    const brim = withOutline(new THREE.Mesh(cached('bigHatBrim', () => new THREE.CylinderGeometry(0.85, 0.85, 0.06, 20)), toon('#25222c')), 0.03);
    const band = new THREE.Mesh(cached('bigHatBand', () => new THREE.CylinderGeometry(0.56, 0.52, 0.18, 16, 1, true)), toon('#e8453c'));
    crown.position.y = 0.5; brim.position.y = 0.97; band.position.y = 0.2;
    const rabbit = new THREE.Group();
    const rh = withOutline(new THREE.Mesh(cached('rabbitHead', () => new THREE.SphereGeometry(0.28, 12, 8)), toon('#ffffff')), 0.02);
    for (const s of [1, -1]) { const ear = withOutline(new THREE.Mesh(cached('rabbitEar', () => { const c = new THREE.SphereGeometry(0.1, 8, 6); c.scale(0.7, 2.6, 0.5); return c; }), toon('#ffffff')), 0.02); ear.position.set(0, 0.42, s * 0.12); ear.rotation.x = s * 0.2; rabbit.add(ear); }
    const nose = new THREE.Mesh(cached('rabbitNose', () => new THREE.SphereGeometry(0.05, 6, 4)), toon('#ff8cc6'));
    nose.position.set(0.27, 0, 0);
    rabbit.add(rh, nose);
    hat.add(crown, brim, band, rabbit);
    hat.rotation.x = Math.PI; // upside down, like a magician's
    const hx = h.x + f.x * 1.8, hz = h.z + f.z * 1.8, gy = this.groundY(hx, hz);
    this.addFx(hat, dur, (o, k) => {
      o.position.set(hx, gy + 1, hz);
      o.rotation.y = -h.yaw;
      o.scale.setScalar(k < 0.12 ? easeOut(k / 0.12) : k > 0.85 ? (1 - k) / 0.15 : 1);
      rabbit.position.y = -(k < 0.3 ? 0 : Math.min(1, (k - 0.3) / 0.12) * 1.1 + Math.sin(k * 20) * 0.05) + 0.2;
    });
    // Smoke on every scribble in range, then a dove flies up out of it.
    for (const [i, t] of this.targets(R, 6).entries()) {
      this.later(0.3 + i * 0.08, () => {
        const ty = this.groundY(t.x, t.z);
        for (let q = 0; q < 5; q++) this.puff(t.x, ty + 0.6, t.z, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, { life: 0.8, s0: 0.3, s1: 1.1, ramp: ['#ffffff', '#e6d6ff', '#b8b0cc'], normal: true, drag: 3 });
        const dove = doveMesh(), a = Math.random() * Math.PI * 2;
        this.addFx(dove, 1.4, (o, k, dt) => {
          o.position.set(t.x + Math.cos(a) * k * 3, ty + 0.8 + k * 5, t.z + Math.sin(a) * k * 3);
          o.rotation.set(0, -a, 0.4);
          for (const w of o.userData.wings) w.rotation.x = w.userData.s * Math.sin(k * 40) * 0.8;
          if (k > 0.8) o.scale.setScalar(Math.max(0.01, (1 - k) / 0.2));
        });
        this.game.audio.play('pop', { volume: 0.5, pitch: 6 });
      });
    }
    this.storm(R, 3, dur * 0.7, 2, { delay: 0.3, burst: ['#ffffff', '#e6d6ff'] });
    this.word('TA-DA!', h.x, h.y + 3.2, h.z, '#b76ef0');
    this.game.audio.play('magic');
    return dur;
  }

  // Rock Star: ENCORE — giant speakers pop up and blast rings of sound all around.
  super_rocker() {
    const R = 7.5, dur = 2.2, h = this.hero, r = rightOf(h.yaw);
    this.pose('strum', dur);
    for (const s of [1, -1]) {
      const spk = speakerMesh(), x = h.x + r.x * s * 2.2, z = h.z + r.z * s * 2.2, gy = this.groundY(x, z);
      spk.rotation.y = h.yaw;
      this.addFx(spk, dur, (o, k) => {
        o.position.set(x, gy, z);
        const pop = k < 0.12 ? easeOut(k / 0.12) : k > 0.88 ? (1 - k) / 0.12 : 1;
        const thump = 1 + Math.max(0, Math.sin(k * 40)) * 0.06;
        o.scale.set(pop * thump, pop * thump, pop * thump);
      });
    }
    for (let i = 0; i < 6; i++) {
      this.later(0.15 + i * 0.3, () => {
        const hh = this.hero, gy = this.groundY();
        const ring = new THREE.Mesh(cached('encoreRing', () => { const t = new THREE.TorusGeometry(1, 0.06, 6, 40); t.rotateX(Math.PI / 2); return t; }), fadeMat(['#ff6fae', '#ffe14d', '#7fe3f5'][i % 3], 0.9, true));
        ring.position.set(hh.x, gy + 1, hh.z);
        this.addFx(ring, 0.6, (o, k) => { o.scale.set(0.5 + k * R, 1 + k * 2, 0.5 + k * R); o.material.opacity = 0.9 * (1 - k); });
        this.notes(hh.x, hh.y + 1.5, hh.z, 3, 2);
        this.game.audio.play('laser', { volume: 0.4, pitch: -14 + i * 2 });
        this.game.heroModel.strum = 1;
      });
    }
    this.storm(R, 5, dur, 2, { stun: 1.5, push: 2.5, burst: ['#ff6fae', '#ffe14d', '#7fe3f5'] });
    this.word('ROCK ON!', h.x, h.y + 3.4, h.z, '#ff6fae');
    this.game.audio.play('disco');
    return dur;
  }

  // Shark: FEEDING FRENZY — the ground floods and sharks leap out all around.
  super_shark() {
    const R = 7.5, dur = 2, h = this.hero, gy = this.groundY();
    const water = new THREE.Mesh(cached('flood', () => { const c = new THREE.CircleGeometry(1, 40); c.rotateX(-Math.PI / 2); return c; }), new THREE.MeshBasicMaterial({ color: '#39a9ff', transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.around(water, dur + 0.3, (o, k) => { o.position.y += 0.06; o.scale.setScalar(Math.min(1, k * 3) * R); o.material.opacity = 0.6 * (k > 0.8 ? (1 - k) / 0.2 : 1); });
    for (let i = 0; i < 3; i++) this.later(i * 0.5, () => this.ring(this.hero.x, gy + 0.1, this.hero.z, R, '#bfefff', 0.6));
    for (const [i, t] of this.targets(R, 7).entries()) {
      this.later(0.3 + i * 0.16, () => {
        const shark = sharkMesh(), a = Math.random() * Math.PI * 2, ty = this.groundY(t.x, t.z);
        const x0 = t.x - Math.cos(a) * 1.4, z0 = t.z - Math.sin(a) * 1.4;
        this.addFx(shark, 0.8, (o, k) => {
          o.position.set(x0 + Math.cos(a) * 2.8 * k, ty - 0.3 + Math.sin(k * Math.PI) * 2.4, z0 + Math.sin(a) * 2.8 * k);
          o.rotation.set(0, -a, Math.cos(k * Math.PI) * 0.9);
          if (k < 0.05 || k > 0.95) this.game.particles.burst(o.position.x, ty + 0.2, o.position.z, 8, ['#ffffff', '#7fd6ff'], 4);
        });
        this.later(0.35, () => this.chomp(t.x, t.z, 0.8));
        this.game.audio.play('splash', { volume: 0.6 });
      });
    }
    this.storm(R, 4, dur, 2, { delay: 0.4, launch: 7, burst: ['#7fd6ff', '#ffffff'] });
    this.word('FEEDING FRENZY!', h.x, h.y + 3.4, h.z, '#39a9ff');
    this.game.audio.play('splash', { volume: 1 });
    return dur;
  }

  // ==== Super-move showpieces =================================================================
  // On top of each super's own effect, a signature bit of spectacle and chaos: something giant
  // turns up, and knocked-out scribbles sometimes turn into little critters that hop away.

  // A tiny cartoon critter (frog, bunny, dove, chick) that pops out of a knocked-out scribble and
  // hops (or flutters) away, then vanishes in a puff.
  critterPop(x, y, z, kind) {
    const g = new THREE.Group();
    const body = (c, r, sx = 1, sy = 1, sz = 1) => { const m = withOutline(new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), toon(c)), 0.02); m.scale.set(sx, sy, sz); return m; };
    const eye = (px, py, pz, r = 0.07) => { const e = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), toon('#ffffff')); e.position.set(px, py, pz); const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 6, 4), toon(INK)); p.position.set(r * 0.6, 0, 0); e.add(p); return e; };
    if (kind === 'frog') {
      const b = body('#62d66b', 0.3, 1.2, 0.8, 1); b.position.y = 0.25; g.add(b);
      for (const s of [-1, 1]) { const bump = body('#62d66b', 0.12); bump.position.set(0.15, 0.48, s * 0.13); g.add(bump, eye(0.2, 0.5, s * 0.13)); }
    } else if (kind === 'bunny') {
      const b = body('#ffffff', 0.28, 1, 1.1, 1); b.position.y = 0.3; g.add(b);
      const hd = body('#ffffff', 0.2); hd.position.set(0.22, 0.6, 0); g.add(hd);
      for (const s of [-1, 1]) { const ear = withOutline(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.32, 3, 6), toon('#ffffff')), 0.02); ear.position.set(0.18, 0.95, s * 0.08); ear.rotation.x = s * 0.2; g.add(ear, eye(0.38, 0.65, s * 0.08, 0.05)); }
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), toon('#ff8fc8')); nose.position.set(0.42, 0.58, 0); g.add(nose);
    } else if (kind === 'dove') {
      const b = body('#ffffff', 0.22, 1.4, 0.9, 0.9); b.position.y = 0.3; g.add(b);
      for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.25), toon('#ffffff', { side: THREE.DoubleSide })); w.position.set(0, 0.38, s * 0.28); w.rotation.x = Math.PI / 2; w.userData.wing = s; g.add(w); }
      g.add(eye(0.26, 0.38, 0.08, 0.04));
    } else { // chick
      const b = body('#ffe14d', 0.25); b.position.y = 0.25; g.add(b);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 6), toon('#ffa53a')); beak.rotation.z = -Math.PI / 2; beak.position.set(0.28, 0.3, 0); g.add(beak);
      for (const s of [-1, 1]) g.add(eye(0.18, 0.38, s * 0.1, 0.05));
    }
    if (this.fp() && Math.hypot(x - this.hero.x, z - this.hero.z) < 2.5) { const f = forwardOf(this.hero.yaw), sd = (Math.random() - 0.5) * 3; x = this.hero.x + f.x * 3 - f.z * sd; z = this.hero.z + f.z * 3 + f.x * sd; y = Math.min(y, this.hero.y + 1); }
    const a = Math.random() * Math.PI * 2, side = this.game.rig.view === 'side';
    const dir = side ? { x: Math.random() < 0.5 ? -1 : 1, z: 0 } : { x: Math.cos(a), z: Math.sin(a) };
    g.rotation.y = Math.atan2(-dir.z, dir.x);
    const gy = this.groundY(x, z), flying = kind === 'dove';
    this.addFx(g, 1.6, (o, k) => {
      const d = k * 3.5;
      o.position.set(x + dir.x * d, flying ? y + k * 5 : gy + Math.abs(Math.sin(k * 14)) * 0.8, z + dir.z * d);
      o.children.forEach((c) => { if (c.userData.wing) c.rotation.x = Math.PI / 2 + Math.sin(k * 50) * 0.8 * c.userData.wing; });
      o.scale.setScalar(k < 0.1 ? easeOut(k / 0.1) * 1.4 : k > 0.85 ? Math.max(0.01, (1 - k) / 0.15) * 1.4 : 1.4);
    });
    this.game.particles.burst(x, y, z, 12, ['#ffffff', '#fff4c0'], 4);
  }

  // Something giant rising out of the ground (or growing where it stands) and sinking away again.
  giant(obj, x, z, dur, { rise = 0.2, fall = 0.2, spin = 0, tick = null } = {}) {
    const gy = this.groundY(x, z);
    obj.position.set(x, gy, z);
    this.addFx(obj, dur, (o, k, dt) => {
      const s = k < rise ? easeOut(k / rise) : k > 1 - fall ? Math.max(0.01, (1 - k) / fall) : 1;
      o.scale.setScalar(s * (o.userData.size || 1));
      if (spin) o.rotation.y += spin * dt;
      tick?.(o, k, dt, gy);
    });
    return obj;
  }

  // In first person the camera is in his head: effects that burst out of him start a little way out
  // (and lower), so they don't fill the whole screen.
  fp() { return this.game.rig.firstPerson > 0.5; }

  // Where to put something giant so the camera can see it: off to his side (behind the running
  // lane in the side view), a little ahead of him.
  beside(dist = 4.5) {
    const h = this.hero, f = forwardOf(h.yaw);
    if (this.game.rig.view === 'side') return { x: h.x + 1.5, z: h.z - dist };
    const r = rightOf(h.yaw);
    return { x: h.x + r.x * dist + f.x * 1.5, z: h.z + r.z * dist + f.z * 1.5 };
  }

  // Build a quick cartoon mesh: a toon material with an ink outline.
  toonMesh(geo, color, opts, outline = 0.03) { return withOutline(new THREE.Mesh(geo, toon(color, opts)), outline); }

  // Rain things down on every scribble around (and some random spots).
  rain(R, n, make, onHit, opts = {}) {
    for (const [i, t] of this.targets(R, n).entries()) this.drop(make(i), t.x, t.z, (opts.delay || 0.2) + i * (opts.gap || 0.1), opts.fall || 0.5, onHit, opts);
  }

  // Snow: a giant snowman rises behind him and lobs snowballs everywhere.
  extra_snow() {
    const h = this.hero, { x, z } = this.beside(5);
    const man = new THREE.Group();
    [[1.2, 1.1], [0.9, 2.9], [0.65, 4.2]].forEach(([r, y]) => { const b = this.toonMesh(new THREE.SphereGeometry(r, 16, 12), '#ffffff'); b.position.y = y; man.add(b); });
    const nose = this.toonMesh(new THREE.ConeGeometry(0.15, 0.7, 8), '#ff8a1c'); nose.rotation.z = -Math.PI / 2; nose.position.set(0.9, 4.2, 0); man.add(nose);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), toon(INK)); e.position.set(0.55, 4.45, s * 0.25); man.add(e); }
    const hat = this.toonMesh(new THREE.CylinderGeometry(0.45, 0.45, 0.8, 14), '#2a2f36'); hat.position.y = 5.1; man.add(hat);
    const brim = this.toonMesh(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 16), '#2a2f36'); brim.position.y = 4.75; man.add(brim);
    man.rotation.y = h.yaw;
    this.giant(man, x, z, 2.4, { rise: 0.15, tick: (o, k) => { o.rotation.z = Math.sin(k * 25) * 0.05; } });
    this.rain(8, 8, () => { const s = this.toonMesh(new THREE.SphereGeometry(0.45, 12, 9), '#ffffff'); return s; }, (x2, y2, z2) => { this.blast(x2, y2, z2, ['#ffffff', '#bfefff', '#7fd6ff'], 2); this.iceSpike(x2, z2); }, { delay: 0.5, gap: 0.12, from: 6, slant: -3 });
  }

  // Dragon: a spiralling tornado of fire, and fire geysers bursting up under everyone.
  extra_dragon() {
    const gy = this.groundY();
    for (let i = 0; i < 40; i++) this.later(i * 0.03, () => {
      const hh = this.hero, a = i * 0.7, r = 0.6 + (i % 5) * 0.15, f = this.fp() ? forwardOf(hh.yaw) : { x: 0, z: 0 };
      this.puff(hh.x + f.x * 4.5 + Math.cos(a) * r, gy + 0.3, hh.z + f.z * 4.5 + Math.sin(a) * r, -Math.sin(a) * 3, 7 + Math.random() * 3, Math.cos(a) * 3,
        { life: 0.8, s0: 0.3, s1: 1.1, ramp: ['#fff8c2', '#ffd23f', '#ff8a1c', '#ff4b2b'], drag: 0.6, buoy: 2, fire: true });
    });
    for (const [i, t] of this.targets(8, 6).entries()) this.later(0.3 + i * 0.12, () => {
      const y = this.groundY(t.x, t.z);
      for (let q = 0; q < 6; q++) this.puff(t.x, y + 0.2, t.z, (Math.random() - 0.5) * 1.2, 8 + Math.random() * 4, (Math.random() - 0.5) * 1.2, { life: 0.7, s0: 0.3, s1: 1, ramp: ['#fff8c2', '#ffd23f', '#ff8a1c', '#ff4b2b'], drag: 1, buoy: 1, fire: true });
      this.game.audio.play('flame', { volume: 0.5 });
    });
    this.game.rig.shake(0.4);
  }

  // Phoenix: flaming feathers rain down all around, and a rebirth burst of light.
  extra_phoenix() {
    this.rain(8, 10, () => { const f = featherMesh(); f.scale.setScalar(1.4); return f; }, (x, y, z) => {
      this.blast(x, y, z, ['#ff8a1c', '#ffe14d', '#ffffff'], 1.8);
      for (let q = 0; q < 3; q++) this.puff(x, y + 0.3, z, (Math.random() - 0.5) * 2, 2, (Math.random() - 0.5) * 2, { life: 0.6, s0: 0.3, s1: 0.9, ramp: ['#fff8c2', '#ffd23f', '#ff8a1c'], fire: true });
    }, { delay: 0.6, gap: 0.08, from: 12, slant: 2 });
    this.later(1.1, () => { const hh = this.hero, flash = glowSprite('#ffe14d', 2, 1); flash.position.set(hh.x, hh.y + 1.4, hh.z); this.addFx(flash, 0.6, (o, k) => { o.scale.setScalar(2 + k * 14); o.material.opacity = 1 - k; }); this.game.audio.play('magic'); });
  }

  // Wizard: a pillar of light from the sky, and every scribble it beats turns into a frog.
  extra_wizard() {
    this.koForm = 'frog';
    const hh = this.hero, beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.4, 30, 20, 1, true), fadeMat('#e7b6ff', 0.5, true));
    this.giant(beam, hh.x, hh.z, 1.6, { rise: 0.1, fall: 0.3, spin: 2, tick: (o, k, dt, gy) => { o.position.y = gy + 15; o.material.opacity = 0.5 * (1 - k); } });
    const hat = new THREE.Group();
    const cone = this.toonMesh(new THREE.ConeGeometry(1.4, 3.4, 16), '#6f4ad0'); cone.position.y = 1.7; hat.add(cone);
    const brim = this.toonMesh(new THREE.CylinderGeometry(2.2, 2.2, 0.2, 20), '#6f4ad0'); hat.add(brim);
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.ShapeGeometry(starShape(0.25, 0.1)), fadeMat('#ffe14d', 1)); const a = i * 1.3; s.position.set(Math.cos(a) * 0.9, 0.8 + i * 0.45, Math.sin(a) * 0.9); s.lookAt(Math.cos(a) * 3, 0.8 + i * 0.45, Math.sin(a) * 3); hat.add(s); }
    this.giant(hat, hh.x, hh.z, 1.8, { rise: 0.2, fall: 0.25, spin: 5, tick: (o, k, dt, gy) => { const h2 = this.hero; o.position.set(h2.x, gy + 5 + Math.sin(k * 10) * 0.3, h2.z); } });
  }

  // Ninja: smoke bombs pop all round, and a ring of giant shuriken spin out.
  extra_ninja() {
    for (const t of this.targets(6, 6)) this.later(Math.random() * 0.5, () => { const y = this.groundY(t.x, t.z); for (let q = 0; q < 5; q++) this.puff(t.x, y + 0.4, t.z, (Math.random() - 0.5) * 3, 1 + Math.random(), (Math.random() - 0.5) * 3, { life: 0.9, s0: 0.4, s1: 1.6, ramp: ['#e0e0f0', '#9a9ab0'], normal: true }); this.game.audio.play('pop', { volume: 0.4, pitch: -6 }); });
    const ring = new THREE.Group(), stars = [];
    for (let i = 0; i < 8; i++) { const s = this.toonMesh(new THREE.ExtrudeGeometry(starShape(0.55, 0.18, 4), { depth: 0.08, bevelEnabled: false }), '#c9d1dd', { emissive: '#5fe8ff', emissiveIntensity: 0.3 }, 0.02); s.rotation.x = -Math.PI / 2; s.userData.a = i / 8 * Math.PI * 2; ring.add(s); stars.push(s); }
    this.around(ring, 1.3, (o, k, dt) => { const r = 1 + easeOut(k) * 7; for (const s of stars) { s.userData.a += dt * 3; s.position.set(Math.cos(s.userData.a) * r, 1.1, Math.sin(s.userData.a) * r); s.rotation.z += dt * 25; } o.scale.setScalar(k > 0.85 ? (1 - k) / 0.15 : 1); });
  }

  // Mech: target reticles lock on to everyone, then a giant robot fist punches down from the sky.
  extra_mech() {
    for (const t of this.targets(8, 6)) {
      const ret = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), fadeMat('#ff2d55', 1)); ret.rotation.x = -Math.PI / 2;
      const y = this.groundY(t.x, t.z); ret.position.set(t.x, y + 0.1, t.z);
      this.addFx(ret, 0.9, (o, k) => { o.scale.setScalar(1.8 - k); o.rotation.z += 0.1; o.material.opacity = Math.floor(k * 10) % 2 ? 1 : 0.35; });
    }
    this.later(1.1, () => {
      const hh = this.hero, fist = new THREE.Group();
      const arm = this.toonMesh(new THREE.BoxGeometry(1.6, 6, 1.6), '#8a93a6'); arm.position.y = 4; fist.add(arm);
      const hand = this.toonMesh(new THREE.BoxGeometry(2.6, 2.2, 2.6), '#39d7ff'); fist.add(hand);
      const f = forwardOf(hh.yaw), x = hh.x + f.x * 3, z = hh.z + f.z * 3, gy = this.groundY(x, z);
      fist.position.set(x, gy + 14, z);
      this.addFx(fist, 0.8, (o, k) => { o.position.y = gy + 1.1 + (1 - Math.min(1, k / 0.3)) ** 2 * 13; if (k > 0.8) o.scale.setScalar(Math.max(0.01, (1 - k) / 0.2)); });
      this.later(0.24, () => { this.blast(x, gy, z, ['#39d7ff', '#ffe14d', '#ffffff'], 5); this.game.rig.shake(0.6); this.game.audio.play('boom'); this.strike((ex, ey, ez) => Math.hypot(ex - x, ez - z) < 5, 3, { launch: 10 }); });
    });
  }

  // Pirate: a pirate ship sails across the sky firing, and gold coins shower down.
  extra_pirate() {
    const hh = this.hero, ship = new THREE.Group();
    const hull = this.toonMesh(new THREE.BoxGeometry(7, 1.6, 2.4), '#8a5a36'); ship.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.05, 0.25, 2.45), toon('#ffd23f')); stripe.position.y = 0.3; ship.add(stripe);
    const mast = this.toonMesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 6), '#5a3a22'); mast.position.y = 3; ship.add(mast);
    for (const [y, w] of [[2.6, 3.6], [4.3, 2.6]]) { const sail = this.toonMesh(new THREE.PlaneGeometry(0.1, 1).rotateZ(0), '#fff4e0', { side: THREE.DoubleSide }); sail.geometry = new THREE.PlaneGeometry(w, 1.4); sail.rotation.y = Math.PI / 2; sail.position.y = y; ship.add(sail); }
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.6), toon('#2a2f36', { side: THREE.DoubleSide })); flag.position.set(0.5, 5.6, 0); ship.add(flag);
    const gy = this.groundY(), x0 = hh.x - 16, x1 = hh.x + 16;
    this.addFx(ship, 2.2, (o, k) => {
      o.position.set(x0 + (x1 - x0) * k, gy + 11 + Math.sin(k * 12) * 0.4, hh.z - 6); o.rotation.z = Math.sin(k * 8) * 0.06;
      if (Math.random() < 0.12) { this.puff(o.position.x, o.position.y - 0.5, o.position.z + 1.3, 0, -1, 2, { life: 0.6, s0: 0.3, s1: 1, ramp: ['#ffffff', '#c8c0ba'], normal: true }); this.game.audio.play('boom', { volume: 0.3 }); }
    });
    this.rain(8, 14, () => { const c = this.toonMesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 14), '#ffd23f', { emissive: '#ffb400', emissiveIntensity: 0.3 }, 0.02); c.rotation.x = Math.PI / 2; return c; },
      (x, y, z) => { this.game.particles.burst(x, y + 0.3, z, 8, ['#ffd23f', '#ffffff'], 4); this.game.audio.play('sparkle', { volume: 0.5, pitch: 6 }); }, { delay: 0.4, gap: 0.09, from: 9, slant: 1 });
  }

  // Bee: a giant honey pot drops and splats sticky honey everywhere.
  extra_bee() {
    const hh = this.hero, f = forwardOf(hh.yaw), x = hh.x + f.x * 3.5, z = hh.z + f.z * 3.5;
    const pot = new THREE.Group();
    const body = this.toonMesh(new THREE.SphereGeometry(1.4, 18, 14), '#e0a860'); body.scale.y = 0.9; body.position.y = 1.2; pot.add(body);
    const rim = this.toonMesh(new THREE.CylinderGeometry(0.9, 1, 0.5, 18), '#c98a4b'); rim.position.y = 2.4; pot.add(rim);
    const honey = this.toonMesh(new THREE.SphereGeometry(0.9, 14, 10), '#ffb400', { emissive: '#ffb400', emissiveIntensity: 0.3 }); honey.scale.y = 0.5; honey.position.y = 2.6; pot.add(honey);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.1, 6, 24), toon('#ffffff')); band.rotation.x = Math.PI / 2; band.position.y = 1.3; pot.add(band);
    this.drop(pot, x, z, 0.3, 0.45, (x2, y2, z2) => {
      this.blast(x2, y2, z2, ['#ffb400', '#ffe14d', '#ffffff'], 6);
      this.splat(x2, z2, '#ffb400', 9);
      this.game.rig.shake(0.4);
      this.game.audio.play('splash', { volume: 1, pitch: -6 });
      this.strike((ex, ey, ez) => Math.hypot(ex - x2, ez - z2) < 6, 2, { stun: 3 });
    }, { from: 12, slant: 0 });
  }

  // Chicken Pal: a GIANT chicken lands with a thud and lays a giant egg that hatches a flock of chicks.
  extra_flock() {
    const hh = this.hero, f = forwardOf(hh.yaw), { x, z } = this.beside(5);
    const big = hasModel('weapon_chicken') ? makeMergedModel('weapon_chicken') : this.toonMesh(new THREE.SphereGeometry(1, 12, 10), '#ffffff');
    big.userData.size = 6; big.rotation.y = hh.yaw;
    this.drop(big, x, z, 0.1, 0.4, (x2, y2, z2) => {
      this.giant(big, x2, z2, 1.8, { rise: 0.01, fall: 0.2, tick: (o, k) => { o.position.y += Math.abs(Math.sin(k * 20)) * 0.3; } });
      this.blast(x2, y2, z2, ['#ffffff', '#fff1c9', '#ff4d4d'], 5); this.game.rig.shake(0.5); this.game.audio.play('cluck'); this.game.audio.play('stomp');
      this.later(0.6, () => {
        const egg = this.toonMesh(new THREE.SphereGeometry(0.9, 14, 12), '#fff8e8'); egg.scale.y = 1.25;
        this.giant(egg, x2 + f.x * 2, z2 + f.z * 2, 0.9, { rise: 0.2, fall: 0.05, tick: (o, k, dt, gy) => { o.position.y = gy + 1.1; o.rotation.z = Math.sin(k * 40) * 0.25 * k; } });
        this.later(0.85, () => { for (let i = 0; i < 6; i++) this.critterPop(x2 + f.x * 2, this.groundY(x2, z2) + 0.5, z2 + f.z * 2, 'chick'); this.game.audio.play('pop'); });
      });
    }, { from: 14, slant: 0 });
  }

  // Knight: a giant sword falls from the sky and plunges into the ground in a flash of light.
  extra_knight() {
    const hh = this.hero, f = forwardOf(hh.yaw), x = hh.x + f.x * 3, z = hh.z + f.z * 3;
    const sword = new THREE.Group();
    const blade = this.toonMesh(new THREE.BoxGeometry(0.5, 6, 0.15), '#e8eef6', { emissive: '#ffffff', emissiveIntensity: 0.3 }); blade.position.y = 3; sword.add(blade);
    const tip = this.toonMesh(new THREE.ConeGeometry(0.36, 0.8, 4), '#e8eef6'); tip.rotation.x = Math.PI; tip.position.y = -0.4; tip.scale.z = 0.3; sword.add(tip);
    const guard = this.toonMesh(new THREE.BoxGeometry(2.2, 0.3, 0.4), '#ffc72c'); guard.position.y = 6; sword.add(guard);
    const grip = this.toonMesh(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8), '#8a1f2a'); grip.position.y = 6.8; sword.add(grip);
    const gem = this.toonMesh(new THREE.SphereGeometry(0.28, 10, 8), '#4aa8ff', { emissive: '#4aa8ff', emissiveIntensity: 0.5 }); gem.position.y = 7.5; sword.add(gem);
    this.drop(sword, x, z, 0.2, 0.35, (x2, y2, z2) => {
      sword.position.set(x2, y2 - 0.6, z2);
      this.giant(sword, x2, z2, 1.4, { rise: 0.01, fall: 0.25, tick: (o, k, dt, gy) => { o.position.y = gy - 0.6; } });
      const flash = glowSprite('#fff4c0', 4, 1); flash.position.set(x2, y2 + 3, z2); this.addFx(flash, 0.5, (o, k) => { o.scale.setScalar(4 + k * 16); o.material.opacity = 1 - k; });
      this.blast(x2, y2, z2, ['#ffc72c', '#ffffff', '#4aa8ff'], 6); this.game.rig.shake(0.55); this.game.audio.play('bosshit', { pitch: -8 });
    }, { from: 16, slant: 0 });
  }

  // Chef: a giant cooking pot boils over and vegetables go flying everywhere.
  extra_chef() {
    const { x, z } = this.beside(5);
    const pot = new THREE.Group();
    const body = this.toonMesh(new THREE.CylinderGeometry(1.6, 1.4, 2, 20), '#8a93a6'); body.position.y = 1; pot.add(body);
    const soup = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), toon('#f4a13a')); soup.rotation.x = -Math.PI / 2; soup.position.y = 1.95; pot.add(soup);
    for (const s of [-1, 1]) { const hnd = this.toonMesh(new THREE.TorusGeometry(0.35, 0.1, 6, 12), '#2a2f36'); hnd.position.set(0, 1.5, s * 1.6); hnd.rotation.y = Math.PI / 2; pot.add(hnd); }
    this.giant(pot, x, z, 2, { rise: 0.12, fall: 0.15, tick: (o, k) => { o.rotation.z = Math.sin(k * 60) * 0.04; if (Math.random() < 0.4) this.game.particles.spawn(o.position.x + (Math.random() - 0.5) * 2, o.position.y + 2.1, o.position.z + (Math.random() - 0.5) * 2, '#ffffff', 0.5, 0.6, 0, 2, 0); } });
    const veg = [['cone', '#ff8a1c'], ['ball', '#62d66b'], ['ball', '#e8453c'], ['cone', '#ff8a1c'], ['ball', '#ffe14d']];
    for (let i = 0; i < 14; i++) this.later(0.3 + i * 0.07, () => {
      const [shape, c] = veg[i % veg.length], m = this.toonMesh(shape === 'cone' ? new THREE.ConeGeometry(0.2, 0.8, 8) : new THREE.SphereGeometry(0.3, 10, 8), c, undefined, 0.02);
      const a = Math.random() * 6.3, sp = 4 + Math.random() * 3, gy = this.groundY(x, z);
      let px = x, py = gy + 2, pz = z, vy = 9 + Math.random() * 3; const vx = Math.cos(a) * sp, vz = Math.sin(a) * sp;
      this.addFx(m, 1.4, (o, k, dt) => { vy -= 20 * dt; px += vx * dt; py = Math.max(this.groundY(px, pz) + 0.2, py + vy * dt); pz += vz * dt; o.position.set(px, py, pz); o.rotation.x += dt * 10; o.rotation.z += dt * 7; });
    });
  }

  // Donut Crew: a GIANT donut rolls round in a circle, and sprinkles rain from the sky.
  extra_donut() {
    const d = donutMesh(); d.userData.size = 4.5;
    this.around(d, 1.8, (o, k, dt, hh) => { const a = k * Math.PI * 3, r = 5; o.position.x += Math.cos(a) * r; o.position.z += Math.sin(a) * r; o.position.y += 1.8; o.rotation.set(Math.PI / 2, 0, 0); o.rotation.y = -a; o.children[0] && (o.children[0].rotation.z -= dt * 10); o.scale.setScalar(4.5 * (k < 0.1 ? k / 0.1 : k > 0.9 ? (1 - k) / 0.1 : 1)); if (Math.random() < 0.5) this.game.particles.spawn(o.position.x, o.position.y - 1.5, o.position.z, RAINBOW[Math.floor(Math.random() * 6)], 0.4, 0.5); });
    for (let i = 0; i < 60; i++) this.later(Math.random() * 1.6, () => { const hh = this.hero, a = Math.random() * 6.3, r = Math.random() * 8; this.game.particles.spawn(hh.x + Math.cos(a) * r, hh.y + 8, hh.z + Math.sin(a) * r, RAINBOW[i % 6], 0.35, 1.2, 0, -6, 0, 6); });
  }

  // Super Kid: floats up with sonic booms, then a double beam down makes a glowing crater.
  extra_super() {
    const h = this.hero; h.vy = Math.max(h.vy, 10); h.onGround = false;
    for (let i = 0; i < 4; i++) this.later(i * 0.25, () => { const hh = this.hero, r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 32), fadeMat('#ffffff', 0.9)); r.rotation.x = Math.PI / 2; r.position.set(hh.x, hh.y + 0.5, hh.z); this.addFx(r, 0.5, (o, k) => { o.scale.setScalar(1 + k * 6); o.material.opacity = 0.9 * (1 - k); }); this.game.audio.play('whoosh', { volume: 0.5, pitch: 6 - i }); });
    this.later(1.0, () => { const hh = this.hero, gy = this.groundY(); const crater = new THREE.Mesh(new THREE.CircleGeometry(4, 32), fadeMat('#ff4d6d', 0.6, true)); crater.rotation.x = -Math.PI / 2; crater.position.set(hh.x, gy + 0.08, hh.z); this.addFx(crater, 1.2, (o, k) => { o.material.opacity = 0.6 * (1 - k); o.scale.setScalar(0.4 + easeOut(Math.min(1, k * 4))); }); this.blast(hh.x, gy, hh.z, ['#ff4d6d', '#ffe14d', '#ffffff'], 6); this.game.rig.shake(0.5); this.game.audio.play('boom'); });
  }

  // Smash: boulders burst up out of the ground and go tumbling through the air.
  extra_smash() {
    for (let i = 0; i < 12; i++) this.later(0.15 + (i % 3) * 0.4 + Math.random() * 0.1, () => {
      const hh = this.hero, a = Math.random() * 6.3, r = 1.5 + Math.random() * 6, x = hh.x + Math.cos(a) * r, z = hh.z + Math.sin(a) * r, gy = this.groundY(x, z);
      const rock = this.toonMesh(new THREE.IcosahedronGeometry(0.5 + Math.random() * 0.5, 0), Math.random() < 0.5 ? '#9b7653' : '#8a93a6', { flatShading: true });
      let py = gy, vy = 10 + Math.random() * 5; const vx = Math.cos(a) * 2, vz = Math.sin(a) * 2; let px = x, pz = z;
      this.addFx(rock, 1.4, (o, k, dt) => { vy -= 22 * dt; px += vx * dt; pz += vz * dt; py = Math.max(gy + 0.3, py + vy * dt); o.position.set(px, py, pz); o.rotation.x += dt * 6; o.rotation.y += dt * 4; if (k > 0.85) o.scale.setScalar(Math.max(0.01, (1 - k) / 0.15)); });
      this.game.particles.burst(x, gy + 0.3, z, 8, ['#9b7653', '#62d66b'], 5);
    });
  }

  // Disco: spotlights sweep down from the sky and confetti cannons fire.
  extra_disco() {
    for (let i = 0; i < 4; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.3, 14, 20, 1, true), fadeMat(RAINBOW[(i * 2) % 6], 0.16, true));
      cone.geometry.translate(0, -7, 0);
      this.around(cone, 2.4, (o, k) => { const a = i * 1.57 + k * 7; o.position.y += 14; o.rotation.set(Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45); o.material.opacity = 0.16 * (k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1); });
    }
    for (let i = 0; i < 6; i++) this.later(0.2 + i * 0.3, () => { const hh = this.hero, a = i * 1.1; this.game.particles.burst(hh.x + Math.cos(a) * 4, hh.y + 0.5, hh.z + Math.sin(a) * 4, 40, [...RAINBOW, '#ffffff'], 9); this.game.audio.play('pop', { pitch: i }); });
  }

  // Boxing Gloves: the ropes of a boxing ring pop up, then a giant glove smashes down: K.O.!
  extra_boxer() {
    const ropes = new THREE.Group();
    for (let j = 0; j < 3; j++) { const rope = new THREE.Mesh(new THREE.TorusGeometry(6, 0.07, 5, 4), toon(['#ff3b3b', '#ffffff', '#4aa8ff'][j])); rope.rotation.x = Math.PI / 2; rope.rotation.z = Math.PI / 4; rope.position.y = 0.6 + j * 0.5; ropes.add(rope); }
    for (let q = 0; q < 4; q++) { const post = this.toonMesh(new THREE.CylinderGeometry(0.15, 0.15, 2, 8), '#ffd23f'); const a = Math.PI / 4 + q * Math.PI / 2; post.position.set(Math.cos(a) * 6, 1, Math.sin(a) * 6); ropes.add(post); }
    const hh = this.hero, gy0 = this.groundY();
    this.giant(ropes, hh.x, hh.z, 2, { rise: 0.12, fall: 0.15 });
    this.game.audio.play('bell', { volume: 0.8 });
    this.later(1.2, () => {
      const h2 = this.hero, f = forwardOf(h2.yaw), x = h2.x + f.x * 3, z = h2.z + f.z * 3, glove = gloveMesh();
      glove.userData.size = 5;
      this.drop(glove, x, z, 0, 0.3, (x2, y2, z2) => { this.blast(x2, y2, z2, ['#ff3b3b', '#ffe14d', '#ffffff'], 5); this.game.rig.shake(0.6); this.game.audio.play('punch'); const s = this.wordT; this.wordT = 0; this.word('K.O.!', x2, y2 + 3, z2, '#ff3b3b'); this.wordT = s; }, { from: 10, slant: 0 });
      glove.scale.setScalar(5);
    });
  }

  // Paint Pal: a giant rainbow arches over everything.
  extra_artist() {
    const hh = this.hero, arch = new THREE.Group();
    RAINBOW.forEach((c, i) => { const band = new THREE.Mesh(new THREE.TorusGeometry(7 - i * 0.45, 0.24, 8, 48, Math.PI), toon(c, { emissive: c, emissiveIntensity: 0.3 })); arch.add(band); });
    arch.rotation.y = hh.yaw + Math.PI / 2;
    this.giant(arch, hh.x, hh.z, 2.2, { rise: 0.2, fall: 0.2, tick: (o, k, dt, gy) => { o.position.y = gy; } });
    for (let i = 0; i < 10; i++) this.later(0.2 + i * 0.12, () => { const h2 = this.hero, a = Math.random() * 6.3, r = 2 + Math.random() * 6; this.splat(h2.x + Math.cos(a) * r, h2.z + Math.sin(a) * r, RAINBOW[i % 6], 1.8 + Math.random()); });
  }

  // Cowboy: tumbleweeds roll through and horseshoes rain down. YEEHAW!
  extra_cowboy() {
    const hh = this.hero;
    for (let i = 0; i < 5; i++) {
      const tw = new THREE.Group(), m = makeTumbleweed();
      m.position.y = -0.46; tw.scale.setScalar(1.8 + i * 0.15);
      // They roll across the scene in front of him (in the side view, along the lane, some behind
      // it and some in front), never through the camera.
      const side = this.game.rig.view === 'side', gy = this.groundY();
      const along = side ? { x: 1, z: 0 } : rightOf(hh.yaw), f = forwardOf(hh.yaw);
      const off = side ? { x: 0, z: -6 + i * 2.6 } : { x: f.x * (2.5 + i * 2), z: f.z * (2.5 + i * 2) };
      const dirn = i % 2 ? 1 : -1, x0 = hh.x + off.x - along.x * 12 * dirn, z0 = hh.z + off.z - along.z * 12 * dirn;
      tw.rotation.y = Math.atan2(-along.z, along.x);
      const roll = new THREE.Group(); roll.add(m); tw.add(roll); // (it spins round its middle as it rolls)
      this.addFx(tw, 2.2, (o, k) => {
        o.position.set(x0 + along.x * 24 * dirn * k, gy + 0.9 + Math.abs(Math.sin(k * 18 + i)) * 1.2, z0 + along.z * 24 * dirn * k);
        roll.rotation.z -= 0.25 * dirn;
        if (Math.random() < 0.2) this.game.particles.spawn(o.position.x, gy + 0.2, o.position.z, '#d9c08a', 0.4, 0.5, 0, 1, 0);
      });
    }
    this.rain(8, 8, () => { const s = this.toonMesh(new THREE.TorusGeometry(0.4, 0.1, 6, 12, Math.PI * 1.5), '#c9d1dd', { emissive: '#ffe14d', emissiveIntensity: 0.2 }, 0.02); return s; }, (x, y, z) => { this.blast(x, y, z, ['#ffe14d', '#c9a36b', '#ffffff'], 1.8); }, { delay: 0.6, gap: 0.1, from: 10, slant: 2 });
  }

  // Magician: a giant top hat — and every scribble it beats turns into a bunny (or a dove)!
  extra_magician() {
    this.koForm = Math.random() < 0.5 ? 'bunny' : 'dove';
    const hh = this.hero, hat = new THREE.Group();
    const crown = this.toonMesh(new THREE.CylinderGeometry(1.2, 1.2, 2.2, 20), '#2a2f36'); crown.position.y = 1.1; hat.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 0.35, 20), toon('#e8453c')); band.position.y = 0.4; hat.add(band);
    const brim = this.toonMesh(new THREE.CylinderGeometry(2, 2, 0.15, 24), '#2a2f36'); hat.add(brim);
    hat.rotation.x = Math.PI; // upside down, magic pouring out
    this.giant(hat, hh.x, hh.z, 2, { rise: 0.15, fall: 0.2, spin: 1.5, tick: (o, k, dt, gy) => { const h2 = this.hero; o.position.set(h2.x, gy + 6, h2.z); if (Math.random() < 0.6) this.game.particles.spawn(o.position.x + (Math.random() - 0.5) * 2, o.position.y - 0.3, o.position.z + (Math.random() - 0.5) * 2, Math.random() < 0.5 ? '#e6d6ff' : '#ffe14d', 0.4, 0.8, 0, -3, 0); } });
    for (let i = 0; i < 6; i++) this.later(0.3 + i * 0.15, () => { const h2 = this.hero; this.critterPop(h2.x, h2.y + 5, h2.z, i % 2 ? 'dove' : 'bunny'); });
  }

  // Rock Star: pyro columns shoot up all round the stage, and a giant speaker stack thumps.
  extra_rocker() {
    const hh = this.hero, { x, z } = this.beside(5.5);
    const stack = new THREE.Group();
    for (let i = 0; i < 2; i++) { const sp = speakerMesh(); sp.scale.setScalar(1.8); sp.position.y = i * 1.8; stack.add(sp); }
    stack.rotation.y = hh.yaw;
    this.giant(stack, x, z, 2.2, { rise: 0.1, fall: 0.15, tick: (o, k) => { o.scale.setScalar(1 + Math.max(0, Math.sin(k * 60)) * 0.06); } });
    for (let w = 0; w < 3; w++) this.later(0.2 + w * 0.5, () => {
      for (let i = 0; i < 8; i++) { const h2 = this.hero, a = i / 8 * Math.PI * 2 + w, r = 6, px = h2.x + Math.cos(a) * r, pz = h2.z + Math.sin(a) * r, gy = this.groundY(px, pz); for (let q = 0; q < 3; q++) this.puff(px, gy + 0.2, pz, 0, 10 + q * 2, 0, { life: 0.6, s0: 0.3, s1: 0.8, ramp: ['#fff8c2', '#ffd23f', '#ff8a1c', '#ff4b2b'], drag: 0.8, buoy: 1, fire: true }); }
      this.game.audio.play('flame'); this.game.rig.shake(0.25);
    });
  }

  // Shark: a GIANT shark leaps up out of the ground right over him, with a big splash.
  extra_shark() {
    const hh = this.hero, shark = sharkMesh(), gy = this.groundY(), f = forwardOf(hh.yaw);
    shark.userData.size = 3.5;
    const x0 = hh.x - f.x * 9, z0 = hh.z - f.z * 9, x1 = hh.x + f.x * 9, z1 = hh.z + f.z * 9;
    this.later(0.3, () => {
      this.game.particles.burst(x0, gy + 0.3, z0, 30, ['#bfe6ff', '#ffffff', '#4aa8ff'], 8); this.game.audio.play('splash', { volume: 1 });
      this.addFx(shark, 1.3, (o, k) => {
        o.position.set(x0 + (x1 - x0) * k, gy + Math.sin(k * Math.PI) * 8 - 1, z0 + (z1 - z0) * k);
        o.rotation.set(0, Math.atan2(-(z1 - z0), x1 - x0), -Math.cos(k * Math.PI) * 0.9);
        o.scale.setScalar(3.5 * (k > 0.92 ? (1 - k) / 0.08 : 1));
        if (Math.random() < 0.4) this.game.particles.spawn(o.position.x, o.position.y, o.position.z, '#bfe6ff', 0.5, 0.6, 0, -2, 0, 9);
        if (k >= 1) { this.game.particles.burst(x1, gy + 0.3, z1, 30, ['#bfe6ff', '#ffffff', '#4aa8ff'], 8); this.game.audio.play('splash'); }
      });
    });
  }

  // ---- Shared effects ------------------------------------------------------------------------
  ring(x, y, z, R, color, dur = 0.35, yaw = null) {
    const m = new THREE.Mesh(cached('fxRing', () => new THREE.RingGeometry(0.8, 1, 36)), fadeMat(color, 0.85));
    m.position.set(x, y, z);
    if (yaw === null) m.rotation.x = -Math.PI / 2; else m.rotation.set(0, yaw + Math.PI / 2, 0);
    this.addFx(m, dur, (o, k) => { o.scale.setScalar(0.2 + easeOut(k) * R); o.material.opacity = 0.85 * (1 - k); });
  }

  // A cartoon impact star that pops and fades.
  star(x, y, z, size, color) {
    const m = new THREE.Mesh(cached('impactStar', () => new THREE.ShapeGeometry(starShape(0.5, 0.22, 8))), fadeMat(color, 1));
    const ink = new THREE.Mesh(cached('impactStarInk', () => new THREE.ShapeGeometry(starShape(0.58, 0.28, 8))), fadeMat(INK, 0.9));
    ink.position.z = -0.01;
    const g = new THREE.Group();
    g.add(ink, m);
    g.position.set(x, y, z);
    g.renderOrder = 6;
    this.addFx(g, 0.18, (o, k) => {
      o.quaternion.copy(this.game.camera.quaternion);
      o.scale.setScalar(size * (0.4 + easeOut(Math.min(1, k * 3)) * 0.8));
      m.material.opacity = ink.material.opacity = k < 0.5 ? 1 : 1 - (k - 0.5) * 2;
    });
  }

  // A comic-book word that pops up and floats away.
  word(text, x, y, z, color) {
    if ((this.wordT || 0) > 0) return;
    // (not right in front of the camera, where it would cover the screen)
    if (this.game.camera.position.distanceTo(new THREE.Vector3(x, y, z)) < 4.5) return;
    this.wordT = 0.35;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wordTexture(text, color), transparent: true, depthWrite: false, depthTest: false }));
    s.position.set(x, y, z);
    s.renderOrder = 10;
    const big = (text.length > 9 || /!$/.test(text) && this.bigWord ? 1.35 : 1) * (this.wordScale || 1);
    this.addFx(s, this.bigWord ? 1.2 : 0.7, (o, k, dt) => {
      const pop = k < 0.15 ? easeOut(k / 0.15) * 1.25 : 1.25 - Math.min(0.25, (k - 0.15) * 1.5);
      o.scale.set(2.8 * pop * big, 1.4 * pop * big, 1);
      o.position.y += dt * 0.8;
      o.material.opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
    });
  }

  // Growing, colour-shifting puffs for fire and smoke.
  // normal: soft toon smoke; fire: solid cel-shaded fireballs that swell and shrink away.
  puff(x, y, z, vx, vy, vz, { life = 0.5, s0 = 0.3, s1 = 1.2, ramp = ['#ffffff'], normal = false, drag = 1, buoy = 0, flame = false, fire = false } = {}) {
    if (this.puffs.length > 120) return;
    let s;
    if (fire) {
      s = new THREE.Mesh(cached('puff', () => new THREE.IcosahedronGeometry(0.5, 1)), new THREE.MeshToonMaterial({ color: ramp[0], emissive: ramp[0], emissiveIntensity: 0.8, gradientMap: toonGradient() }));
      s.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    } else if (normal) {
      s = new THREE.Mesh(cached('puff', () => new THREE.IcosahedronGeometry(0.5, 1)), new THREE.MeshToonMaterial({ color: ramp[0], transparent: true, opacity: 0.9, depthWrite: false }));
    } else {
      // Flames are solid-coloured soft blobs (additive ones wash out to white in daylight).
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flame ? flameTexture() : sparkleTexture(), color: ramp[0], blending: flame ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    }
    s.position.set(x, y, z);
    s.scale.setScalar(s0);
    this.group.add(s);
    this.puffs.push({ s, vx, vy, vz, t: 0, life, s0, s1, ramp: ramp.map((c) => new THREE.Color(c)), drag, buoy, normal, fire });
  }

  // ---- Per-step update ------------------------------------------------------------------------
  update(dt) {
    const g = this.game, h = g.hero;
    this.comboT -= dt;
    this.bossT -= dt;
    this.superT = (this.superT || 0) - dt;
    this.juiceT = (this.juiceT || 0) - dt; this.stopT = (this.stopT || 0) - dt; this.hitWordT = (this.hitWordT || 0) - dt;
    this.wordT = (this.wordT || 0) - dt;
    if (h) {
      if (h.move) { h.move.t += dt; if (h.move.t >= h.move.dur) h.move = null; }
      h.guard = Math.max(0, (h.guard || 0) - dt);
    }
    for (const t of this.timers) { t.t -= dt; if (t.t <= 0) t.fn(); }
    this.timers = this.timers.filter((t) => t.t > 0);
    if (this.charge) this.updateCharge(dt);
    if (this.pound) this.updatePound(dt);
    if (this.cannon) {
      const c = this.cannon, u = c.userData;
      this.placeCannon(c);
      u.life -= dt; u.pop = Math.min(1, u.pop + dt / 0.12); u.kick = Math.max(0, u.kick - dt * 5);
      const s = u.life < 0.15 ? Math.max(0.01, u.life / 0.15) : easeOut(u.pop);
      c.scale.set(s, s, s);
      c.children.forEach((ch) => { ch.position.x = (ch.userData.x0 ??= ch.position.x) - u.kick * 0.18; });
      if (u.life <= 0) { this.group.remove(c); this.cannon = null; this.puff(c.position.x, c.position.y + 0.3, c.position.z, 0, 1, 0, { life: 0.5, s0: 0.4, s1: 1.1, ramp: ['#ffffff', '#d9dde4'], normal: true }); }
    }
    for (const f of this.fx) {
      f.t += dt;
      const k = Math.min(1, f.t / f.dur);
      f.tick?.(f.obj, k, dt, f);
      if (f.t >= f.dur) { this.group.remove(f.obj); f.done = true; }
    }
    this.fx = this.fx.filter((f) => !f.done);
    for (const p of this.puffs) {
      p.t += dt;
      const k = Math.min(1, p.t / p.life);
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp; p.vz *= damp; p.vy = p.vy * damp + p.buoy * dt;
      p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt; p.s.position.z += p.vz * dt;
      const ci = k * (p.ramp.length - 1), i0 = Math.floor(ci), i1 = Math.min(p.ramp.length - 1, i0 + 1);
      p.s.material.color.copy(p.ramp[i0]).lerp(p.ramp[i1], ci - i0);
      if (p.fire) {
        p.s.scale.setScalar(Math.max(0.001, lerp(p.s0, p.s1, easeOut(Math.min(1, k / 0.35))) * (k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1)));
        p.s.material.emissive.copy(p.s.material.color);
      } else {
        p.s.scale.setScalar(lerp(p.s0, p.s1, easeOut(k)));
        p.s.material.opacity = (p.normal ? 0.9 : 1) * (k > 0.55 ? (1 - k) / 0.45 : 1);
      }
      if (k >= 1) { this.group.remove(p.s); p.s.material.dispose(); p.done = true; }
    }
    this.puffs = this.puffs.filter((p) => !p.done);
    this.suitAmbience(dt);
  }

  // Always-on touches while a suit is active: wizard orbs, falling snow, ninja speed.
  suitAmbience(dt) {
    const g = this.game, pw = g.powers, h = g.hero;
    const wiz = pw.active && pw.id === 'wizard' && h;
    if (wiz && !this.orbs) {
      this.orbs = ['#c77dff', '#7fe3f5', '#ffe14d'].map((c) => {
        const o = new THREE.Group();
        o.add(new THREE.Mesh(cached('orb', () => new THREE.SphereGeometry(0.16, 12, 8)), new THREE.MeshBasicMaterial({ color: '#ffffff' })));
        o.add(glowSprite(c, 0.9, 0.95));
        this.group.add(o);
        o.userData.color = c;
        return o;
      });
    }
    if (this.orbs) {
      for (const [i, o] of this.orbs.entries()) {
        o.visible = !!wiz;
        if (!wiz) continue;
        const a = pw.orbT * 3 + (i / 3) * Math.PI * 2;
        o.position.set(h.x + Math.cos(a) * 1.4, h.y + 1 + Math.sin(pw.orbT * 4 + i) * 0.15, h.z + Math.sin(a) * 1.4);
        if (Math.random() < 0.5) g.particles.spawn(o.position.x, o.position.y, o.position.z, o.userData.color, 0.3, 0.3);
      }
    }
    if (pw.active && h) {
      const r = Math.random();
      if (pw.id === 'shark' && r < 0.2) g.particles.spawn(h.x + (Math.random() - 0.5) * 0.8, h.y + 0.3 + Math.random() * 1.2, h.z + (Math.random() - 0.5) * 0.8, '#7fd6ff', 0.25, 0.5, 0, -1, 0);
      if (pw.id === 'magician' && r < 0.12) g.particles.spawn(h.x + (Math.random() - 0.5) * 1.4, h.y + 1 + Math.random(), h.z + (Math.random() - 0.5) * 1.4, '#e6d6ff', 0.3, 0.6, 0, 0.6, 0);
      if (pw.id === 'rocker' && r < 0.02 && g.rig.firstPerson < 0.5) this.notes(h.x, h.y + 1.6, h.z, 1, 0.4);
      if (pw.id === 'bucees' && r < 0.12) g.particles.spawn(h.x + (Math.random() - 0.5) * 1.4, h.y + 0.6 + Math.random() * 1.4, h.z + (Math.random() - 0.5) * 1.4, ['#ffd23f', '#e3262a', '#3fb04a', '#ffffff'][Math.floor(Math.random() * 4)], 0.25, 0.7, 0, 0.6, 0);
      if (pw.id === 'artist' && r < 0.1) { const f = forwardOf(h.yaw), rr = rightOf(h.yaw); g.particles.spawn(h.x + f.x * 0.9 + rr.x * 0.35, h.y + 0.7, h.z + f.z * 0.9 + rr.z * 0.35, RAINBOW[Math.floor(Math.random() * 6)], 0.25, 0.6, 0, -2, 0); }
    }
    if (pw.active && pw.id === 'snow' && h && Math.random() < 0.25) {
      g.particles.spawn(h.x + (Math.random() - 0.5) * 3, h.y + 2.6, h.z + (Math.random() - 0.5) * 3, '#ffffff', 0.22, 1.4, 0, -1.2, 0);
    }
  }
}
