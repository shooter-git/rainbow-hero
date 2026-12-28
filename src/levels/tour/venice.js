// Venice at High Tide — the tide comes in and goes out the whole time you play.
// Side scroller along a canal walkway (hop the mooring posts) and up over the rooftops, across
// the washing lines → over the shoulder riding a gondola down the Grand Canal, under the bridges →
// top-down Piazza San Marco, which floods at high tide (acqua alta!): keep to the raised
// boardwalks or wade → side scroller up the outside of the bell tower to the house at the top.
import { ground, block, ledge, ramp, mover } from '../kit.js';

// Every bit of water in Venice shares one tide.
const TIDE = { amp: 0.55, period: 10 };
const water = (x0, z0, x1, z1, top = -0.1, bottom = -4) => ({ b: [x0, bottom, z0, x1, top, z1], kind: 'water', tide: TIDE });
const house = (x0, x1, top, style = 'brick') => block(x0, -1, -3, x1, top, 3, style);
const roof = (x0, x1, y) => block(x0 - 0.3, y - 0.4, -3.2, x1 + 0.3, y, 3.2, 'wood');
// A bridge over the Grand Canal (high enough for a gondola and the camera behind it to pass
// under), with steps up from each walkway on both sides.
const BRIDGE = 4.9;
const bridge = (x) => [
  block(x - 1.6, BRIDGE - 0.5, -12, x + 1.6, BRIDGE, 12, 'stone'),
  ...[-1, 1].flatMap((s) => [-1, 1].flatMap((e) => [1, 2, 3].map((i) => {
    const a = x + e * (1.6 + (4 - i) * 1.0), b = a - e * 1.0;
    return block(Math.min(a, b), 0.4, s > 0 ? 8.4 : -12, Math.max(a, b), 0.4 + i * 1.12, s > 0 ? 12 : -8.4, 'stone');
  }))),
];
// A raised boardwalk across the flooding square.
const plank = (x0, z0, x1, z1) => block(x0, 0.4, z0, x1, 1.3, z1, 'wood');

