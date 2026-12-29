// World 15 — Popsicle Peaks: snowy mountain tops made of frozen treats, and long floaty jumps.
// Side scroller over the peaks: hop across giant ice pops stuck in the snow (the striped ones
// melt away under your feet, then freeze back), a slippery ice pond and a floaty frozen canyon →
// over the shoulder: sit in the toboggan and whoosh down the winding snowy run, over the big jump
// → top-down ice rink: giant snowballs roll about while you shoot the three targets to open the
// gate → diorama: a spiral of ice pops up round the snow tower to the giant soft-serve ice cream,
// then the ice slide down → side scroller home.
import { ledge, block, pen, ramp, rampZ } from './kit.js';

const H = 3.6;   // the mountain tops
const V = -1.5;  // the snowy valley floor between them
const R = -6.5;  // the rink and the foot of the mountain
// A snowy peak that reaches all the way down.
const peak = (x0, x1, top, z0 = -3, z1 = 3, style = 'grass') => ({ b: [x0, -12, z0, x1, top, z1], style });
const POPS = ['#ff5e5e', '#ffa53a', '#b76ef0', '#62d66b', '#4aa8ff', '#ff8fc8'];
// A giant ice pop stuck stick-down in the snow (melt: striped, melts under you).
const pop = (x, top, i, melt = false, z = 0, base = V) => ({ x, z, base, top, color: POPS[i % POPS.length], melt });
// The toboggan run's slopes (down to the lake at the bottom, so nothing floats).
const slope = (x0, x1, y0, y1) => ramp(x0, x1, -4.5, 4.5, y0, y1, 'grass', -12);
// The ice pops spiralling up round the snow tower.
const spiral = Array.from({ length: 9 }, (_, i) => {
  const a = Math.PI + i * (Math.PI * 2 * 0.85) / 9, top = R + 1 + i * 0.75;
  return { x: 250 + Math.cos(a) * 8.5, z: -Math.sin(a) * 8.5, base: R, top: +top.toFixed(2), color: POPS[i % POPS.length], melt: i % 3 === 2 };
});

