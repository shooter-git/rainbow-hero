// World 6 — Scribble King's Castle: a storybook castle, and the Scribble King on his throne.
// Side scroller across the meadow to the moat (swim it if you like) and the drawbridge, where
// the portcullis stays down until you shoot the target over the gatehouse → inside the walls a
// castle catapult flings you up onto the battlements, past the swinging bells → first person
// through the Great Hall, ducking the swinging chandeliers and hopping the banquet table → over
// the shoulder in the courtyard garden and up the wizard's tower, then a zipline down into the
// throne room → the Scribble King (diorama view) → the house past his gate.
import { ground, block, pen, stairs, wall, ledge } from './kit.js';

// Crenellations along the back of a battlement wall (behind the running lane).
const merlons = (x0, x1, top) => Array.from({ length: Math.floor((x1 - x0) / 2.5) },
  (_, i) => block(x0 + 0.5 + i * 2.5, top, -2.5, x0 + 1.5 + i * 2.5, top + 1, -1.9, 'stone'));
// A wooden shelf you can jump up through.
const plank = (x0, x1, y) => ({ b: [x0, y - 0.35, -1.4, x1, y, 1.4], style: 'wood', oneWay: true });
const W = 6.5; // the battlements
// A brass frame for a swinging bell or chandelier: two posts and a crossbar, out of its way.
const frame = (x, y, h = 5.4) => [block(x - 0.15, y, -2.6, x + 0.15, y + h, -2.3, 'rail'), block(x - 0.15, y + h - 0.3, -2.6, x + 0.15, y + h, 2.6, 'rail')];

