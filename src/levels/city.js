// World 5 — Neon Doodle City: a sparkly night in the big city.
// Side scroller across the rooftops (fire escapes in the gaps catch you if you fall, a neon
// billboard to bounce on, a window-washer's lift) and down the fire escape → first person down
// the subway steps and onto the train, riding through the tunnel inside the carriage to the next
// station → over the shoulder in the neon plaza: shoot the three targets to open the gate, and
// the fountain pops you up → a chase run through the night market, trash cans rolling at you →
// the park, with fireworks bursting overhead, and home.
import { ground, ledge, block, rails, pen, mover } from './kit.js';

// A building: a tall block from the street to its rooftop.
const roof = (x0, x1, top, z0 = -3, z1 = 3) => ({ b: [x0, -1, z0, x1, top, z1], style: 'grass' });
// A fire-escape landing in the gap between buildings.
const escape = (x0, x1, y) => ({ ...ledge(x0, x1, y), style: 'rail' });
const S = -4; // the subway platform level

export default {
  id: 'city',
  name: 'Neon Doodle City',
  icon: '🌃',
  intro: 'Hop the rooftops, ride the subway and light up three targets!',
  theme: 'city',
  music: 'city',
  song: 'city',
  ambience: 'nightcity',
  seed: 33,
  spawn: [-6, 6.2, 0],
  center: [130, 0, 0],
  span: 330,
  waterY: -0.3,
  backdrop: '#2f3170', // the streets, far and wide
  killY: -9, // (the subway runs below the streets)
  autoScatter: false,

  zones: [
    { b: [-14, -10, -7, 64, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [64, -10, -5, 128, 6, 5], view: 'first' },
    { b: [128, -10, -16, 170, 40, 16], view: 'shoulder' },
    { b: [170, -10, -8, 232, 40, 8], view: 'chase' },
    { b: [232, -10, -14, 272, 40, 14], view: 'iso', gateAt: [234, 0] },
  ],

  platforms: [
    // The street far below the rooftops, and the buildings.
    ground(-14, 66, -3, 3, 0, 'path'),
    roof(-14, 14, 6), roof(17, 26, 7.5), roof(29, 36, 9), roof(46, 53, 8), roof(55, 62, 6),
    ledge(20, 24, 10.5),
    // Fire escapes in the gaps: fall and they catch you, then climb back up.
    escape(14.2, 16.8, 3), escape(14.2, 16.8, 5.2), escape(26.2, 28.8, 3.6), escape(26.2, 28.8, 6),
    escape(36.4, 38, 4.2), escape(36.4, 38, 6.8), escape(53.2, 54.8, 3.4), escape(53.2, 54.8, 5.6),
    // A neon billboard to bounce on, and the window-washer's lift.
    { ...block(38, 7.4, -1.6, 41.5, 7.9, 1.6, 'cardboard'), bouncy: 15 },
    mover(42.5, 2.5, -1.6, 45.3, 1.6, 'y', 5, 0.7, 'wood'),
    block(49, 8, -1.5, 51, 9.2, 1.5, 'stone'),
    // Down the fire escape to the street.
    escape(62.3, 64, 4), escape(62.3, 64, 2),

    // The subway: steps down, the platforms, the tunnel, and the train.
    block(64, -6, -4.4, 128, -5, 4.4, 'path'), // the track bed
    block(64, -5, -4.4, 128, 0.6, -4, 'grass'), block(64, -5, 4, 128, 0.6, 4.4, 'grass'), // tunnel walls
    block(70, 0, -4.4, 124, 0.8, 4.4, 'grass'), // tunnel roof
    block(66, -5, -4, 67.5, -1.2, 4, 'stone'), block(67.5, -5, -4, 69, -2.4, 4, 'stone'), block(69, -5, -4, 70.5, -3.6, 4, 'stone'),
    block(70.5, -5, -4, 74.5, S, 4, 'stone'), // platform A
    block(122, -5, -4, 124.5, S, 4, 'stone'), // platform B
    block(124.5, -5, -4, 125.8, -2.8, 4, 'stone'), block(125.8, -5, -4, 127, -1.6, 4, 'stone'), block(127, -5, -4, 128.5, -0.4, 4, 'stone'),

    // The neon plaza, with its gate out.
    ground(128, 170, -15, 15, 0, 'path'),
    ...pen(128, -15, 170, 15, 0.9, 'rail', [['w', -3, 3], ['e', -3.2, 3.2]]),
    block(134, 0, -12, 140, 2.4, -8, 'stone'),
    block(156, 0, -11, 158, 3, -5, 'hedge'),
    block(146, 0, -3, 150, 3.6, 3, 'wood'),

    // The night market street.
    ground(170, 232, -4.5, 4.5, 0, 'path'),
    ...rails(171, 231, -4.5, 4.5),
    block(186, 0, -4.2, 187, 1, 0, 'hedge'),
    block(199, 0, 0, 200, 1, 4.2, 'hedge'),
    block(214, 0, -4.2, 215, 0.6, 4.2, 'wood'),

    // The park.
    ground(232, 272, -12, 12),
    block(244, 0, 6, 248, 1.4, 10, 'stone'),
  ],

  // (The first is down on the street, under the fire escapes: the way back up if you slip past the lift.)
  springs: [[37.2, 0, 0, 22], [152, 0, 8]],

  launchers: [
    // The plaza fountain, and the park's.
    { x: 142, y: 0, z: 6, w: 2, d: 2, power: 16, every: 2.6, model: 'geyser' },
    { x: 252, y: 0, z: 0, w: 2, d: 2, power: 15, every: 2.4, model: 'geyser' },
  ],

  rides: [
    // The subway train: step aboard at the first platform, off at the next.
    { path: [[79.5, S, 0], [117, S, 0]], size: [10, 3.2], model: 'subway', speed: 7, start: 'step', returns: 3, oneWay: true, track: 'rails' },
  ],

  gates: [{ id: 'plaza', b: [169.4, 0, -3.2, 170.2, 3, 3.2] }],
  targets: [[137, 4.2, -10, 'plaza'], [152, 4.5, 11, 'plaza'], [163, 2.2, -8, 'plaza']],

  rollers: [
    { from: [230, 0, -2.4], to: [172, 0, -2.4], every: 4, speed: 5.5, model: 'barrel' },
    { from: [230, 0, 2.4], to: [172, 0, 2.4], every: 4, speed: 5.5, model: 'barrel', offset: 2 },
  ],

  fireworks: [{ x: 252, y: 18, z: 0, every: 1.1, spread: 20 }, { x: 200, y: 20, z: -14, every: 2.4, spread: 30 }],

  crayons: [
    [22, 10.5, 0],
    [50, 9.2, 0],
    [123, S, 3],
    [148, 3.6, 0],
    [205, 0, -3],
    [246, 1.4, 8],
  ],

  sparkles: [
    { line: [[-8, 6.8, 0], [12, 6.8, 0], 8] },
    { line: [[14.5, 8, 0], [17.5, 8.8, 0], 3], arc: 1 },
    { line: [[26.5, 9, 0], [29, 10, 0], 3], arc: 1 },
    { line: [[38.5, 9.5, 0], [45, 11, 0], 5], arc: 2 },
    { line: [[56, 6.8, 0], [61, 6.8, 0], 3] },
    { line: [[71, S + 0.6, 0], [74, S + 0.6, 0], 2] },
    { line: [[78, S + 1.2, 0], [118, S + 1.2, 0], 16] },
    { line: [[130, 0.6, 0], [140, 0.6, 0], 6] },
    { line: [[142, 3, 6], [142, 9, 6], 4] },
    { line: [[174, 0.6, 0], [182, 0.6, 0], 5] },
    { line: [[188, 0.6, 2.5], [198, 0.6, -2.5], 7] },
    { line: [[209, 0.5, 0], [214, 0.5, 0], 4], arc: 2.2 },
    { line: [[236, 0.6, -6], [236, 0.6, 6], 6] },
    { line: [[252, 3, 0], [252, 9, 0], 4] },
  ],

  hearts: [[35, 9, 0], [72, S, -3], [164, 0, 12], [234, 0, -8]],
  pickups: [['weapon', 'bubble', 4, 6, 0], ['weapon', 'star', 48, 8, 0], ['weapon', 'chicken', 72, S, 2.5], ['weapon', 'meteor', 134, 0, 4], ['weapon', 'tornado', 178, 0, 2.5], ['weapon', 'yoyo', 256, 0, -6]],
  checkpoints: [[-4, 6, -1.8], [63, 0, -1.8], [71.5, S, -3], [131, 0, -5], [172, 0, -3.3], [236, 0, 8]],

  enemies: [
    ['gear', 8, 6, 0, { range: 3 }],
    ['gear', 32, 9, 0, { range: 2 }],
    ['jelly', 42, 11, 0],
    ['gear', 58, 6, 0, { range: 2 }],
    ['gear', 140, 0, 6, { range: 6 }],
    ['jelly', 154, 2, -2],
    ['gear', 160, 0, 8, { range: 5 }],
    ['jelly', 190, 1.4, 0],
    ['gear', 220, 0, -2],
    ['gear', 242, 0, -6],
    ['jelly', 258, 2, 4],
  ],

  signs: [
    { x: 39.8, y: 7.9, z: -0.6, w: 4, h: 1.8, lift: 0.1, text: 'BOUNCE!', sub: 'neon trampoline', bg: ['#ff4f9a', '#8a2a6a'] },
    { x: 72, y: S, z: -3.9, w: 5, h: 1.6, lift: 1.4, text: 'DOODLE ST', sub: 'trains every minute', bg: ['#3b3d7a', '#1a1446'], lights: false },
    { x: 123, y: S, z: -3.9, w: 5, h: 1.6, lift: 1.4, text: 'NEON SQ', sub: 'way out', bg: ['#3b3d7a', '#1a1446'], lights: false },
    { x: 200, y: 0, z: -5.2, w: 8, h: 2.4, lift: 2.2, text: 'NIGHT MARKET', bg: ['#ffe14d', '#ff8fc8'], fg: '#2a1e5c' },
  ],

  props: [
    // Tall buildings behind the rooftops and along the market street.
    ['building', 2, -1, -9, 2.4], ['building', 13, -1, -10, 3], ['building', 25, -1, -9, 2.3], ['building', 37, -1, -11, 3.3],
    ['building', 50, -1, -9.5, 2.6], ['building', 60, -1, -10, 2.1],
    ['streetlamp', 4, 6, -2.4, 1], ['trafficCone', 58, 6, -2.2, 1],
    ['lantern', 80, -3, -3.6, 0.9], ['lantern', 92, -3, 3.6, 0.9], ['lantern', 104, -3, -3.6, 0.9], ['lantern', 116, -3, 3.6, 0.9],
    ['streetlamp', 131, 0, 12, 1, 0], ['streetlamp', 165, 0, -12, 1, Math.PI],
    ['neonStar', 132, 0, -13, 1.2], ['neonStar', 164, 0, 13, 1.2],
    ['building', 176, -1, -12, 2.8], ['building', 188, -1, 12, 2.3], ['building', 200, -1, -12, 3.1], ['building', 212, -1, 12, 2.6],
    ['building', 224, -1, -12, 2.4],
    ...[176, 184, 192, 208, 216, 224].map((x, i) => ['lantern', x, 0, i % 2 ? 4.2 : -4.2, 1.1]),
    ['trafficCone', 180, 0, 3.8], ['trafficCone', 206, 0, -3.8],
    ['tree', 238, 0, 10, 1.1], ['tree', 266, 0, -10, 1.3], ['bush', 256, 0, -10, 1.2], ['streetlamp', 240, 0, -10, 1],
  ],

  exit: [264, 0, 0, Math.PI],
};
