// World 9 — Candy Comet: a comet made of sweets, in floaty low gravity.
// Side scroller over the gumdrop hills (taffy slows you, cotton-candy clouds bounce you) →
// top-down gumball maze → a chase down the gumball highway, over the sprinkle speed strips and
// the chocolate river → a launch star flings you off into space, onto tiny candy planets you can
// run all the way around (a gumball, a stripy jawbreaker, a frosted cake) → land and head home.
import { ground, ledge, block, pillar, rails, pen } from './kit.js';

const floor = (...a) => ({ ...ground(...a), noScatter: true });
// A bouncy cotton-candy cloud.
const fluff = (x0, x1, y, power = 12) => ({ ...block(x0, y - 0.5, -1.6, x1, y, 1.6, 'cloud'), bouncy: power });
// Tiny candy planets (see planets.js), and a spot on one of them.
const PLANETS = [
  { x: 226, y: 12, z: 0, r: 5, color: '#ff8fc8', bands: [[0.55, '#ffffff', 0.14], [-0.4, '#ffffff', 0.14], [0.05, '#ffd1e8', 0.1]],
    dress: [['gumdrop', [0.3, 1, 0.5], 1], ['candy_cane', [-0.4, 0.5, -1], 1.2], ['gumdrop', [0.2, -1, 0.6], 0.9]],
    stars: [{ at: [0.6, 0.8, 0], to: 1, land: [-0.7, 0.7, 0.2] }] },
  { x: 248, y: 16, z: -6, r: 6.5, color: '#ffe14d', bands: [[0.62, '#ff5e5e', 0.3], [0.28, '#62d66b', 0.3], [-0.08, '#4aa8ff', 0.3], [-0.44, '#b76ef0', 0.3], [-0.78, '#ff8fc8', 0.25]],
    dress: [['lollipop_tree', [0.2, 1, 0.3], 1.1], ['lollipop_tree', [-0.8, 0.4, 0.6], 1]],
    stars: [{ at: [0.7, 0.7, 0.2], to: 2, land: [-0.6, 0.8, 0] }] },
  { x: 270, y: 11, z: 4, r: 5.2, color: '#fff4a8', bands: [[0.72, '#ff8fc8', 0.55], [0.3, '#ffffff', 0.12]],
    dress: [['cupcake', [0, 1, 0], 1.2], ['candy_cane', [0.5, 0.3, 1], 1.1], ['gumdrop', [-0.3, -1, -0.5], 1]],
    stars: [{ at: [0.6, 0.8, 0], to: [292, 0.1, 0] }] },
];
const on = (i, dir, lift = 0) => { const p = PLANETS[i], l = Math.hypot(...dir); return dir.map((d, k) => [p.x, p.y, p.z][k] + d / l * (p.r + lift)); };

