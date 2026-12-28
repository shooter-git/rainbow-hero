// World 2 — Crayon Canyon: red-rock canyon country.
// Side scroller along the canyon rim, over the mesas and a wobbly rope bridge across the chasm,
// then down the switchback to the river → over the shoulder rafting down the canyon river
// between towering red walls, under a natural rock arch (swim if you fall in: the current
// carries you along) → a chase run down a ghost town's main street with tumbleweeds rolling at
// you → up to the lookout and a sky ride over the canyon among the hot-air balloons → the
// trading post and home.
import { block, ledge, pillar, stairs } from './kit.js';

const B = -12; // the canyon floor, far below
const R = -6;  // the river's surface level
// Red-rock cliffs: tall blocks reaching right down to the canyon floor.
const cliff = (x0, x1, top, z0 = -3, z1 = 3) => block(x0, B, z0, x1, top, z1, 'grass');
const rock = (x, z, half, top) => pillar(x, z, half, top, 'stone', B + 3);
// A false-front building on the ghost town's main street, facing the street.
const shop = (x0, x1, h, side) => block(x0, 0, side > 0 ? 6 : -13, x1, h, side > 0 ? 13 : -6, 'wood');

export default {
  id: 'canyon',
  name: 'Crayon Canyon',
  icon: '🌵',
  intro: 'Cross the rope bridge, raft the canyon river, and fly over it all!',
  theme: 'canyon',
  music: 'canyon',
  song: 'canyon',
  ambience: 'canyon',
  seed: 21,
  spawn: [-6, 0.2, 0],
  center: [170, 0, 0],
  span: 380,
  waterY: B,
  backdrop: '#b8653f', // the canyon floor
  autoScatter: false,

  zones: [
    { b: [-14, -14, -7, 70, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [70, -14, -9, 158, 6, 9], view: 'shoulder' },
    { b: [158, -14, -6, 236, 40, 6], view: 'chase' },
    { b: [236, -2, -10, 320, 30, 10], view: 'rail' },
    { b: [320, -14, -7, 360, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The canyon rim: mesas, a spring, and the rope bridge across the chasm.
    cliff(-14, 14, 0),
    rock(18, 0, 1.6, 1.6), rock(24.5, 0, 1.8, 3),
    cliff(28, 36, 0),
    // (the rope bridge's planks and ropes are in `bridges`; here are its posts, one at each corner)
    ...[-1.05, 1.05].flatMap((z) => [block(36.3, 0, z - 0.12, 36.55, 1, z + 0.12, 'rail'), block(49.45, 0, z - 0.12, 49.7, 1, z + 0.12, 'rail')]),
    cliff(49, 62, 0),
    block(53, 0, -1.5, 56, 1.2, 1.5, 'stone'), ledge(56, 60, 3.4),
    // The switchback down to the river and the raft landing.
    ...stairs(62, -3, 3, 1, 2, -1.5, 'stone').map((p) => ({ ...p, b: [p.b[0], B, p.b[2], p.b[3], -1.5, p.b[5]] })),
    block(64, B, -3, 66, -3, 3, 'stone'), block(66, B, -3, 68, -4.5, 3, 'stone'),
    block(68, B, -4, 74, R + 0.3, 4, 'wood'), // the landing

    // The canyon river: tall red walls either side, the river bed, rocks, a natural arch.
    block(68, B, -40, 158, 2, -9, 'grass'), block(68, B, 9, 158, 2, 40, 'grass'),
    block(74, B, -9, 150, R - 3, 9, 'stone'),
    block(84, R - 3, 6.5, 96, R + 0.2, 9, 'path'), block(122, R - 3, -9, 132, R + 0.2, -6.5, 'path'), // sandy banks
    rock(92, -5, 1, R + 0.9), rock(101, 4.5, 1.2, R + 0.7), rock(116, -3, 1, R + 0.9), rock(136, 5, 1.1, R + 0.8),
    block(110, -1.2, -9, 120, 2, 9, 'grass'), // the natural rock arch over the river
    // The beach at the end, and the steps up into the ghost town.
    block(148, B, -9, 158, R + 0.1, 9, 'path'),
    block(152, B, -3, 154, -4.4, 3, 'stone'), block(154, B, -3, 156, -2.9, 3, 'stone'), block(156, B, -3, 158, -1.4, 3, 'stone'),

    // The ghost town's main street.
    block(158, B, -13, 236, 0, 13, 'path'),
    shop(162, 172, 5.5, -1), shop(174, 182, 4.5, -1), shop(186, 198, 6, -1), shop(204, 214, 5, -1),
    shop(164, 176, 5, 1), shop(180, 190, 6.5, 1), shop(194, 204, 4.5, 1), shop(208, 216, 5.5, 1),
    block(198, 0, -1.2, 201, 1.2, 1.2, 'wood'), // a wagon to hop on
    // Up to the lookout, and off into the sky ride.
    ...stairs(220, -2.5, 2.5, 3, 2, 1.45, 'stone'),
    block(226, B, -3, 236, 4.4, 3, 'stone'),

    // The trading post, and home.
    cliff(316, 360, 0),
    block(330, 0, -1.4, 333, 1.2, 1.4, 'wood'),
  ],

  fields: [
    // The canyon river: swim if you fall in, and the current carries you downstream.
    { b: [74, R - 3, -9, 150, R, 9], kind: 'water', color: '#3fb4c9' },
    { b: [74, R - 3, -9, 148, R + 0.4, 9], kind: 'current', dir: 0, strength: 3.5 },
  ],

  rides: [
    { path: [[72, R + 0.25, 0], [88, R + 0.25, -3.5], [104, R + 0.25, 0.5], [115, R + 0.25, 1], [128, R + 0.25, 3], [140, R + 0.25, -1], [147, R + 0.25, 0]], size: [3.4, 2.6], model: 'raft', speed: 4.2, start: 'step', returns: 2.5, bob: 0.12 },
  ],

  springs: [[27.5, 0, 0, 20]],

  rollers: [
    // Tumbleweeds blowing down main street.
    { from: [234, 0.5, -2.5], to: [160, 0, -2.5], every: 5, speed: 5.5 },
    { from: [234, 0.5, 2.5], to: [160, 0, 2.5], every: 5, speed: 5.5, offset: 2.5 },
  ],

  // The wobbly rope bridge: it sags under your feet, and halfway across it gives way!
  bridges: [{ xs: [37.5, 39.3, 41.1, 42.9, 44.7, 46.5, 48.3], y0: 0, sag: 1.1, z: 0, depth: 1.8, posts: [36.42, 49.57], ropeY: 0.85, ropeZ: 1.05, collapse: true }],

  crayons: [
    [24.5, 3, 0],
    [58, 3.4, 0],
    [90, R + 0.2, 7.8],
    [116, R + 0.9, -3],
    [199.5, 1.2, 0],
    [270, 11, 0],
  ],

  sparkles: [
    { line: [[-8, 0.6, 0], [12, 0.6, 0], 8] },
    { line: [[14.5, 1.2, 0], [17, 2.2, 0], 3] },
    { line: [[37, 0.4, 0], [48.5, 0.4, 0], 7], arc: -0.6 },
    { line: [[64, -1.2, 0], [70, -4.8, 0], 4] },
    { line: [[76, R + 1.5, 0], [146, R + 1.5, 0], 22] },
    { line: [[162, 0.6, 0], [218, 0.6, 0], 18] },
    { line: [[240, 6, 0], [255, 8, -5], 6] },
    { line: [[258, 8, -5], [272, 11, 0], 6] },
    { line: [[280, 11, 0], [295, 5, 5], 6] },
    { line: [[298, 5, 5], [314, 3, 0], 6] },
    { line: [[322, 0.6, 0], [328, 0.6, 0], 4] },
  ],

  hearts: [[46, 0, 0], [127, R + 0.2, -7.5], [170, 0, 3], [324, 0, 0]],
  pickups: [['weapon', 'bubble', 32, 0, 0], ['weapon', 'banana', 208, 0, 0], ['fuel', 212, 0, -2]],
  checkpoints: [[-2, 0, -1.8], [31, 0, -1.8], [71.5, R + 0.3, -2.8], [160, 0, -3], [322, 0, -1.8]],

  enemies: [
    ['crab', 8, 0, 0, { range: 2 }],
    ['crab', 32, 0, 0, { range: 2 }],
    ['bee', 57, 5.4, 0],
    ['crab', 56, 0, 0, { range: 1.5 }],
    ['crab', 90, R + 0.2, 7.5, { range: 3 }],
    ['bat', 114, R + 3, 0],
    ['bat', 118, R + 3.5, -2],
    ['crab', 127, R + 0.2, -7.5, { range: 3 }],
    ['crab', 182, 0, -3, { range: 2 }],
    ['bee', 192, 2.5, 2],
    ['bee', 250, 8, 3],
    ['bee', 285, 7, -3],
    ['crab', 340, 0, 0, { range: 2 }],
  ],

  critters: [
    { model: 'gull', x: 30, y: 12, z: -10, anim: 'circle', radius: 16, speed: 0.35, scale: 1.1 },
    { model: 'gull', x: 110, y: 8, z: 0, anim: 'circle', radius: 20, speed: -0.3, scale: 1.1 },
  ],

  signs: [
    { x: 167, y: 0, z: -5.8, w: 6, h: 1.8, lift: 3.4, text: 'SALOON', bg: ['#8a5a3a', '#5a3a22'], lights: false },
    { x: 192, y: 0, z: -5.8, w: 7, h: 1.8, lift: 3.8, text: 'GENERAL STORE', bg: ['#b8653f', '#7a3a22'], lights: false },
    { x: 185, y: 0, z: 5.8, w: 6, h: 1.8, lift: 4, yaw: Math.PI, text: 'SHERIFF', bg: ['#3b6fd0', '#1f3f8a'], lights: false },
    { x: 212, y: 0, z: 5.8, w: 5.5, h: 1.8, lift: 3.2, yaw: Math.PI, text: 'BANK', bg: ['#62a860', '#3a6a3a'], lights: false },
    { x: 338, y: 0, z: -3.2, w: 7, h: 2.4, lift: 1.8, text: 'TRADING POST', sub: 'welcome, partner!', bg: ['#8a5a3a', '#5a3a22'], lights: false },
  ],

  props: [
    ['mesa', 10, B, -24, 4], ['mesa', 40, B, -28, 5], ['mesa', 60, B, -22, 3.6], ['mesa', 2, B, 22, 3.4],
    ['cactus', 4, 0, -2.4, 1.2], ['cactus', 30, 0, -2.2, 1.4], ['cactus', 52, 0, 2.2, 1.1], ['rock', 12, 0, 2.4, 1],
    ['cactus', 90, R + 0.2, 8.3, 1], ['cactus', 128, R + 0.2, -8.2, 1.1],
    ['barrel', 170, 0, -4.4, 1], ['barrel', 171, 0, -4.8, 0.9], ['barrel', 206, 0, 4.5, 1],
    ['tumbleweed', 176, 0, 4.6, 1], ['cactus', 218, 0, -4.8, 1.3],
    ['mesa', 238, B, 15, 5.2], ['mesa', 240, B, -15, 4.6], ['mesa', 258, B, 17, 5.8], ['mesa', 262, B, -16, 5.4],
    ['mesa', 282, B, 16, 5], ['mesa', 286, B, -17, 6], ['mesa', 302, B, 15, 4.8],
    ...[[246, 14, -9], [262, 18, 9], [276, 12, -8], [292, 16, 8], [306, 20, -6]].map(([x, y, z], i) => ['balloon', x, y, z, 4 + (i % 2), i]),
    ['barrel', 334, 0, -2.2, 1], ['cactus', 346, 0, -2.2, 1.2], ['tumbleweed', 326, 0, 2.2, 1],
  ],

  exit: [352, 0, 0, Math.PI],
};
