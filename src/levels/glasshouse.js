// World 14 — Butterfly Glasshouse: a warm greenhouse full of giant flowers and butterflies.
// Side scroller along the potting benches: shoot the closed flower buds and they burst open into
// big flowers to hop across the ponds on (floaty pollen too) → top-down lily pond: hop across the
// drifting lily pads, koi swimming underneath → over the shoulder in the flower garden: bloom a
// staircase of buds up to the butterfly's perch → diorama: ride a giant butterfly on a loop round
// the glasshouse, over the lower gardens → side scroller home.
// Fall in a pond and you swim: climb out on the rocky step at the edge.
import { ground, ledge, block, pen } from './kit.js';

const floor = (...a) => ({ ...ground(...a), noScatter: true });
// A giant flower you can stand on (open all the time): a pink petal pad on a green stalk.
const flower = (x, top, z = 0, r = 1.4) => [
  { b: [x - 0.22, top - 12, z - r + 0.1, x + 0.22, top - 0.4, z - r + 0.55], style: 'hedge', noScatter: true },
  { b: [x - r, top - 0.45, z - r, x + r, top, z + r], style: 'candy', noScatter: true },
];
// A pond in the benches (x0..x1, surface at -0.4) with a rocky step at each edge to climb out on.
const pond = (x0, x1, z0 = -3, z1 = 3) => [
  block(x0, -5, z0, x1, -2, z1, 'stone'),
  block(x0, -2, z0, x0 + 1.2, -0.85, z1, 'stone'), block(x1 - 1.2, -2, z0, x1, -0.85, z1, 'stone'),
];
const water = (x0, x1, z0 = -3, z1 = 3) => ({ b: [x0, -2, z0, x1, -0.4, z1], kind: 'water', color: '#5fc8e8' });
const PETALS = ['#ff8fc8', '#ffa53a', '#b76ef0', '#ff5e5e', '#ffe14d', '#7fe3f5'];
const bud = (x, y, z = 0, i = 0, r = 1.3) => ({ x, y, z, r, color: PETALS[i % PETALS.length] });
// A lily pad drifting back and forth across the pond.
const lily = (x, speed, s0) => ({ path: [[x, -0.3, -8.5], [x, -0.3, 8.5]], size: [2.6, 2.6], model: 'lily', speed, loop: 'pingpong', pause: 0.6, sink: 0.12, bob: 0.04, s0 });
// The butterfly's flight: up from the perch, a loop round the glasshouse, down to the home path.
const FLIGHT = [[160, 6, 8], [166, 8, 10], [174, 10, 7], [182, 11.5, 0], [190, 10.5, -7], [200, 9, -8], [209, 11, -1], [217, 10.5, 7],
  [225, 8, 6], [233, 4.5, 1], [243, 0.6, 0]];