export default {
  id: 'popsicle',
  name: 'Popsicle Peaks',
  icon: '🧊',
  intro: 'Hop the ice pops, ride the toboggan and climb to the giant ice cream!',
  theme: 'ice',
  music: 'sky',
  song: 'popsicle',
  ambience: 'wind',
  gravity: 0.78,
  seed: 15,
  spawn: [-4, H + 0.2, 0],
  center: [150, 0, 0],
  span: 340,
  waterY: -12,

  zones: [
    { b: [-12, -20, -7, 96, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [96, -20, -9, 182, 40, 9], view: 'shoulder' },
    { b: [182, -20, -16, 228, 40, 16], view: 'top' },
    { b: [228, -20, -16, 266, 40, 16], view: 'iso' },
    { b: [266, -20, -7, 302, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The peaks, and the snowy valleys full of ice pops between them (fall in and climb out on
    // the ice blocks at the ends).
    peak(-8, 14, H),
    peak(14, 40, V),
    block(14, V, -2.5, 16, 1, 2.5, 'stone'), block(38, V, -2.5, 40, 1, 2.5, 'stone'),
    ledge(24, 28, 7.6),
    peak(40, 58, H),
    peak(58, 76, V),
    block(58, V, -2.5, 60, 1, 2.5, 'stone'), block(74, V, -2.5, 76, 1, 2.5, 'stone'),
    ledge(64.5, 68.5, 11.5),
    peak(76, 102, H),

    // The toboggan run: down the slopes, over the ravine, to the rink.
    peak(102, 104, H, -4.5, 4.5, 'path'),
    slope(104, 122, H, 0.5),
    peak(122, 128, 0.5, -4.5, 4.5),
    slope(128, 146, 0.5, -2.5),
    slope(152, 172, -3.5, -6.5),
    peak(172, 182, R, -4.5, 4.5),
    { b: [102, -12, -4.9, 182, 12, -4.5], invisible: true }, { b: [102, -12, 4.5, 182, 12, 4.9], invisible: true },

    // The ice rink.
    peak(182, 228, R, -14, 14, 'stone'),
    ...pen(182, -14, 228, 14, 0.9, 'rail', [['w', -4.5, 4.5], ['e', -3, 3]]),

    // The snow tower with the soft-serve on top, and the ice slide down.
    { ...peak(228, 266, R, -15.5, 14), noScatter: true },
    block(240, R, -15.5, 252, R + 1.4, -14.2, 'grass'), // a snowbank to stop you at the bottom of the slide
    { ...block(246, R, -4, 254, 1, 4, 'grass'), noScatter: true },
    { b: [248.4, 1, -1.6, 251.6, 7, 1.6], invisible: true }, // (the ice cream)
    rampZ(-12, -4, 244, 248, R, 1, 'stone', -12), // the ice slide down the side the pops don't go

    // Home.
    peak(266, 302, R),
    block(274, R, -1.8, 277, R + 1.2, 1.8, 'wood'),
    ledge(282, 287, R + 3.4),
  ],

  // Giant ice pops to hop across (striped ones melt!), and the spiral up the snow tower.
  pops: [
    pop(18.5, 4, 0), pop(23, 5, 1), pop(27.5, 4.4, 2, true), pop(32, 5.2, 3, true), pop(36, 4.2, 4),
    pop(62, 5.6, 5), pop(66.5, 7, 0, true), pop(71, 6, 1),
    ...spiral,
  ],

  softserve: [{ x: 250, y: 1, z: 0, r: 4.2, cone: 6, colors: ['#fff4e0', '#ff9fc0', '#fff4e0', '#8a5a36'] }],

  fields: [
    { b: [42, H, -3, 55, H + 1, 3], kind: 'slick' },
    // The frozen canyon is floaty.
    { b: [58, V, -2.5, 76, 16, 2.5], kind: 'antigrav' },
    { b: [182, R, -14, 228, R + 1, 14], kind: 'slick' },
    { b: [244, R, -12, 248, 3.2, -4], kind: 'slide', dir: Math.PI / 2, strength: 13 },
  ],

  // (Down between the giant pops there's nothing to climb, so a spring in each gap sends you back up.)
  springs: [[80, H, 0, 11.7], [20.75, V, 0, 21.5], [25.25, V, 0, 21.5], [29.75, V, 0, 21.5], [34, V, 0, 21.5]],

  rides: [
    // The toboggan.
    { path: [[100.5, H + 0.35, 0], [104, H + 0.35, 0], [113, 2.4, 2], [122, 0.85, -1.5], [125, 0.85, 1], [128, 0.85, 1.5], [137, -0.65, -2],
      [146, -2.15, 0], [148, -1.2, 0.5], [149.5, -0.9, 1], [151, -1.4, 1], [152.5, -3.2, 0.8], [162, -4.65, -2], [172, -6.15, 0], [179.5, -6.15, 0]],
      size: [2.6, 1.4], model: 'sled', speed: 9, start: 'step', oneWay: true, returns: 5 },
  ],

  // Giant snowballs rolling round the rink until the gate opens.
  pinballs: [{ arena: [186, -12, 224, 12], y: R, count: 4, r: 1.1, speed: 6, until: 'rink', color: '#ffffff', emissive: '#9fc8e8', doneText: 'The snowballs rolled away!' }],
  gates: [{ id: 'rink', b: [227.4, R, -3, 228.2, R + 3, 3] }],
  targets: [[196, R + 1.9, 12, 'rink'], [210, R + 1.9, -12, 'rink'], [221, R + 1.9, 11, 'rink']],

  crayons: [
    [26, 7.6, 0],
    [66.5, 11.5, 0],
    [149.5, 0.3, 1],
    [224, R, -11.5],
    [247.5, 1, 3],
    [284.5, R + 3.4, 0],
  ],

  sparkles: [
    { line: [[-4, H + 0.4, 0], [12, H + 0.4, 0], 7] },
    { line: [[16, H + 1.6, 0], [37, H + 1.6, 0], 8], arc: 1.5 },
    { line: [[43, H + 0.4, 0], [55, H + 0.4, 0], 6] },
    { line: [[59, 6, 0], [74, 7, 0], 7], arc: 2 },
    { line: [[78, H + 0.4, 0], [79, H + 0.4, 0], 1] },
    { line: [[80, H + 2, 0], [80, H + 6, 0], 3] },
    { line: [[90, H + 0.4, 0], [100, H + 0.4, 0], 5] },
    { line: [[106, 3.6, 0], [120, 1.6, 1.5], 7] },
    { line: [[130, 0.8, 1.5], [144, -1.2, -1], 7] },
    { line: [[154, -2.4, 0.5], [170, -5, -1], 7] },
    { line: [[186, R + 0.5, 0], [200, R + 0.5, 6], 6] },
    { line: [[206, R + 0.5, -6], [224, R + 0.5, 0], 7] },
    { line: [[246, 0.2, -5], [246, -5, -11], 5] },
    { line: [[268, R + 0.4, 0], [280, R + 0.4, 0], 6] },
  ],

  hearts: [[48, H, 0], [126, 0.5, 3], [186, R, 10], [240, R, -10], [270, R, 0]],
  checkpoints: [[-6, H, -1.8], [42, H, -1.8], [78, H, -1.8], [124, 0.5, -3], [174, R, -3.3], [231, R, -6], [268, R, -1.8]],

  pickups: [
    ['weapon', 'pop', 4, H, 0],
    ['weapon', 'horseshoe', 188, R, -10],
    ['weapon', 'lollipop', 272, R, 0],
  ],

  enemies: [
    ['bat', 26, H + 5, 0],
    ['snowman', 50, H, 0],
    ['jelly', 67, 9, 0],
    ['eraser', 92, H, 0, { range: 3 }],
    ['bat', 118, 5, 2],
    ['bat', 140, 2, -2],
    ['snowman', 200, R, -8],
    ['jelly', 214, R + 1.6, 6],
    ['snowman', 236, R, 10],
    ['bat', 250, 4, -8],
    ['snowman', 290, R, 0],
  ],

  signs: [
    { x: 97, y: H, z: -3, w: 5.5, h: 1.8, lift: 1.2, yaw: 0, text: 'TOBOGGAN', sub: 'hop on and hold tight!', bg: ['#e8453c', '#ffffff'], fg: '#2a2f36', lights: false },
    { x: 11, y: H, z: -2.6, w: 5, h: 1.8, lift: 1.2, yaw: 0, text: 'ICE POPS', sub: 'stripy ones melt!', bg: ['#ff8fc8', '#4aa8ff'], lights: false },
  ],

  props: [
    ['snowyPine', 2, H, -2.4, 1.2], ['snowyPine', 8, H, -2.6, 1.5], ['iceCrystal', 13, H, 2.3, 1],
    ['iceCrystal', 20, V, -2.4, 1.1], ['snowyPine', 30, V, -2.6, 1.6], ['iceCrystal', 45, H, -2.3, 1.2], ['snowyPine', 53, H, -2.4, 1.3],
    ['iceCrystal', 64, V, -2.4, 1.4], ['snowyPine', 82, H, -2.4, 1.4], ['igloo', 94, H, -1.9, 1.3, 0.3],
    // Along the toboggan run (outside the banks).
    ['snowyPine', 108, 3, -6.5, 1.6], ['snowyPine', 116, 2, 6.5, 1.5], ['snowyPine', 132, 0, -6.5, 1.7], ['snowyPine', 140, -1, 6.5, 1.5],
    ['iceCrystal', 149, -12, -8, 4], ['snowyPine', 158, -4, -6.5, 1.6], ['snowyPine', 166, -5.5, 6.5, 1.5], ['igloo', 176, R, 6.5, 1.5, 3.4],
    // The rink and the tower.
    ['igloo', 185, R, -12, 1.6, 0.8], ['snowyPine', 226, R, 12.5, 1.3], ['snowyPine', 226, R, -12.5, 1.3],
    ['snowyPine', 232, R, 12, 1.6], ['iceCrystal', 262, R, -11, 1.5], ['snowyPine', 264, R, 11, 1.6], ['igloo', 234, R, -12, 1.4, 0.6],
    // Home.
    ['snowyPine', 270, R, -2.4, 1.3], ['iceCrystal', 280, R, -2.3, 1.2], ['snowyPine', 292, R, -2.5, 1.5], ['igloo', 299, R, -4.5, 1.6, 0.3],
  ],

  exit: [296, R, 0, Math.PI],
};