export default {
  id: 'candy',
  name: 'Candy Comet',
  icon: '🍭',
  intro: 'Bounce the cotton candy, dodge the gumballs and run round the candy planets!',
  theme: 'candy',
  music: 'menu',
  song: 'candy',
  ambience: 'candy',
  gravity: 0.61,
  seed: 91,
  spawn: [-6, 0.2, 0],
  planets: PLANETS,
  launchStars: [{ x: 203, y: 0, z: 0, to: 0, land: [-0.8, 0.6, 0] }],
  center: [165, 0, 0],
  span: 380,
  waterY: -6,

  zones: [
    { b: [-12, -20, -7, 80, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [80, -20, -16, 124, 40, 16], view: 'top' },
    { b: [124, -20, -8.5, 206, 40, 8.5], view: 'chase' },
    { b: [206, -30, -40, 290, 60, 40], view: 'planet' },
    { b: [290, -20, -7, 350, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // Side scroller: floaty hops over gumdrops. Gravity is low, so gaps can be wide.
    ground(-8, 16),
    ledge(8, 13, 3.4),
    ground(21, 46),
    ledge(33, 39, 6.2),
    pillar(51, 0, 2.5, 1.6, 'candy'),
    pillar(58.5, 0, 2.5, 3.0, 'candy'),
    fluff(62.5, 67.5, 1.6), fluff(14, 18.5, 1.2, 11), fluff(40, 44, 3.5, 13),
    ground(69.5, 81),
    ledge(72.5, 77, 7.4),

    // Top-down gumball maze: candy walls with gumballs rolling down the long halls.
    floor(80, 124, -15, 15, 0, 'path'),
    ...pen(80, -15, 124, 15, 0.9, 'rail', [['w', -3.5, 3.5], ['e', -3.5, 3.5]]),
    block(87, 0, -15, 88, 1.6, 4, 'candy'),
    block(95, 0, -4, 96, 1.6, 15, 'candy'),
    block(103, 0, -15, 104, 1.6, 4, 'candy'),
    block(111, 0, -4, 112, 1.6, 15, 'candy'),
    block(97.5, 0, 11, 101.5, 1.0, 14.5, 'wood'),
    block(118, 0, 10, 123, 1.2, 14.5, 'stone'),

    // Chase: the gumball highway.
    ground(124, 160, -4.5, 4.5, 0, 'path'),
    block(160, -4, -7.8, 163, -3, 7.8, 'wood'), // the chocolate river's bed
    ground(163, 206, -4.5, 4.5, 0, 'path'),
    ...rails(125, 160, -4.5, 4.5),
    ...rails(163, 206, -4.5, 4.5),
    // Frosting sidewalks and tall candy walls, so a floaty hop over the rail can't fall off.
    ground(124, 160, -7.8, -4.5), ground(124, 160, 4.5, 7.8), ground(163, 206, -7.8, -4.5), ground(163, 206, 4.5, 7.8),
    ...rails(124, 160, -7.8, 7.8, 'candy', 1.6),
    ...rails(163, 206, -7.8, 7.8, 'candy', 1.6),
    block(138, 0, -4.2, 139, 1.0, 0.2, 'candy'),
    block(150, 0, -0.2, 151, 1.0, 4.2, 'candy'),
    block(176, 0, -4.2, 177, 0.6, 4.2, 'wood'),
    block(186, 0, -4.2, 187, 1.0, -1.2, 'candy'),
    block(186, 0, 1.2, 187, 1.0, 4.2, 'candy'),

    // Landing on the far side of the sprinkle clouds, and home.
    ground(284, 312),
    block(300, 0, -1.6, 302.5, 1.0, 1.6, 'candy'),
    ground(316, 348),
    block(322, 0, -2, 326, 6.5, 2, 'candy'),
  ],

  // Low gravity: gentle springs still send you sky-high.
  springs: [[31, 0, 0, 11.0]],

  fields: [
    // Taffy floors slow you down.
    { b: [24, 0, -3, 29, 0.6, 3], kind: 'sticky' },
    { b: [144, 0, -4.5, 147, 0.6, 4.5], kind: 'sticky' },
    { b: [192, 0, -4.5, 194.5, 0.6, 4.5], kind: 'sticky' },
    // A floaty antigrav bubble: moon-jump up to the high cloud.
    { b: [70, 0, -3, 78, 9, 3], kind: 'antigrav' },
    // Sprinkle speed strips on the highway, and the chocolate river (swim across if you fall in).
    { b: [130, 0, -4.2, 134, 1.5, 4.2], kind: 'boost', dir: 0 }, { b: [166, 0, -4.2, 170, 1.5, 4.2], kind: 'boost', dir: 0 },
    { b: [160, -3, -7.8, 163, -0.3, 7.8], kind: 'water', color: '#6b3a22', surfaceOpacity: 1, opacity: 0.95 },
    // A cotton-candy updraft up to the big cupcake near home.
    { b: [317, 0, -2, 322.2, 9, 2], kind: 'updraft' },
  ],

  // Arrow yaw: 0 points +x, +1.57 points -z, -1.57 points +z.
  arrows: [[83, 0, 0, -0.8], [91.5, 0, 9, 1.57], [91.5, 0, -9, 0], [99.5, 0, -9, -1.57], [99.5, 0, 9, 0],
    [107.5, 0, 9, 1.57], [107.5, 0, -9, 0], [117, 0, -9, -0.98], [121, 0, 0, 0]],

  rollers: [
    // Gumballs rolling down the maze halls (dodge to the side or bounce on them).
    { from: [91.5, 0, -14], to: [91.5, 0, 14], every: 3.8, speed: 4, model: 'roller' },
    { from: [107.5, 0, -14], to: [107.5, 0, 14], every: 3.8, speed: 4, model: 'roller', offset: 1.9 },
    // Gumballs bouncing down the highway toward you.
    { from: [196, 0, -2.4], to: [126, 0, -2.4], every: 5, speed: 5, model: 'roller' },
    { from: [196, 0, 2.4], to: [126, 0, 2.4], every: 5, speed: 5, model: 'roller', offset: 2.5 },
  ],

  crayons: [
    [36, 6.2, 0],
    [75, 7.4, 0],
    [120.5, 1.2, 14],
    [169, 0, -3],
    on(1, [0, -1, 0.2]),
    [324, 6.5, 0],
  ],

  sparkles: [
    { line: [[3, 0.2, 0], [12, 0.2, 0], 6] },
    { line: [[16.5, 0.5, 0], [20.5, 0.5, 0], 4], arc: 3 },
    { line: [[31, 3, 0], [31, 7, 0], 3] },
    { line: [[46.5, 0.8, 0], [49, 2.2, 0], 3], arc: 1.5 },
    { line: [[54, 2.4, 0], [56, 3.6, 0], 3], arc: 1.5 },
    { line: [[61.5, 3.6, 0], [68.5, 1, 0], 5], arc: 2 },
    { line: [[71.5, 2, 0], [73, 8, 0], 4] },
    { line: [[84, 0, 0], [91.5, 0, 6], 4] },
    { line: [[99.5, 0, -6], [99.5, 0, 6], 5] },
    { line: [[115, 0, -9], [121, 0, 0], 4] },
    { line: [[130, 0, 0], [137, 0, 2.5], 5] },
    { line: [[141, 0, 2.5], [149, 0, -2.5], 5] },
    { line: [[158.5, 0.6, 0], [164.5, 0.6, 0], 4], arc: 2.5 },
    { line: [[196, 0.6, 0], [202, 0.6, 0], 3] },
    ...Array.from({ length: 12 }, (_, k) => on(0, [Math.cos(k / 12 * 6.283), Math.sin(k / 12 * 6.283), 0], 1)),
    ...Array.from({ length: 14 }, (_, k) => on(1, [Math.cos(k / 14 * 6.283), 0.3, Math.sin(k / 14 * 6.283)], 1)),
    ...Array.from({ length: 12 }, (_, k) => on(2, [0, Math.cos(k / 12 * 6.283), Math.sin(k / 12 * 6.283)], 1)),
    { line: [[293, 0.3, 0], [298, 0.3, 0], 4] },
    { line: [[312.5, 0.6, 0], [315.5, 0.6, 0], 3], arc: 2 },
    { line: [[319, 2, 0], [319, 7, 0], 4] },
  ],

  hearts: [[99.5, 1.0, 12.5], [182, 0, 3], [296, 0, 0]],
  checkpoints: [[22, 0, -1.8], [83, 0, -5], [127, 0, -3.3], [165, 0, -3.3], [294, 0, -1.8]],

  enemies: [
    ['taffy', 27, 0, 0],
    ['hopper', 36, 0, 0],
    ['bee', 58, 5.5, 0],
    ['roller', 99.5, 0, -2, { range: 5 }],
    ['jelly', 91.5, 2, -3],
    ['hopper', 117, 0, -6],
    ['bee', 135, 1.6, -2],
    ['taffy', 156, 0, 2],
    ['bat', 172, 2, 0],
    ['roller', 306, 0, 0, { range: 4 }],
    ['taffy', 309, 0, 0],
  ],

  pickups: [['weapon', 'gumball', 10, 0, 0], ['weapon', 'yoyo', 131, 0, -2.5], ['weapon', 'piano', 293, 0, 0]],

  props: [
    // Candy backdrop behind the side scroller.
    ['lollipopTree', 4, 0, -5.5, 1.4], ['candyCane', 14, 0, -5, 1.3], ['cupcake', 26, 0, -6, 1.6], ['gumdrop', 44, 0, -5, 1.4],
    ['lollipopTree', 53, -5, -8, 2.4], ['candyCane', 70, 0, -5, 1.5],
    // Maze corners.
    ['lollipopTree', 84, 0, 12, 1.3], ['gumdrop', 84, 0, -12, 1.2], ['cupcake', 109, 0, -12.5, 1.2], ['candyCane', 121, 0, -12.5, 1.2],
    // Highway edges (far outside the rails so the camera stays clear).
    ['lollipopTree', 140, -5, -12, 2.6], ['lollipopTree', 160, -5, 12, 2.4], ['cupcake', 178, -5, -13, 3], ['candyCane', 194, -5, 12, 2.6],
    // Giant sweets far below the candy planets.
    ['cupcake', 222, -6, 25, 5], ['lollipopTree', 236, -6, -34, 5.5], ['gumdrop', 256, -6, 26, 5], ['candyCane', 270, -6, -25, 5],
    // Home.
    ['gumdrop', 296, 0, -2.4, 1], ['lollipopTree', 310, 0, -5, 1.4], ['candyCane', 331, 0, -2.4, 1.1], ['cupcake', 345, 0, -4, 1.3],
  ],

  exit: [340, 0, 0, Math.PI],
};
