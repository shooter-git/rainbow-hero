// World 11 — Jungle Crayon Rapids: a warm green river adventure on a jungle clifftop.
// Side scroller over the rivers that pour off the cliff: swing across the first on jungle vines
// (jump from one vine to the next as they swing together) and hop across the second on the backs
// of lazy crocodiles → top-down temple courtyard: ring three jungle bells with your shots to open
// the temple door → side scroller down the temple tunnel: take the crayon off the idol and a giant
// stone ball comes rolling after you! → over the shoulder in a hollow log down the log flume:
// three pools, two little cascades and then over the big waterfall into the lagoon → a chase run
// home along the beach.
// Fall in a river and you swim (the current carries you back to the bank you came from).
import { block, pen, pillar } from './kit.js';

const B = -16;  // the foot of the cliffs, under the lagoon
const W = -13;  // the lagoon's water level
const L = -12.5; // the beach
// Ground all the way down to the foot of the cliff, so nothing floats over the lagoon.
const land = (x0, x1, z0, z1, top = 0, style = 'grass', more = {}) => ({ b: [x0, B, z0, x1, top, z1], style, ...more });
// A river across the clifftop (x0..x1): its bed, the rocks it springs from at the back, the water
// (with a current back toward the bank you came from) and the waterfalls at both ends.
const river = (x0, x1) => [
  block(x0, B, -12, x1, -3, 6, 'stone'),
  block(x0, -3, -15, x1, 3, -12, 'stone'),
  // (a rocky step just under the water at each bank: leap out of the water onto it, then jump up)
  block(x0, -3, -12, x0 + 1.2, -0.85, 6, 'stone'), block(x1 - 1.2, -3, -12, x1, -0.85, 6, 'stone'),
];
const riverFields = (x0, x1) => [
  { b: [x0, -3, -12, x1, -0.4, 6], kind: 'water', color: '#3fc9b8' },
  { b: [x0, -3, -12, x1, -0.1, 6], kind: 'current', dir: Math.PI, strength: 4 },
];
const riverFalls = (x0, x1) => [
  { x: (x0 + x1) / 2, z: 6.02, w: x1 - x0 - 0.2, top: -0.4, bottom: W, yaw: 0 },
  { x: (x0 + x1) / 2, z: -11.95, w: Math.min(8, x1 - x0 - 2), top: 3, bottom: -0.4, yaw: 0 },
];
// A vine hanging from a branch overhead, swinging back and forth (opposite = half a swing behind).
const vine = (x, opposite) => ({ path: [[x, 0.6, 0]], size: [1.8, 1.2], model: 'vine', face: false,
  swing: { pivot: [x, 8.6, 0], len: 8, amp: 0.66, period: 3.6, phase: opposite ? Math.PI : 0 } });
// A crocodile drifting to and fro in the river: stand on its back.
const croc = (x, speed, z = 0) => ({ path: [[x - 0.8, -0.05, z], [x + 0.8, -0.05, z]], size: [4.4, 1.3], model: 'croc', scale: 0.8, speed, loop: 'pingpong', pause: 0.4, bob: 0.05, face: false });