export default {
  id: 'venice',
  tour: true,
  name: 'Venice at High Tide',
  icon: '🛶',
  intro: 'Ride a gondola, run the rooftops, and watch out: the tide is coming in!',
  theme: 'venice',
  song: 'venice',
  ambience: 'canal',
  music: 'city',
  seed: 303,
  spawn: [-8, 0.4, 0],
  center: [100, 0, 0],
  span: 320,
  waterY: -8,
  autoScatter: false,

  zones: [
    { b: [-14, -10, -8, 42, 30, 8], view: 'side', lane: 0, gate: false },
    { b: [42, -10, -13, 118, 30, 13], view: 'shoulder' },
    { b: [118, -10, -25, 176, 30, 25], view: 'top' },
    { b: [176, -10, -8, 214, 40, 8], view: 'side', lane: 0 },
  ],

  platforms: [
    // The canal walkway, a little canal to cross on the mooring posts.
    ground(-12, 8, -3, 3, 0.4, 'path'),
    block(8, -3, -3, 14, -1.5, 3, 'stone'),
    block(10.6, -1.5, -0.35, 11.4, 0.8, 0.35, 'wood'), // a mooring post to hop across on
    ground(14, 21, -3, 3, 0.4, 'path'),
    // Up the steps and over the rooftops.
    block(17, 0.4, -3, 19, 1.5, 3, 'stone'), block(19, 0.4, -3, 21, 2.6, 3, 'stone'),
    house(21, 27, 3.4), roof(21, 27, 3.8),
    block(24, 3.8, -0.4, 24.8, 5.2, 0.4, 'brick'), // a chimney
    ledge(28, 31, 4.6), // the washing line
    // (fall off the line into the alley and a crate and a balcony get you back up)
    ground(27, 32, -3, 3, 0.4, 'path'),
    block(27.4, 0.4, -1.2, 28.8, 1.6, 1.2, 'wood'),
    { ...ledge(30.2, 32, 3.2), style: 'wood' },
    house(32, 38, 4.8), roof(32, 38, 5.2),
    block(35.6, 5.2, -0.4, 36.4, 6.6, 0.4, 'brick'),
    house(38, 42, 2.2), roof(38, 42, 2.6),
    // The gondola landing and the Grand Canal, with walkways along both sides.
    ground(42, 47, -3, 3, 0.4, 'wood'),
    block(47, -5, -8.4, 118, -4, 8.4, 'stone'),
    ground(42, 118, -13, -8.4, 0.4, 'path'),
    ground(42, 118, 8.4, 13, 0.4, 'path'),
    ...bridge(64), ...bridge(88), ...bridge(108),
    // Piazza San Marco. At high tide the square floods and the boardwalks keep you dry.
    { ...ground(118, 176, -24, 24, 0.4, 'path'), noScatter: true },
    ramp(118, 120, -0.7, 0.7, 0.4, 1.3, 'wood'),
    plank(120, -0.7, 134, 0.7),
    plank(133, -14, 134.4, 0.7),
    plank(133, -14, 150, -12.6),
    plank(148.6, -12.6, 150, 12),
    plank(136, 10.6, 162, 12),
    plank(160.6, -8, 162, 12),
    plank(160.6, -8, 172, -6.6),
    ramp(172, 174, -8, -6.6, 1.3, 0.4, 'wood'),
    // The Doge's-palace steps on the far side of the square.
    block(152, 0.4, -24, 174, 1.8, -19, 'stone'),
    // The bell tower: climb the scaffolding up the front to the top.
    ground(176, 214, -3, 3, 0.4, 'path'),
    block(190, 0.4, -4.5, 198, 16, -2, 'brick'),
    ledge(182, 185, 2.6), ledge(186.5, 189.5, 4.8), ledge(191, 194, 7), ledge(195.5, 198.5, 9.2),
    mover(191, 10.8, -1.4, 194, 1.4, 'y', 3, 1.1, 'wood'),
    ledge(187, 190, 13.4),
    block(190, 15, -3, 200, 15.6, 3, 'stone'),
    block(200, 0.4, -3, 204, 15.6, 3, 'brick'),
  ],

  fields: [
    water(8, -3, 14, 3, -0.2, -1.5),
    water(47, -8.4, 118, 8.4, -0.1, -4),
    // Acqua alta: the sea comes up through the drains and floods the square, then drains away.
    { b: [118, -1, -24, 176, 0.55, 24], kind: 'water', tide: TIDE, surfaceOpacity: 0.4 },
  ],

  rides: [
    { path: [[45, 0.2, 0], [58, 0.2, -3], [72, 0.2, 3], [84, 0.2, -2], [98, 0.2, 2], [115, 0.2, 0]], size: [4.2, 1.6], model: 'gondola', speed: 3.4, start: 'step', returns: 3, tide: TIDE, bob: 0.06 },
  ],

  crayons: [
    [11, 0.8, 0],
    [36, 6.6, 0],
    [88, BRIDGE, 0],
    [149.3, 1.3, 0],
    [163, 1.8, -21],
    [188.5, 13.4, 0],
  ],

  sparkles: [
    { line: [[-8, 1, 0], [6, 1, 0], 6] },
    { line: [[9, 1.8, 0], [13, 1.8, 0], 3], arc: 1 },
    { line: [[22, 4.5, 0], [34, 6, 0], 7], arc: 1.5 },
    { line: [[50, 1.5, -1], [112, 1.5, 0], 18] },
    { line: [[64, BRIDGE + 0.6, -10], [64, BRIDGE + 0.6, 10], 5] },
    { line: [[108, BRIDGE + 0.6, -10], [108, BRIDGE + 0.6, 10], 5] },
    { line: [[121, 1.9, 0], [133, 1.9, 0], 5] },
    { line: [[134, 1.9, -12], [148, 1.9, -12], 6] },
    { line: [[149.3, 1.9, -10], [149.3, 1.9, 10], 7] },
    { line: [[138, 1.9, 11.3], [160, 1.9, 11.3], 7] },
    { line: [[183.5, 3.3, 0], [197, 9.9, 0], 7], arc: 1 },
  ],

  hearts: [[36, 6.6, 1], [108, BRIDGE, 0], [126, 0.4, 16]],
  checkpoints: [[-4, 0.4, -1.8], [44, 0.4, -1.8], [121, 1.3, 0], [178, 0.4, -1.8]],

  enemies: [
    ['blob', 2, 0.4, 0, { range: 2 }],
    ['crab', 16, 0.4, 0, { range: 1.5 }],
    ['bat', 35, 8.5, 0],
    ['crab', 70, 0.4, -10.5, { range: 4 }],
    ['crab', 96, 0.4, 10.5, { range: 4 }],
    ['bat', 78, 3.5, 0],
    ['bat', 100, 3.5, -3],
    ['blob', 138, 0.4, 6, { range: 3 }],
    ['blob', 156, 0.4, -4, { range: 3 }],
    ['crab', 168, 0.4, 14, { range: 3 }],
    ['bat', 144, 3, -6],
    ['bat', 192, 8.5, 0],
    ['bat', 186, 12, 0],
  ],

  critters: [
    { model: 'pigeon', x: -6, y: 0.4, z: 2.2, anim: 'hop', scale: 0.8 },
    { model: 'pigeon', x: 4, y: 0.4, z: 2.4, anim: 'hop', scale: 0.8, yaw: 2 },
    { model: 'gull', x: 30, y: 9, z: -4, anim: 'fly', radius: 8, speed: 0.5 },
    { model: 'gull', x: 80, y: 7, z: 0, anim: 'fly', radius: 14, speed: -0.4 },
    { model: 'pigeon', x: 60, y: 0.4, z: 11, anim: 'hop', scale: 0.8 },
    { model: 'pigeon', x: 90, y: 0.4, z: -11, anim: 'hop', scale: 0.8, yaw: 1 },
    ...[[124, 8], [126, 10], [128, 7], [140, -6], [142, -4], [139, -3], [154, 4], [156, 6], [166, -14], [168, -16]].map(([x, z], i) => ({ model: 'pigeon', x, y: 0.4, z, anim: 'hop', scale: 0.8, yaw: i * 1.3 })),
    { model: 'pigeon', x: 194, y: 18, z: 0, anim: 'circle', radius: 5, speed: 0.8, scale: 0.8 },
  ],

  signs: [
    { x: 120, y: 0.4, z: -8, w: 7, h: 3, lift: 1.4, yaw: -Math.PI / 2, text: 'ACQUA ALTA!', sub: 'the square floods at high tide', bg: ['#3fb4a8', '#1f7a70'] },
    { x: 43, y: 0.4, z: -4, w: 6, h: 2.6, lift: 1.2, text: 'GONDOLA', sub: 'hop aboard!', bg: ['#e8453c', '#a82a22'] },
  ],

  props: [
    // Houses along the canals and around the square.
    ['veniceHouse', -10, 0.4, -5.5, 1.4, 0], ['veniceHouse2', -3, 0.4, -5.5, 1.4, 0], ['veniceHouse3', 4, 0.4, -5.5, 1.4, 0],
    ['veniceHouse', 16, 0.4, -5.5, 1.3, 0], ['venicePole', 7.5, 0.4, 2.5, 1], ['venicePole', 14.5, 0.4, 2.5, 1],
    ...[50, 60, 70, 80, 90, 100, 110].flatMap((x, i) => [
      [['veniceHouse', 'veniceHouse2', 'veniceHouse3'][i % 3], x, 0.4, -16, 1.6, 0],
      [['veniceHouse3', 'veniceHouse', 'veniceHouse2'][i % 3], x + 4, 0.4, 16, 1.6, Math.PI],
    ]),
    ...[52, 68, 80, 96, 112].map((x) => ['venicePole', x, 0.4, -8, 1]),
    ...[56, 76, 92, 104].map((x) => ['venicePole', x, 0.4, 8, 1]),
    ['veniceHouse2', 124, 0.4, -27, 1.8, 0], ['veniceHouse', 136, 0.4, -27, 1.8, 0], ['veniceHouse3', 148, 0.4, -27, 1.8, 0],
    ['veniceHouse', 130, 0.4, 27, 1.8, Math.PI], ['veniceHouse2', 146, 0.4, 27, 1.8, Math.PI], ['veniceHouse3', 162, 0.4, 27, 1.8, Math.PI],
    ['veniceHouse', 208, 0.4, -5.5, 1.4, 0], ['venicePole', 180, 0.4, 2.5, 1],
  ],

  exit: [196, 15.6, 0, Math.PI],
};
