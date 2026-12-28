// Pinball Palace — inside a giant pinball machine.
// Side-scroller launch lane with bumpers → a giant plunger fires you up onto the table → a big
// top-down table: flippers fling you up the playfield, a bumper cluster bounces you about, two
// ramps climb to balconies, and three giant steel pinballs roll around until you light all five
// targets and win the JACKPOT → a chase-view belly slide down the drain lane to the house.
import { ground, block, ramp, ledge } from '../kit.js';

const T = 8; // playfield height
const wallN = (x0, x1, z) => block(x0, T, z - 0.3, x1, T + 1.3, z + 0.3, 'rail');
const wallE = (x, z0, z1) => block(x - 0.3, T, z0, x + 0.3, T + 1.3, z1, 'rail');

export default {
  id: 'pinball',
  tour: true,
  name: 'Pinball Palace',
  icon: '🕹️',
  intro: 'Bumpers, flippers and giant pinballs. Light the targets for the JACKPOT!',
  theme: 'pinball',
  song: 'pinball',
  ambience: 'arcade',
  music: 'city',
  seed: 101,
  spawn: [0, 0.2, 0],
  center: [70, 0, 0],
  span: 300,
  waterY: -6,
  autoScatter: false,

  zones: [
    { b: [-12, -20, -8, 34, 40, 8], view: 'side', lane: 0, gate: false },
    { b: [34, 2, -26, 98, 40, 26], view: 'top' },
    { b: [98, -10, -8, 152, 40, 8], view: 'chase' },
  ],

  platforms: [
    // The launch lane.
    ground(-10, 34, -3, 3, 0, 'path'),
    ledge(13, 17, 3.2),
    block(21.5, 0, -3, 23, 1.2, 3, 'cardboard'),
    // The table: one big playfield.
    block(34, 3, -24, 98, T, 24, 'grass'),
    wallN(34, 98, -23.7), wallN(34, 98, 23.7),
    wallE(34.3, -24, -4), wallE(34.3, 4, 24), // (an opening where the plunger fires you in)
    wallE(97.7, -24, -3), wallE(97.7, 3, 24),
    // Ramps up to the two balconies (left and right), and the balconies.
    ramp(50, 70, -21.5, -16.5, T, 12, 'path'),
    ramp(50, 70, 16.5, 21.5, T, 12, 'path'),
    block(70, T, -23.4, 97.4, 12, -14, 'cardboard'),
    block(70, T, 14, 97.4, 12, 23.4, 'cardboard'),
    // Lane guides under the flippers.
    block(35, T, -14, 40, T + 0.8, -12.8, 'stone'),
    block(35, T, 12.8, 40, T + 0.8, 14, 'stone'),
    // The drain: a slide down to the house.
    block(98, T - 5, -4, 104, T, 4, 'grass'),
    ramp(104, 124, -4, 4, T, 2, 'path'),
    ground(124, 152, -4, 4, 2, 'grass'),
    // Its rails, all the way down, with invisible walls above them so a hop can't tip you out.
    ...[-4, 3.7].flatMap((z) => [
      block(98.4, T, z, 104, T + 0.7, z + 0.3, 'rail'),
      ramp(104, 124, z, z + 0.3, T + 0.7, 2.7, 'rail'),
      block(124, 2, z, 152, 2.7, z + 0.3, 'rail'),
      { b: [98.4, 2, z, 152, 18, z + 0.3], invisible: true },
    ]),
  ],


  bumpers: [
    { x: 9, y: 0, z: 0, r: 0.8, color: '#7fe3f5', up: true, power: 14 },
    { x: 19, y: 0, z: 0, r: 0.8, color: '#ffe14d', up: true, power: 16 },
    { x: 45, y: T, z: -10, r: 0.9, color: '#7fe3f5' },
    { x: 45, y: T, z: 10, r: 0.9, color: '#7fe3f5' },
    { x: 66, y: T, z: 0, r: 1.3, color: '#ff4f9a' },
    { x: 72, y: T, z: -5, r: 1.3, color: '#ffe14d' },
    { x: 72, y: T, z: 5, r: 1.3, color: '#62d66b' },
    { x: 80, y: T, z: 0, r: 1.1, color: '#b76ef0' },
  ],
  flippers: [
    { x: 36, y: T, z: -8, yaw: -0.4, len: 4, color: '#ff4f9a', fwd: 12, power: 14 },
    { x: 36, y: T, z: 8, yaw: 0.4, len: 4, color: '#ff4f9a', fwd: 12, power: 14 },
  ],
  launchers: [
    // The plunger: run onto it and it fires you up onto the table.
    { x: 28, y: 0, z: 0, w: 2.4, d: 2.4, power: 26, fwd: 8, color: '#ff4f9a', trigger: 'step' },
    { x: 58, y: T, z: -12, every: 2.6, power: 14, color: '#62d66b' },
    { x: 58, y: T, z: 12, every: 2.6, offset: 1.3, power: 14, color: '#62d66b' },
    { x: 136, y: 2, z: 0, power: 15, fwd: 6, color: '#ffe14d', trigger: 'step' },
  ],
  pinballs: [{ arena: [38, -20, 94, 20], y: T, count: 3, r: 0.9, speed: 7.5, until: 'jackpot' }],

  fields: [
    { b: [104, 1.5, -4, 124, 9, 4], kind: 'slide', dir: 0, strength: 14 },
  ],

  targets: [
    [78, 13.5, -19, 'jackpot'], [90, 13.5, -18, 'jackpot'],
    [78, 13.5, 19, 'jackpot'], [90, 13.5, 18, 'jackpot'],
    [92, 9.5, 0, 'jackpot'],
  ],
  gates: [{ b: [97.6, T, -3, 98.4, T + 4, 3], id: 'jackpot' }],

  crayons: [
    [15, 3.2, 0],
    [52, T, 0],
    [86, 12, -19],
    [86, 12, 19],
    [60, T, -18],
    [140, 2, 0],
  ],

  sparkles: [
    { line: [[2, 0.2, 0], [7, 0.2, 0], 4] },
    { line: [[13.5, 3.8, 0], [16.5, 3.8, 0], 3] },
    { line: [[24, 0.2, 0], [27, 0.2, 0], 3] },
    { line: [[40, T + 0.2, 0], [50, T + 0.2, 0], 5] },
    { line: [[52, T + 0.5, -19], [68, 11.5, -19], 6] },
    { line: [[52, T + 0.5, 19], [68, 11.5, 19], 6] },
    { line: [[62, T + 0.3, -8], [62, T + 0.3, 8], 5] },
    { line: [[76, 12.2, -17], [95, 12.2, -17], 6] },
    { line: [[76, 12.2, 17], [95, 12.2, 17], 6] },
    { line: [[100, T + 0.3, 0], [122, 2.5, 0], 10] },
    { line: [[128, 2.3, 0], [145, 2.3, 0], 6] },
  ],

  hearts: [[88, 12, 21], [130, 2, 0]],
  checkpoints: [[4, 0, -1.8], [42, T, 0], [100, T, -2]],

  enemies: [
    ['blob', 5.5, 0, 0, { range: 1 }],
    ['blob', 24.5, 0, 0, { range: 1 }],
    ['blob', 55, T, 4, { range: 3 }],
    ['blob', 76, T, -8, { range: 3 }],
    ['crab', 86, 12, 19, { range: 3 }],
    ['crab', 86, 12, -19, { range: 3 }],
    ['bat', 70, T + 5, 12],
    ['bat', 62, T + 5, -10],
    ['moth', 115, 8, 0],
    ['blob', 132, 2, 0, { range: 2 }],
  ],

  // The backglass above the top of the table, and lights painted all over the playfield.
  signs: [
    { x: 99, y: T, z: 0, w: 20, h: 8, lift: 4, yaw: -Math.PI / 2, text: 'RAINBOW PINBALL', sub: 'LIGHT ALL 5 FOR THE JACKPOT!' },
    { x: 26, y: 0, z: -3.8, w: 6, h: 2.6, lift: 1.2, text: 'LAUNCH!', sub: 'run onto the plunger', bg: ['#ff4f9a', '#b82a6a'] },
  ],
  decals: [
    ...[0, 1, 2, 3, 4].map((i) => ({ x: 42 + i * 3.2, y: T, z: 0, shape: 'arrow', size: 1.6, color: ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff'][i], blink: 5, phase: -i * 0.8 })),
    ...[-1, 1].map((s) => ({ x: 53, y: T, z: s * 14, shape: 'arrow', size: 2.2, color: '#7fe3f5', yaw: 0, blink: 3 })),
    ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: 60 + Math.cos(i / 6 * Math.PI * 2) * 11, y: T, z: Math.sin(i / 6 * Math.PI * 2) * 11, shape: 'star', size: 1.5, color: ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'][i], blink: 2.5, phase: i })),
    { x: 72, y: T, z: 0, shape: 'ring', size: 7, color: '#ffe14d', blink: 1.5 },
    ...[0, 1, 2].map((i) => ({ x: 40 + i * 2, y: T, z: -18, shape: 'circle', size: 1, color: '#ff4f9a', blink: 6, phase: i })),
    ...[0, 1, 2].map((i) => ({ x: 40 + i * 2, y: T, z: 18, shape: 'circle', size: 1, color: '#ff4f9a', blink: 6, phase: i })),
    ...[0, 1, 2, 3].map((i) => ({ x: 106 + i * 4.5, y: 7 - i * 1.3, z: 0, shape: 'arrow', size: 1.8, color: '#ffe14d', blink: 5, phase: -i })),
  ],

  props: [
    ['neonStar', -6, 0, -2.5, 1.2], ['neonStar', 32, 0, -2.5, 1.2],
    ['neonStar', 36, T, -20, 1.4], ['neonStar', 36, T, 20, 1.4], ['neonStar', 95, 12, -21, 1.2], ['neonStar', 95, 12, 21, 1.2],
    ['neonStar', 126, 2, -3, 1.2], ['neonStar', 150, 2, 3, 1.2],
  ],

  exit: [146, 2, 0, Math.PI],
};