export default {
  id: 'jungle',
  name: 'Jungle Crayon Rapids',
  icon: '🌴',
  intro: 'Swing on the vines, ring three jungle bells and ride the log flume!',
  theme: 'jungle',
  music: 'meadow',
  song: 'jungle',
  ambience: 'jungle',
  seed: 111,
  spawn: [-6, 0.2, 0],
  center: [170, -4, 0],
  span: 380,
  waterY: W,
  autoScatter: false,

  zones: [
    { b: [-12, -20, -8, 100, 40, 8], view: 'side', lane: 0, gate: false },
    { b: [100, -20, -16, 150.7, 40, 16], view: 'top' },
    { b: [150.7, -20, -8, 228, 40, 8], view: 'side', lane: 0 },
    { b: [228, -20, -14, 304, 30, 14], view: 'shoulder' },
    { b: [304, -20, -16, 356, 30, 16], view: 'chase' },
  ],

  platforms: [
    // The clifftop: banks between the two rivers.
    land(-10, 14, -12, 6),
    ...river(14, 35.5),
    land(35.5, 52, -12, 6),
    { ...block(42, 2.75, -1.6, 46.5, 3.2, 1.6, 'wood'), oneWay: true }, // a platform up in the tree
    ...river(52, 74),
    land(74, 100, -12, 6),
    block(88, 0, -1.6, 90.5, 1.1, 1.6, 'temple'),

    // The temple courtyard: old stone walls, broken pillars, a pedestal for the middle bell.
    land(100, 150, -15, 15, 0, 'grass', { noScatter: true }),
    ...pen(100, -15, 150, 15, 1.2, 'temple', [['w', -3.5, 3.5], ['e', -15, 15]]),
    block(126, 0, -13, 130, 1.2, -9, 'temple'),
    pillar(108, -6, 0.6, 3, 'temple', 0), pillar(108, 6, 0.6, 1.6, 'temple', 0),
    pillar(120, -2, 0.6, 2.2, 'temple', 0), pillar(134, 4, 0.6, 3, 'temple', 0), pillar(140, -7, 0.6, 1.4, 'temple', 0),
    block(114, 0, 7, 120, 0.6, 12, 'temple'), block(115, 0.6, 8, 119, 1.2, 11, 'temple'),

    // The temple: its front wall with the door, the tunnel (open to the camera), the tiers above.
    block(149.5, 0, -15, 150.7, 7.5, -2.5, 'temple'), block(149.5, 0, 2.5, 150.7, 7.5, 15, 'temple'),
    block(149.5, 3.6, -2.5, 150.7, 7.5, 2.5, 'temple'),
    land(150.7, 228, -3.6, 3, 0, 'temple'),
    land(150.7, 228, -40, -3.6, 0, 'grass', { noScatter: true }), // the jungle behind
    block(150.7, 0, -4.2, 228, 7.5, -3.6, 'temple'), // back wall
    block(150.7, 6.2, -4.2, 228, 7.5, 3, 'temple'), // roof
    block(152, 7.5, -8, 226.5, 9.4, 1.6, 'temple'), block(155, 9.4, -7, 223.5, 11, 0, 'temple'),
    block(155.4, 0, -1, 157, 1, 1, 'temple'), // the idol's pedestal
    block(166, 0, -3, 167.2, 1.1, 3, 'temple'),
    block(188, 0, -3, 196, 1.4, 3, 'temple'),
    block(204, 0, -3, 205.2, 1.1, 3, 'temple'),
    block(225.5, 3.2, -3.6, 228, 6.2, 3, 'temple'), // the low back doorway: too small for the boulder!

    // Out of the back door onto the dock at the top of the log flume.
    land(228, 238.4, -8, 8, 0, 'temple'),
    // The flume: three pools stepping down, with the jungle on either side.
    block(238.4, B, -2.2, 256, -2.2, 2.2, 'stone'), land(238.4, 256, -12, -2.2, 0.3), land(238.4, 256, 2.2, 12, 0.3),
    block(256, B, -2.2, 271, -3.7, 2.2, 'stone'), land(256, 271, -12, -2.2, -1.2), land(256, 271, 2.2, 12, -1.2),
    block(271, B, -2.2, 284, -5.2, 2.2, 'stone'), land(271, 284, -12, -2.2, -2.7), land(271, 284, 2.2, 12, -2.7),

    // The beach at the foot of the cliff, and home.
    land(304, 352, -5, 5, L, 'sand', { noScatter: true }),
    block(314, L, -4.5, 315.2, L + 0.9, 4.5, 'wood'),
    block(326, L, -4.5, 327.2, L + 0.9, 4.5, 'wood'),
    block(334, L, -4.5, 337, L + 1.3, -1, 'wood'),
  ],

  fields: [
    ...riverFields(14, 35.5),
    ...riverFields(52, 74),
    // The flume pools: the water rushes you on toward the waterfall.
    { b: [238.4, -2.2, -2.2, 256, -0.5, 2.2], kind: 'water', color: '#3fc9b8' },
    { b: [256, -3.7, -2.2, 271, -2, 2.2], kind: 'water', color: '#3fc9b8' },
    { b: [271, -5.2, -2.2, 284, -3.5, 2.2], kind: 'water', color: '#3fc9b8' },
    // (just in the water, not up where you stand in the log)
    { b: [238.4, -2.2, -2.2, 256, -0.5, 2.2], kind: 'current', dir: 0, strength: 3 },
    { b: [256, -3.7, -2.2, 271, -2, 2.2], kind: 'current', dir: 0, strength: 3 },
    { b: [271, -5.2, -2.2, 284, -3.5, 2.2], kind: 'current', dir: 0, strength: 3 },
    // The lagoon: swim to the beach.
    { b: [284, B, -16, 360, W + 0.05, 16], kind: 'water', color: '#3fb4a8', surfaceOpacity: 0.5 },
  ],

  falls: [
    ...riverFalls(14, 35.5),
    ...riverFalls(52, 74),
    { x: 256.05, z: 0, w: 4.4, top: -0.5, bottom: -2, yaw: Math.PI / 2 },
    { x: 271.05, z: 0, w: 4.4, top: -2, bottom: -3.5, yaw: Math.PI / 2 },
    { x: 284.05, z: 0, w: 4.4, top: -3.5, bottom: W, yaw: Math.PI / 2, speed: 2.2 },
  ],

  rides: [
    vine(19.5), vine(32, true),
    croc(56.6, 1.1, 0.3), croc(63, 1.4, -0.3), croc(69.4, 1, 0.3),
    // The log flume: hop in at the dock.
    { path: [[240.2, -0.2, 0], [254.8, -0.2, 0], [257.2, -1.7, 0], [269.8, -1.7, 0], [272.2, -3.2, 0], [285.8, -3.2, 0], [288.2, W + 0.3, 0], [298, W + 0.3, 0], [302.4, W + 0.3, 0]],
      size: [3.4, 1.8], model: 'log', speed: 6, start: 'step', returns: 4, oneWay: true, pitch: true, bob: 0.04 },
  ],

  gates: [{ id: 'bells', b: [149.6, 0, -2.5, 150.6, 3.6, 2.5] }],
  // Three jungle bells to ring with your shots.
  targets: [
    [110, 1.6, 11, 'bells', 'jungle_bell'],
    [128, 2.8, -11, 'bells', 'jungle_bell'],
    [142, 1.6, 9, 'bells', 'jungle_bell'],
  ],

  // Take the crayon off the idol and the temple's trap is sprung.
  chasers: [{ trigger: 158, from: 151.5, to: 221, speed: 6.6, y: 0, z0: -3, z1: 3, model: 'boulder', r: 2.4, colors: ['#c2b793', '#948b6f'], shout: 'A GIANT BOULDER! RUN!', phew: 'CRASH! The boulder got stuck in the doorway!' }],

  hazards: [
    { b: [176, 0, -3, 180, 0.5, 3], kind: 'spikes' },
    { b: [212, 0, -3, 215.5, 0.5, 3], kind: 'spikes' },
  ],

  crayons: [
    [25.5, 4.4, 0],
    [44.2, 3.2, 0],
    [118, 1.2, 9.5],
    [156.2, 1, 0],
    [277.5, -1.1, 0],
    [335.5, L + 1.3, -2.8],
  ],

  pickups: [['weapon', 'melon', 4, 0, 0], ['weapon', 'firework', 106, 0, 6], ['weapon', 'ducks', 308, L, 2]],

  sparkles: [
    { line: [[-6, 0.6, 0], [12, 0.6, 0], 7] },
    { line: [[15, 2.8, 0], [24, 2.8, 0], 5], arc: -1.8 },
    { line: [[27, 2.8, 0], [36, 2.8, 0], 5], arc: -1.8 },
    { line: [[38, 0.6, 0], [41, 0.6, 0], 2] },
    { line: [[48, 0.6, 0], [51, 0.6, 0], 2] },
    { line: [[54, 0.4, 0], [72, 0.4, 0], 9], arc: 0.8 },
    { line: [[77, 0.6, 0], [86, 0.6, 0], 5] },
    { line: [[92, 0.6, 0], [99, 0.6, 0], 4] },
    { line: [[103, 0.6, 0], [112, 0.6, 5], 5] },
    { line: [[122, 0.6, 3], [132, 0.6, -5], 5] },
    { line: [[136, 0.6, -2], [147, 0.6, 0], 5] },
    { line: [[160, 0.6, 0], [164, 0.6, 0], 3] },
    { line: [[165.5, 1.6, 0], [168, 1.6, 0], 2], arc: 1.2 },
    { line: [[175.5, 1.6, 0], [180.5, 1.6, 0], 4], arc: 1.8 },
    { line: [[189, 2, 0], [195, 2, 0], 4] },
    { line: [[211.5, 1.6, 0], [216, 1.6, 0], 4], arc: 1.8 },
    { line: [[220, 0.6, 0], [232, 0.6, 0], 6] },
    { line: [[243, 0.6, 0], [253, 0.6, 0], 5] },
    { line: [[259, -0.9, 0], [268, -0.9, 0], 5] },
    { line: [[286.5, -11, 0], [300, -12, 0], 6] },
    { line: [[306, L + 0.6, 0], [312, L + 0.6, 0], 4] },
    { line: [[313.5, L + 1.6, 0], [316, L + 1.6, 0], 2], arc: 1 },
    { line: [[318, L + 0.6, 0], [324, L + 0.6, 0], 4] },
    { line: [[325.5, L + 1.6, 0], [328, L + 1.6, 0], 2], arc: 1 },
    { line: [[330, L + 0.6, 2], [344, L + 0.6, 0], 7] },
  ],

  hearts: [[40, 0, 0], [122, 0, 8], [234, 0, 4], [330, L, 0]],
  checkpoints: [[-4, 0, -1.8], [37.5, 0, -1.8], [76, 0, -1.8], [103, 0, -6], [153, 0, -2], [231, 0, -4], [306, L, -3]],

  enemies: [
    ['bee', 44, 5.5, 0],
    ['crab', 49, 0, 0, { range: 1.5 }],
    ['hopper', 83, 0, 0],
    ['bee', 95, 2.5, 0],
    ['crab', 118, 0, -6, { range: 4 }],
    ['hopper', 134, 0, 9],
    ['vine', 139, 0, -4],
    ['bee', 125, 2.5, 4],
    ['crab', 320, L, 2, { range: 2 }],
    ['crab', 342, L, -2, { range: 2 }],
  ],

  critters: [
    { model: 'monkey', x: 45.5, y: 3.2, z: -0.9, anim: 'hop', yaw: -Math.PI / 2 },
    { model: 'monkey', x: 8, y: 0, z: -7, anim: 'bob', yaw: -1.2, scale: 1.1 },
    { model: 'monkey', x: 104, y: 3, z: -6, anim: 'hop', yaw: 0.6 },
    { model: 'parrot', x: 26, y: 12, z: -6, anim: 'fly', radius: 9, speed: 1.2 },
    { model: 'parrot', x: 125, y: 9, z: 0, anim: 'fly', radius: 13, speed: 0.9 },
    { model: 'parrot', x: 290, y: -3, z: 0, anim: 'fly', radius: 10, speed: 1.1 },
    { model: 'hippo', x: 60, y: -0.4, z: -7.5, anim: 'bob', yaw: -Math.PI / 2 },
    { model: 'hippo', x: 292, y: W, z: -8, anim: 'bob', yaw: -0.4 },
    { model: 'hippo', x: 298, y: W, z: 9, anim: 'bob', yaw: -2.2, scale: 0.8 },
    { model: 'frog', x: 80, y: 0, z: -2.4, anim: 'hop', yaw: -Math.PI / 2 },
    { model: 'frog', x: 96, y: 0, z: 2.4, anim: 'hop', yaw: -Math.PI / 2, scale: 1.2 },
    { model: 'frog', x: 132, y: 0, z: -12, anim: 'hop', yaw: 0.8 },
  ],

  signs: [
    { x: 233, y: 0, z: -5.5, w: 6, h: 2.2, lift: 1.4, yaw: -Math.PI / 2, text: 'LOG FLUME', sub: 'hop in the log!', bg: ['#3fb45a', '#8a5a3a'], lights: false },
  ],

  props: [
    // The riverbanks.
    ['palm', 2, 0, -9, 1.6], ['bigLeaf', 10, 0, -5, 1.4], ['fern', -6, 0, -4, 1.3], ['palm', 12, 0, 4, 1.3],
    ['palm', 40, 0, -9, 1.8], ['fern', 48, 0, -5, 1.3], ['bigLeaf', 38, 0, 4, 1.1], ['stoneHead', 50, 0, -9, 1, 0.5],
    ['palm', 78, 0, -9, 1.7], ['bigLeaf', 86, 0, -6, 1.5], ['fern', 92, 0, 4, 1.2], ['stoneHead', 97, 0, -8, 1.1, 0.3], ['palm', 98, 0, 4.5, 1.2],
    // The temple courtyard.
    ['stoneHead', 104, 0, -12, 1.2, 0.4], ['stoneHead', 146, 0, 12, 1.2, 2.6], ['fern', 112, 0, -13, 1.3], ['bigLeaf', 144, 0, -13, 1.4],
    ['bush', 124, 0, 13, 1.2], ['fern', 137, 0, 13, 1.2], ['palm', 102, 0, 13, 1.5], ['palm', 148, 0, -13.5, 1.4],
    ['torch', 147.5, 0, -3.5, 1], ['torch', 147.5, 0, 3.5, 1],
    // Inside the temple: torches along the back wall, and the jungle behind.
    ...[160, 172, 184, 198, 210, 222].map((x) => ['torch', x, 0, -3.3, 0.9]),
    ['temple', 190, 0, -26, 1.5], ['palm', 165, 0, -12, 2.2], ['palm', 214, 0, -14, 2.4], ['bigLeaf', 180, 0, -10, 2],
    // The flume, and the lagoon.
    ['palm', 244, 0.3, -6, 1.6], ['palm', 262, -1.2, 6, 1.7], ['bigLeaf', 250, 0.3, 5, 1.4], ['fern', 266, -1.2, -5, 1.4],
    ['palm', 278, -2.7, -6, 1.8], ['bigLeaf', 280, -2.7, 6, 1.5],
    ['palm', 310, L, -4, 1.4], ['palm', 322, L, 4, 1.5], ['palm', 340, L, 4, 1.3], ['bush', 346, L, -4, 1.2],
  ],

  exit: [348, L, 0, Math.PI],
};