export default {
  id: 'castle',
  name: 'Scribble King’s Castle',
  icon: '🏰',
  intro: 'Storm the castle: catapult, Great Hall, wizard tower… and the Scribble King!',
  theme: 'castle',
  music: 'boss',
  song: 'castle',
  ambience: 'castle',
  seed: 91,
  spawn: [-8, 0.2, 0],
  center: [125, 0, 0],
  span: 320,
  waterY: -5,

  zones: [
    { b: [-12, -20, -7, 92, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [92, -20, -8, 136, 40, 8], view: 'first' },
    { b: [136, -20, -16, 182, 40, 16], view: 'shoulder' },
    { b: [182, -20, -17, 228, 40, 17], view: 'iso' },
    { b: [228, -20, -7, 258, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The meadow, the moat and the drawbridge, the gatehouse.
    ground(-12, 10),
    block(10, -5, -3, 18, -3, 3, 'stone'), // the moat bed
    { ...block(10, -0.3, -1.6, 18, 0, 1.6, 'wood'), oneWay: true }, // the drawbridge (you can climb up through it out of the moat)
    block(19.4, 0, -3, 24, 7, -2.4, 'stone'), block(19.4, 0, 2.4, 24, 7, 3, 'stone'), block(19.4, 4.6, -2.4, 24, 7, 2.4, 'stone'),
    // The inner ward, the catapult, and the steps up (for when you'd rather walk).
    ground(18, 44),
    plank(26, 30, 4),
    ...stairs(38, -2, 2, 5, 1.2, 1.3, 'stone'),
    // The battlements, with swinging bells.
    block(44, -5, -2.5, 66, W, 2.5, 'stone'),
    ...merlons(44, 66, W),
    plank(52, 56, W + 2.8),
    ...frame(49.5, W), ...frame(60.5, W),
    block(66, -5, -3, 70, W + 2.1, 3, 'stone'), // a tower
    block(70, -5, -2.5, 74, 3.3, 2.5, 'stone'), block(74, -5, -2.5, 78, 1.6, 2.5, 'stone'),
    ground(78, 94, -3, 3, 0, 'path'),

    // The Great Hall: a long banquet table down the middle, chandeliers swinging over it.
    { ...ground(92, 136, -7, 7, 0, 'path'), noScatter: true },
    wall(92, -7, 93, -2, 6.2), wall(92, 2, 93, 7, 6.2), block(92, 3.4, -2, 93, 6.2, 2, 'stone'),
    wall(135, -7, 136, -2, 6.2), wall(135, 2, 136, 7, 6.2), block(135, 3.4, -2, 136, 6.2, 2, 'stone'),
    wall(93, -7, 135, -6.4, 6.2), wall(93, 6.4, 135, 7, 6.2),
    block(92, 6.2, -7.2, 136, 6.8, 7.2, 'wood'), // the hall's great beamed roof
    block(104, 0, -1.2, 124, 1.1, 1.2, 'wood'), // the banquet table
    block(98, 0, -5.8, 99, 1.6, -4.2, 'stone'), block(98, 0, 4.2, 99, 1.6, 5.8, 'stone'), // suits of armour
    block(129, 0, -5.8, 130, 1.6, -4.2, 'stone'), block(129, 0, 4.2, 130, 1.6, 5.8, 'stone'),

    // The courtyard garden, and the wizard's tower with ledges spiralling up it.
    ground(136, 182, -15, 15, 0, 'grass'),
    ...pen(136, -15, 182, 15, 1.2, 'stone', [['w', -3, 3], ['e', -3.5, 3.5]]),
    block(144, 0, -11, 146, 1.4, -3, 'hedge'),
    block(144, 0, 3, 146, 1.4, 11, 'hedge'),
    block(138, 0, -8, 144, 1.4, -7, 'hedge'),
    block(152, 0, -11, 162, 1.4, -9, 'hedge'),
    block(170, 0, 7, 176, 10, 13, 'stone'), // the wizard's tower
    ledge(166.5, 169.8, 1.8, 8, 11), ledge(170.5, 173.5, 3.6, 3.8, 6.8), ledge(176.2, 179.4, 5.4, 8, 11), ledge(172, 175, 7.3, 13.2, 16.2),
    ledge(166.6, 169.8, 9, 9, 12),

    // The throne room.
    ground(182, 228, -16, 16, 0, 'path'),
    ...pen(182, -16, 228, 16, 1.2, 'stone', [['w', -3.5, 3.5], ['e', -3.2, 3.2]]),
    block(195, 0, -10, 197.5, 1.5, -7.5, 'stone'),
    block(195, 0, 7.5, 197.5, 1.5, 10, 'stone'),
    block(214.5, 0, -10, 217, 1.5, -7.5, 'stone'),
    block(214.5, 0, 7.5, 217, 1.5, 10, 'stone'),

    // Home, just past the King's gate.
    ground(228, 258),
  ],

  fields: [
    // The moat: swim across if you fall in, and climb out on the far bank.
    { b: [10, -3, -3, 18, -0.4, 3], kind: 'water', color: '#4a78c8' },
  ],

  traps: [
    // Bells swinging on the battlements; chandeliers swinging across the Great Hall.
    { kind: 'bell', x: 49.5, y: W + 5.1, z: 0, len: 3.4, swing: 0.9, speed: 1.6, axis: 'z' },
    { kind: 'bell', x: 60.5, y: W + 5.1, z: 0, len: 3.4, swing: 0.9, speed: 1.7, axis: 'z', phase: 1.4 },
    { kind: 'bell', x: 108, y: 5.6, z: 0, len: 3, swing: 0.85, speed: 1.5, axis: 'x' },
    { kind: 'bell', x: 116, y: 5.6, z: 0, len: 3, swing: 0.85, speed: 1.5, axis: 'x', phase: 1.6 },
  ],

  launchers: [
    // The castle catapult: step on and it flings you up onto the battlements.
    { x: 33, y: 0, z: 0, w: 1.8, d: 1.6, power: 24, fwd: 12.5, model: 'spoon', trigger: 'step' },
  ],

  rides: [
    // The wizard's zipline, from the top of his tower down into the throne room.
    { path: [[176.5, 10.1, 10], [190, 1.2, 8]], size: [1.6, 1.4], model: 'zipline', track: 'cable', cableStyle: 'zip', speed: 5.5, start: 'step', returns: 2 },
  ],

  gates: [
    { id: 'portcullis', b: [19.6, 0, -2.4, 20.4, 4.6, 2.4] },
    { id: 'arena', b: [227.4, 0, -3.2, 228.3, 3.2, 3.2] },
  ],
  targets: [[18.8, 1.4, -0.5, 'portcullis']],
  boss: { type: 'king', x: 207, y: 0, z: 0, radius: 13, opens: 'arena' },

  crayons: [
    [28, 4, 0],
    [54, W + 2.8, 0],
    [114, 1.1, 0],
    [141, 0, -11.5],
    [173, 10, 10],
    [244, 0, 0],
  ],

  pickups: [
    ['weapon', 'star', 4, 0, 0],
    ['weapon', 'lightning', 141, 0, 4],
    ['weapon', 'disco', 158, 0, -4],
    ['weapon', 'gumball', 187, 0, 0],
  ],

  sparkles: [
    { line: [[-6, 0.6, 0], [8, 0.6, 0], 6] },
    { line: [[11, 1.2, 0], [17, 1.2, 0], 4] },
    { line: [[25, 0.6, 0], [31, 0.6, 0], 4] },
    { line: [[34, 3, 0], [43, 8, 0], 5], arc: 2 },
    { line: [[46, W + 0.6, 0], [65, W + 0.6, 0], 9] },
    { line: [[66.5, W + 2.7, 0], [69.5, W + 2.7, 0], 2] },
    { line: [[80, 0.6, 0], [90, 0.6, 0], 5] },
    { line: [[95, 0.6, 0], [102, 0.6, 0], 4] },
    { line: [[105, 1.7, 0], [123, 1.7, 0], 8] },
    { line: [[139, 0.6, 0], [150, 0.6, 0], 6] },
    { line: [[167, 2.4, 9.5], [177.5, 6, 9.5], 5], arc: 1 },
    { line: [[178, 9.5, 10], [189, 2.5, 8], 6] },
    { line: [[231, 0.6, 0], [243, 0.6, 0], 6] },
  ],

  hearts: [[68, W + 2.1, 0], [150, 0, -6], [186, 0, -13], [186, 0, 13]],
  checkpoints: [[-4, 0, -1.8], [26, 0, -1.8], [80, 0, -1.8], [95, 0, -5], [140, 0, -6], [186, 0, -6], [231, 0, -1.8]],

  enemies: [
    ['crab', 4, 0, 0, { range: 2 }],
    ['bat', 20, 9, 0],
    ['crab', 36, 0, 0, { range: 2 }],
    ['crab', 55, W, 0, { range: 3 }],
    ['ghost', 63, W + 2, 0],
    ['bat', 72, 7, 0],
    ['eraser', 86, 0, 0, { range: 3 }],
    ['ghost', 101, 1, 3],
    ['ghost', 127, 1, -3],
    ['crab', 150, 0, 6, { range: 4 }],
    ['eraser', 158, 0, 5, { range: 4 }],
    ['bat', 172, 8, 4],
    ['eraser', 240, 0, 0, { range: 3 }],
  ],

  signs: [
    { x: 14, y: 0, z: -3.4, w: 5.5, h: 2.2, lift: 1.4, text: 'PORTCULLIS', sub: 'hit the target to open it!', bg: ['#6d5ba8', '#40358f'], lights: false },
  ],

  props: [
    ['castleTower', 30, -5, -16, 2], ['castleTower', 60, -5, -19, 2.4], ['castleTower', 84, -5, -17, 1.9], ['castleTower', 22, 0, -8, 1.6],
    ['tree', -8, 0, -2.4, 1.2], ['bush', 4, 0, 2.4, 1], ['flower', 0, 0, 2.5, 1],
    ['banner', 21.6, 7, -2.7, 1.2, 0], ['torch', 19.2, 4.8, -2.4, 1], ['torch', 24.2, 4.8, -2.4, 1],
    ['banner', 52, W, -2.2, 1.2, 0], ['banner', 62, W, -2.2, 1.2, 0], ['torch', 66.6, W + 2.1, -2.4, 1], ['torch', 79, 0, -2.4, 1],
    ['torch', 93.8, 0, -5.8, 1], ['torch', 99.2, 0, 5.8, 1], ['banner', 104.5, 0, 6.2, 1.1, Math.PI / 2], ['torch', 107.2, 0, -5.8, 1],
    ['banner', 112.5, 0, -6.2, 1.1, -Math.PI / 2], ['torch', 115.2, 0, 5.8, 1], ['torch', 123.2, 0, -5.8, 1], ['torch', 134.2, 0, 5.8, 1],
    ['banner', 120.5, 0, 6.2, 1.1, Math.PI / 2],
    ['castleTower', 136, 0, -15, 1.4], ['castleTower', 136, 0, 15, 1.4], ['castleTower', 182, 0, -15, 1.4], ['castleTower', 228, 0, 16, 1.6],
    ['castleTower', 228, 0, -16, 1.6], ['castleTower', 182, 0, 16, 1.4],
    ['banner', 157, 0, 0, 1.3, 0], ['torch', 176.4, 10, 12.5, 1], ['crystals', 171, 10, 8, 0.8],
    ['torch', 184, 0, -4.6, 1], ['torch', 184, 0, 4.6, 1], ['banner', 226, 0, -5, 1.3, Math.PI], ['banner', 226, 0, 5, 1.3, Math.PI],
    ['torch', 196.2, 1.5, -8.7, 1], ['torch', 196.2, 1.5, 8.7, 1], ['torch', 215.7, 1.5, -8.7, 1], ['torch', 215.7, 1.5, 8.7, 1],
    ['banner', 236, 0, -2.3, 1.2, 0], ['torch', 252, 0, -2.3, 1], ['castleTower', 245, -5, -17, 2],
  ],

  exit: [250, 0, 0, Math.PI],
};
