// Antarctica & the Southern Lights.
// Side scroller hopping across drifting ice floes (they dip when you land on them) with whales
// breaching behind → up the glacier and down a penguin slide in the chase view, belly-sliding
// with the penguins and a launch over a crevasse → the penguin colony among the igloos, seen
// from the diorama view, with the southern lights rippling overhead → up the iceberg to the
// research hut at the top.
import { ground, block, ledge, ramp } from '../kit.js';

const floe = (x, size = 3, drift = 0, speed = 0.7) => ({ path: [[x, 0.45, 0], [x + drift + 0.05, 0.45, 0]], size: [size, size], model: 'floe', speed, loop: 'pingpong', pause: 0.8, sink: 0.35, bob: 0.08 });
// Penguins belly-sliding down the chute beside you.
const slider = (z, speed, phase = 0) => ({ model: 'penguin', anim: 'path', belly: true, speed, x: 70, y: 13, z, scale: 0.9, phase,
  path: [[70, 13, z], [90, 7, z], [96, 7, z], [112, 2.2, z], [113, 2.2, z]] });

export default {
  id: 'polar',
  tour: true,
  name: 'Antarctica',
  icon: '🐧',
  intro: 'Hop the ice floes, slide with the penguins, and watch the southern lights.',
  theme: 'polar',
  song: 'polar',
  ambience: 'polar',
  music: 'winter',
  seed: 707,
  spawn: [-8, 1, 0],
  center: [100, 5, 0],
  span: 320,
  waterY: -0.4,
  aurora: true,
  autoScatter: false,

  zones: [
    { b: [-14, -10, -8, 58, 40, 8], view: 'side', lane: 0, gate: false },
    { b: [58, -10, -8, 70, 40, 8], view: 'side', lane: 0 },
    { b: [70, -10, -6, 140, 40, 6], view: 'chase' },
    { b: [140, -10, -17, 180, 40, 17], view: 'iso' },
    { b: [180, -10, -8, 214, 40, 8], view: 'side', lane: 0 },
  ],

  platforms: [
    // The ice shelf, then the open sea with floes, a small iceberg in the middle.
    ground(-12, 6, -3, 3, 1, 'grass'),
    block(40, -4, -2.5, 46, 2, 2.5, 'stone'),
    { ...block(40, 1.7, -2.5, 46, 2, 2.5, 'grass'), noScatter: true },
    // Up the glacier.
    ground(57, 60, -3, 3, 1, 'grass'),
    ramp(60, 68, -3, 3, 1, 13, 'grass'),
    ground(68, 72, -4, 4, 13, 'grass'),
    // The penguin slide: down, a flat bit with snowmen, down again, a launch over the crevasse.
    ramp(72, 90, -4, 4, 13, 7, 'grass'),
    ground(90, 96, -4, 4, 7, 'grass'),
    ramp(96, 112, -4, 4, 7, 2.2, 'grass'),
    ground(112, 114, -4, 4, 2.2, 'grass'),
    // (invisible walls keep you in the chute)
    { b: [72, 0, -4.4, 114, 16, -4], invisible: true }, { b: [72, 0, 4, 114, 16, 4.4], invisible: true },
    ground(120, 140, -4, 4, 1, 'grass'),
    // The penguin colony.
    ground(140, 180, -16, 16, 1, 'grass'),
    // The iceberg, with ice ledges up to the research hut.
    ground(180, 214, -3, 3, 1, 'grass'),
    block(186, 1, -2, 190, 3.4, 2, 'stone'),
    ledge(191.5, 194.5, 5.6),
    ledge(195.5, 198.5, 7.8),
    block(199, 1, -3, 214, 10, 3, 'stone'),
    { ...block(199, 9.7, -3, 214, 10, 3, 'grass'), noScatter: true },
  ],

  fields: [
    // Belly slides.
    { b: [72, 1.5, -4, 90, 14, 4], kind: 'slide', dir: 0, strength: 14 },
    { b: [96, 1.5, -4, 114, 8, 4], kind: 'slide', dir: 0, strength: 14 },
    // A frozen pond in the colony.
    { b: [156, 0.9, -12, 166, 1.6, -4], kind: 'slick' },
  ],

  rides: [
    floe(9.5), floe(15, 3, 1.5, 0.6), floe(20.5), floe(26, 3.2, 2, 0.8), floe(32.5, 2.6), floe(37),
    floe(49.5, 3, 1.5, 0.6), floe(54.5),
  ],

  launchers: [
    { x: 113, y: 2.2, z: 0, w: 2, d: 7.6, power: 15, fwd: 11, color: '#7fe3f5', trigger: 'step', model: 'pad' },
  ],

  crayons: [
    [43, 2, 0],
    [70, 13, 0],
    [93, 7, 2.5],
    [130, 1, -2],
    [172, 1, 12],
    [197, 7.8, 0],
  ],

  sparkles: [
    { line: [[-8, 1.6, 0], [4, 1.6, 0], 5] },
    { line: [[9.5, 2, 0], [37, 2, 0], 10], arc: 1 },
    { line: [[49.5, 1.8, 0], [55, 1.8, 0], 3] },
    { line: [[61, 3, 0], [67, 12, 0], 5] },
    { line: [[73, 13.6, 0], [89, 8.2, 0], 7] },
    { line: [[97, 7.6, -2], [111, 3, 2], 7] },
    { line: [[115, 6, 0], [120, 6, 0], 4], arc: 2 },
    { line: [[144, 1.6, -8], [176, 1.6, 8], 10] },
    { line: [[187, 4, 0], [198, 8.4, 0], 5] },
  ],

  hearts: [[45, 2, 0], [126, 1, 2], [150, 1, 14]],
  checkpoints: [[-6, 1, -1.8], [58, 1, -1.8], [70, 13, -2], [124, 1, -2], [142, 1, 0], [182, 1, -1.8]],

  enemies: [
    ['blob', 2, 1, 0, { range: 2 }],
    ['moth', 24, 3.5, 0],
    ['snowman', 44.5, 2, 0],
    ['snowman', 93, 7, -1.5],
    ['snowman', 104, 4.6, 1.8],
    ['blob', 132, 1, 0, { range: 2 }],
    ['blob', 150, 1, -6, { range: 3 }],
    ['snowman', 168, 1, 6],
    ['blob', 174, 1, -10, { range: 3 }],
    ['bat', 196, 11, 0],
  ],

  critters: [
    { model: 'whale', x: 20, y: -1, z: -24, anim: 'breach', scale: 1.4, yaw: 0.2 },
    { model: 'whale', x: 48, y: -1, z: -30, anim: 'breach', scale: 1.1, yaw: 2.8, speed: 0.8 },
    { model: 'penguin', x: 42, y: 2, z: -1.5, anim: 'waddle', scale: 0.8 },
    { model: 'penguin', x: 44.8, y: 2, z: -1.8, anim: 'waddle', scale: 0.7, yaw: 2.5 },
    { model: 'penguin', x: -3, y: 1, z: -2.2, anim: 'waddle', scale: 0.8, yaw: 0.4 },
    slider(-2.6, 11, 0), slider(2.6, 10, 1.5), slider(-2.9, 9, 3.5),
    ...[[146, -12], [148, -10], [150, -13], [152, 4], [155, 6], [158, 5], [162, 10], [164, 12], [170, -8], [172, -12], [176, 2], [144, 8]].map(([x, z], i) => ({ model: 'penguin', x, y: 1, z, anim: i % 3 ? 'waddle' : 'hop', scale: 0.7 + (i % 4) * 0.08, yaw: i * 1.7 })),
    { model: 'penguin', x: 160, y: 1, z: 0, anim: 'waddle', scale: 1.6, yaw: 3.1 },
    { model: 'penguin', x: 150, y: 1, z: -2, anim: 'path', speed: 1.2, path: [[150, 1, -2], [158, 1, -2], [158, 1, 8], [150, 1, 8], [150, 1, -2]], scale: 0.8 },
    { model: 'penguin', x: 156, y: 1, z: -8, anim: 'path', belly: true, speed: 3, path: [[156, 1, -8], [166, 1, -8], [166, 1, -5], [156, 1, -5], [156, 1, -8]], scale: 0.8 },
  ],

  signs: [
    { x: 203, y: 10, z: -3.4, w: 6, h: 2.4, lift: 0.8, text: 'RESEARCH HUT', sub: 'south pole science!', bg: ['#e8453c', '#a82a22'], lights: false },
  ],

  props: [
    ['iceberg', 30, -1, -18, 2.2, 0.3], ['iceberg', 10, -1, -26, 3, 1.2], ['iceberg', 58, -1, -22, 2.6, 2],
    ['igloo', -9, 1, -2.4, 1.1], ['iceCrystal', 5, 1, -2.4, 1],
    ['igloo', 146, 1, 13, 1.4, 3], ['igloo', 168, 1, -14, 1.3, 0.5], ['igloo', 176, 1, 12, 1.2, 4], ['flagPole', 160, 1, 3, 1.2],
    ['iceCrystal', 142, 1, -14, 1.2], ['iceberg', 190, -1, -18, 3, 0.8], ['flagPole', 212, 10, -2.5, 1],
  ],

  exit: [208, 10, 0, Math.PI],
};