export default {
  id: 'glasshouse',
  name: 'Butterfly Glasshouse',
  icon: '🦋',
  intro: 'Shoot the buds to make them bloom, then ride a giant butterfly!',
  theme: 'garden',
  music: 'meadow',
  song: 'glasshouse',
  ambience: 'garden',
  seed: 14,
  spawn: [-4, 0.2, 0],
  center: [140, 0, 0],
  span: 340,
  waterY: -5,
  backdrop: '#8fdc7a', // the glasshouse floor, far below the benches
  killY: -4.5,

  zones: [
    { b: [-12, -20, -7, 84, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [84, -20, -17, 132, 40, 17], view: 'top' },
    { b: [132, -20, -16, 170, 40, 16], view: 'shoulder' },
    { b: [170, -20, -17, 236, 40, 17], view: 'iso' },
    { b: [236, -20, -7, 280, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The potting benches and their ponds.
    ground(-8, 16),
    ...pond(16, 30),
    ground(30, 46),
    block(34, 0, -2, 38, 2.4, 2, 'wood'),
    ledge(43, 47, 6.8),
    ground(52, 60),
    ...pond(60, 72),
    ledge(64.5, 68.5, 5.4),
    ground(72, 84),
    block(77, 0, -1.6, 79.5, 1.1, 1.6, 'wood'),

    // The lily pond, with its banks and a rock in the middle.
    floor(84, 92, -14, 14, 0, 'path'),
    block(92, -5, -12, 124, -3, 12, 'stone'),
    floor(92, 124, -16, -12, 0, 'grass'), floor(92, 124, 12, 16, 0, 'grass'),
    block(92, -3, -12, 93.2, -0.85, 12, 'stone'), block(122.8, -3, -12, 124, -0.85, 12, 'stone'),
    block(93.2, -3, -12, 122.8, -0.85, -10.8, 'stone'), block(93.2, -3, 10.8, 122.8, -0.85, 12, 'stone'),
    block(106, -3, 9, 109, 0.3, 11.5, 'stone'), block(120.6, -3, -10.8, 122.6, 0.3, -8.6, 'stone'),
    floor(124, 132, -14, 14, 0, 'path'),

    // The flower garden and the butterfly's perch.
    floor(132, 170, -15, 15, 0),
    ...pen(132, -15, 170, 15, 0.8, 'rail', [['w', -4, 4]]),
    block(134, 0, -11, 136, 1.2, -8, 'wood'),
    ...flower(138.5, 2.4, -9.5),
    ...flower(146, 1.6, -6),
    block(153, 0, 5, 158.5, 6, 11, 'wood'),

    // Home: where the butterfly lands.
    ground(236, 280),
    ...flower(258, 3.2),
    ledge(262, 266, 5.6),
  ],

  // Shoot the buds to make them bloom.
  blooms: [
    bud(19.5, 1, 0, 0), bud(23.5, 1.8, 0, 1), bud(27, 1.2, 0, 2),
    bud(40.5, 4.6, 0, 3),
    bud(63, 1.4, 0, 4), bud(66.5, 3.2, 0, 5), bud(70, 1.6, 0, 0),
    // The staircase up to the butterfly's perch.
    bud(140.5, 1.2, 7.5, 1), bud(144, 2.4, 9.8, 2), bud(147.5, 3.6, 7.5, 3), bud(151, 4.8, 9.8, 4),
  ],

  fields: [
    water(16, 30), water(60, 72),
    { b: [46, 0, -2, 52, 7, 2], kind: 'pollen' },
    { b: [92, -3, -12, 124, -0.4, 12], kind: 'water', color: '#4fc3d0' },
    { b: [238, 0, -2, 244, 6, 2], kind: 'pollen' },
  ],

  rides: [
    lily(96, 2.2, 0), lily(100.5, 1.8, 6), lily(105, 2.6, 12), lily(110, 2, 3), lily(114.5, 2.4, 9), lily(119, 1.9, 15),
    // The giant butterfly.
    { path: FLIGHT, size: [1.8, 1.2], model: 'butterfly', speed: 6, start: 'step', oneWay: true, returns: 4, bob: 0.25 },
  ],

  glasswall: { x0: -14, x1: 282, z: -24, y0: -5, y1: 20 },

  launchers: [
    // A fountain in the lily pond.
    { x: 121.6, y: 0.3, z: -9.7, w: 1.6, d: 1.6, power: 13, every: 3, model: 'geyser' },
  ],

  crayons: [
    [45, 6.8, 0],
    [66.5, 5.4, 0],
    [107.5, 0.3, 10.2],
    [138.5, 2.4, -9.5],
    [190, 11.4, -7],
    [264, 5.6, 0],
  ],

  sparkles: [
    { line: [[-4, 0.4, 0], [14, 0.4, 0], 8] },
    { line: [[18, 2, 0], [28.5, 2, 0], 5], arc: 1 },
    { line: [[31, 0.4, 0], [33, 0.4, 0], 2] },
    { line: [[35, 3, 0], [37, 3, 0], 2] },
    { line: [[46.5, 1.5, 0], [51.5, 1.5, 0], 4], arc: 2 },
    { line: [[53, 0.4, 0], [59, 0.4, 0], 3] },
    { line: [[62, 2.2, 0], [71, 2.2, 0], 5], arc: 1.5 },
    { line: [[73, 0.4, 0], [83, 0.4, 0], 5] },
    { line: [[86, 0.6, 0], [91, 0.6, 0], 3] },
    { line: [[96, 0.4, 0], [119, 0.4, 0], 6] },
    { line: [[126, 0.6, 0], [131, 0.6, 0], 3] },
    { line: [[140.5, 1.8, 7.5], [151, 5.4, 9.8], 5] },
    { line: [[166, 9, 10], [180, 12, 2], 6] },
    { line: [[195, 10.5, -8], [207, 11.5, -2], 5] },
    { line: [[213, 11.5, 4], [228, 7.5, 4], 6] },
    { line: [[240, 1.4, 0], [252, 0.6, 0], 6] },
  ],

  hearts: [[44, 0, 0], [88, 0, 8], [150, 0, -8], [250, 0, 0]],
  checkpoints: [[-6, 0, -1.8], [31, 0, -1.8], [74, 0, -1.8], [86, 0, -4], [126, 0, -4], [155, 6, 6], [240, 0, -1.8]],

  pickups: [
    ['weapon', 'glitter', 4, 0, 0],
    ['weapon', 'plane', 128, 0, 4],
    ['weapon', 'feather', 136, 0, 4],
  ],

  enemies: [
    ['hopper', 10, 0, 0],
    ['bee', 32, 4.5, 0],
    ['vine', 56, 0, 0],
    ['bee', 76, 4, 0],
    ['bee', 102, 2.5, -4],
    ['hopper', 128, 0, -8],
    ['vine', 142, 0, 2],
    ['bee', 158, 3, -6],
    ['eraser', 162, 0, -2, { range: 4 }],
    ['bee', 250, 3, 0],
    ['hopper', 270, 0, 0],
  ],

  critters: [
    // Koi in the lily pond, frogs on the banks, and butterflies everywhere.
    { model: 'fish', x: 104, y: -1.2, z: -2, anim: 'swim', radius: 6, speed: 0.8, scale: 2.4 },
    { model: 'fish', x: 114, y: -1.3, z: 3, anim: 'swim', radius: 5, speed: -0.9, scale: 2 },
    { model: 'frog', x: 96, y: 0, z: 13.5, anim: 'hop', yaw: 0.4 },
    { model: 'frog', x: 118, y: 0, z: -13.5, anim: 'hop', yaw: -2 },
    { model: 'butterfly', x: 20, y: 5, z: -2, anim: 'fly', radius: 5, speed: 0.8, scale: 1.4 },
    { model: 'butterfly', x: 150, y: 6, z: 0, anim: 'fly', radius: 9, speed: 0.6, scale: 1.6 },
    { model: 'butterfly', x: 200, y: 6, z: 0, anim: 'fly', radius: 14, speed: 0.5, scale: 2.4 },
    { model: 'butterfly', x: 256, y: 5, z: -2, anim: 'fly', radius: 5, speed: 0.9, scale: 1.3 },
  ],

  signs: [
    { x: 11, y: 0, z: -2.6, w: 5, h: 1.8, lift: 1.2, yaw: 0, text: 'SHOOT THE BUDS', sub: 'watch them bloom!', bg: ['#ff8fc8', '#4db35a'], lights: false },
  ],

  props: [
    ['wateringCan', 3, 0, -2.2, 1.2, 0.4],
    ['bigFlower', 6, 0, -4.5, 1.8], ['bigFlower', 14, 0, -4.8, 2.2], ['tulip', 12, 0, 2.4, 1.2],
    ['pottedPlant', 34.5, 2.4, -1.4, 1], ['pottedPlant', 37, 2.4, -1.3, 1.2],
    ['bigFlower', 32, 0, -4.5, 2], ['bigFlower', 55, 0, -4.8, 2.4], ['wateringCan', 58, 0, -2.2, 1],
    ['bigFlower', 76, 0, -4.8, 2.6], ['tulip', 81, 0, 2.4, 1.1],
    // The lily pond.
    ['bigFlower', 86, 0, -12, 2.2], ['pottedPlant', 90, 0, 12, 1.3], ['bigFlower', 100, 0, -14.5, 2], ['tulip', 112, 0, 14, 1.4],
    ['bigFlower', 120, 0, 14.5, 2], ['pottedPlant', 128, 0, -12, 1.3],
    // The flower garden.
    ['wateringCan', 146, 0, 12, 2.2, 2.2], ['bigFlower', 166, 0, 12, 2.6], ['bigFlower', 166, 0, -12, 2.4], ['pottedPlant', 134, 0, 12, 1.3],
    ['tulip', 160, 0, -8, 1.4], ['bigFlower', 156, 6, 9.8, 1.2],
    // The lower gardens under the butterfly's flight.
    ['bigFlower', 178, -5, -14, 5], ['bigFlower', 196, -5, 12, 6], ['bigFlower', 214, -5, -12, 5.5], ['bigFlower', 228, -5, 14, 5],
    ['tulip', 186, -5, 10, 4], ['tulip', 206, -5, -15, 4.5], ['bigFlower', 220, -5, 2, 4.5],
    // Home.
    ['bigFlower', 246, 0, -4.8, 2.2], ['wateringCan', 270, 0, -2.2, 1.1], ['pottedPlant', 274, 0, -2.3, 1.2], ['tulip', 252, 0, 2.4, 1.2],
  ],

  exit: [274, 0, 0, Math.PI],
};
