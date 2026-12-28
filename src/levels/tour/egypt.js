// Egyptian Desert — dunes, a sandstorm, a sunbeam puzzle and a pyramid.
// Side scroller surfing down the dunes on your belly (dodge the quicksand in the dips and the
// tumbleweeds) → top-down across the open desert as a sandstorm blows in gusts, pushing you
// toward the quicksand (shelter behind the rocks, rest at the oasis) → the sunbeam courtyard:
// bump or zap the mirrors to bounce the sunbeam onto the eye above the tomb door → first person
// inside the pyramid, where a boulder rolls down the corridor (duck into the side rooms!) → side
// scroller up the outside of the pyramid, tumbleweeds bouncing down the steps, to the house.
import { ground, block, ramp, ledge } from '../kit.js';

const D = 2;   // desert floor height
const wallX = (x, z0, z1, h = 5, style = 'stone') => block(x - 0.5, D, z0, x + 0.5, D + h, z1, style);
const wallZ = (z, x0, x1, h = 5, style = 'stone') => block(x0, D, z - 0.5, x1, D + h, z + 0.5, style);
const rock = (x, z, w = 1.6, h = 2.2) => ({ ...block(x - w, D, z - w * 0.7, x + w, D + h, z + w * 0.7, 'stone'), noScatter: true });

export default {
  id: 'egypt',
  tour: true,
  name: 'Egyptian Desert',
  icon: '🐫',
  intro: 'Surf the dunes, brave the sandstorm and bounce the sunbeam into the pyramid.',
  theme: 'desert',
  song: 'egypt',
  ambience: 'desert',
  music: 'canyon',
  seed: 404,
  spawn: [-8, 8, 0],
  center: [100, 0, 0],
  span: 330,
  waterY: -0.3, // (the backdrop is open desert, just below the sand)

  zones: [
    { b: [-14, -10, -8, 46, 30, 8], view: 'side', lane: 0, gate: false },
    { b: [46, -10, -26, 104, 30, 26], view: 'top' },
    { b: [104, -10, -18, 142, 30, 18], view: 'top' },
    { b: [142, -10, -7, 178, 30, 7], view: 'first' },
    { b: [178, -10, -8, 216, 40, 8], view: 'side', lane: 0 },
  ],

  platforms: [
    // The dunes: slide down, sink in the quicksand dip if you stop, climb, slide again.
    ground(-12, 0, -3, 3, 8, 'grass'),
    ramp(0, 16, -3, 3, 8, 1, 'grass'),
    ground(16, 21, -3, 3, 1, 'grass'),
    ramp(21, 30, -3, 3, 1, 5, 'grass'),
    ground(30, 33, -3, 3, 5, 'grass'),
    ramp(33, 43, -3, 3, 5, D, 'grass'),
    ground(43, 48, -3, 3, D, 'grass'),
    // The open desert.
    ground(46, 104, -24, 24, D, 'grass'),
    { b: [46, D, -24.6, 104, D + 12, -24], invisible: true }, { b: [46, D, 24, 104, D + 12, 24.6], invisible: true },
    rock(58, -8), rock(64, 6, 1.4), rock(72, -14, 2), rock(78, 2), rock(88, -6, 1.8), rock(96, 10, 1.4), rock(98, -12),
    // A ruined wall with a crayon on top.
    block(80, D, 14, 86, D + 2.6, 16, 'stone'),
    // The sunbeam courtyard: walls all round, the tomb door in the far wall.
    ground(104, 142, -16, 16, D, 'path'),
    wallZ(-16, 104, 140), wallZ(16, 104, 140),
    wallX(104, -16, -3), wallX(104, 3, 16),
    wallX(140, -16, -3), wallX(140, 3, 16, 7),
    block(139.5, D + 5, -3, 140.5, D + 7, 3, 'stone'), // the lintel over the tomb door
    // Inside the pyramid: a long corridor, with side rooms to duck into when the boulder comes.
    ground(142, 178, -6, 6, D, 'stone'),
    block(142, D + 4.2, -6, 178, D + 5, 6, 'stone'), // ceiling
    ...[[142, 148], [151, 156], [159, 164], [167, 172]].flatMap(([a, b]) => [block(a, D, -6, b, D + 4.2, -1.6, 'stone'), block(a, D, 1.6, b, D + 4.2, 6, 'stone')]),
    block(148, D, -6, 151, D + 4.2, -4.5, 'stone'), block(156, D, 4.5, 159, D + 4.2, 6, 'stone'),
    block(164, D, -6, 167, D + 4.2, -4.5, 'stone'), block(148, D, 4.5, 151, D + 4.2, 6, 'stone'),
    block(156, D, -6, 159, D + 4.2, -4.5, 'stone'), block(164, D, 4.5, 167, D + 4.2, 6, 'stone'),
    // The treasure room at the end.
    block(172, D, -6, 178, D + 4.2, -4, 'stone'), block(172, D, 4, 178, D + 4.2, 6, 'stone'),
    // Out and up the steps of the pyramid.
    ground(178, 184, -3, 3, D, 'path'),
    ...Array.from({ length: 10 }, (_, i) => block(184 + i * 2, D, -3, 186 + i * 2, D + 1.1 * (i + 1), 3, 'stone')),
    ground(204, 214, -3, 3, D + 11, 'stone'),
    ledge(190, 193, D + 7.5),
  ],

  fields: [
    // Belly slides down the dune faces.
    { b: [0, 0.5, -3, 16, 9, 3], kind: 'slide', dir: 0, strength: 13 },
    { b: [33, 1.5, -3, 43, 6, 3], kind: 'slide', dir: 0, strength: 13 },
    // Quicksand in the dip between the dunes, and out in the desert.
    { b: [16.5, 0.9, -3, 20.5, 2.4, 3], kind: 'quicksand' },
    { b: [60, D - 0.1, -24, 70, D + 1.2, -17], kind: 'quicksand' },
    { b: [74, D - 0.1, -24, 86, D + 1.2, -19], kind: 'quicksand' },
    { b: [90, D - 0.1, -24, 100, D + 1.2, -18], kind: 'quicksand' },
    // The sandstorm: gusts push you toward the quicksand. Wait behind a rock for the calm.
    { b: [52, D, -24, 102, D + 7, 24], kind: 'wind', dir: Math.PI / 2, strength: 7, gust: 5, color: '#e8c27a' },
    // The oasis: cool, shallow water.
    { b: [66, D - 2, 12, 76, D + 0.35, 22], kind: 'water', color: '#3fb4c9' },
  ],

  mirrors: {
    mirrors: [
      { x: 110, y: D, z: 0, state: 1 },
      { x: 122, y: D, z: 0, state: 1 },
      { x: 122, y: D, z: 10, state: 1 },
      { x: 116, y: D, z: -9, state: 0 },
    ],
    beams: [{ from: [110, D + 1.55, -15.3], dir: 1, target: [139.2, D + 1.55, 10], gate: 'tomb' }],
  },
  gates: [{ b: [139.6, D, -3, 140.4, D + 5, 3], id: 'tomb' }],

  rollers: [
    // Tumbleweeds rolling down the second dune, and a boulder down the tomb corridor.
    { from: [46, D + 0.5, 0], to: [22, 1, 0], every: 3.6, speed: 4.5 },
    { from: [177, D + 0.5, 0], to: [143, D, 0], every: 7, speed: 6, model: 'rock', offset: 2 },
    // Tumbleweeds bouncing down the pyramid steps.
    { from: [203.5, D + 11.5, 0], to: [180, D, 0], every: 4, speed: 4, offset: 1 },
  ],

  crayons: [
    [16.2, 1, 0],
    [83, D + 2.6, 15],
    [71, D, 17],
    [116, D, 12],
    [175, D, 2.6],
    [191.5, D + 7.5, 0],
  ],

  sparkles: [
    { line: [[1, 8.5, 0], [15, 1.8, 0], 8] },
    { line: [[22, 2, 0], [30, 5.8, 0], 5] },
    { line: [[34, 5.5, 0], [42, 2.8, 0], 5] },
    { line: [[50, D + 0.6, 0], [60, D + 0.6, 0], 5] },
    { line: [[64, D + 0.6, 10], [94, D + 0.6, 10], 10] },
    { line: [[108, D + 0.6, -3], [108, D + 0.6, 12], 6] },
    { line: [[126, D + 0.6, 4], [136, D + 0.6, 4], 5] },
    { line: [[143, D + 0.6, 0], [170, D + 0.6, 0], 10] },
    { line: [[185, D + 2, 0], [203, D + 12, 0], 9] },
  ],

  hearts: [[70, D, 20], [149.5, D, -3.6], [206, D + 11, 0]],
  checkpoints: [[-6, 8, -1.8], [50, D, 0], [106, D, 0], [144, D, -3.5], [180, D, -1.8]],

  enemies: [
    ['crab', 26, 3.2, 0, { range: 2 }],
    ['moth', 38, 7, 0],
    ['crab', 62, D, 2, { range: 4 }],
    ['hopper', 84, D, -2, { range: 3 }],
    ['crab', 94, D, 14, { range: 3 }],
    ['moth', 76, D + 3, -8],
    ['crab', 128, D, -10, { range: 4 }],
    ['ghost', 154, D + 1.5, 0],
    ['ghost', 168, D + 1.5, 0],
    ['bat', 196, D + 10, 0],
  ],

  critters: [
    { model: 'camel', x: 20, y: 1, z: -6, anim: 'graze', scale: 1.1, yaw: 0.3 },
    { model: 'camel', x: 70, y: D, z: 24, anim: 'graze', scale: 1.1, yaw: 2.5 },
    { model: 'camel', x: 75, y: D, z: 25, anim: 'graze', scale: 0.8, yaw: 2.2 },
    { model: 'gull', x: 100, y: 16, z: 0, anim: 'circle', radius: 20, speed: 0.3, scale: 1.2 },
  ],

  signs: [
    { x: 105, y: D, z: -8, w: 7, h: 3, lift: 2.5, yaw: -Math.PI / 2, text: 'SUNBEAM', sub: 'bump or zap the mirrors', bg: ['#3b6fd0', '#1f3f8a'] },
  ],
  decals: [
    ...[0, 1, 2].map((i) => ({ x: 110 + i * 6, y: D, z: -12, shape: 'arrow', size: 1.5, color: '#ffc72c', blink: 3, phase: -i })),
  ],

  props: [
    ['pyramid', 4, 0, -70, 9, 0], ['pyramid', 40, 0, -80, 7, 0.2], ['sphinx', 12, -0.3, -14, 2.2, 0.2],
    ['palm', 65, D, 12, 1.2], ['palm', 77, D, 14, 1.3], ['palm', 68, D, 23, 1.1], ['palm', 74, D, 22, 1.2],
    ['obelisk', 105, D, -17.5, 1.4], ['obelisk', 105, D, 17.5, 1.4], ['obelisk', 139, D, -17.5, 1.4], ['obelisk', 139, D, 17.5, 1.4],
    ['urn', 126, D, -14, 1.2], ['urn', 134, D, 14, 1.2],
    ['torch', 147, D + 2.4, -1.4, 1], ['torch', 163, D + 2.4, 1.4, 1],
    ['treasure', 176, D, -3, 1.2, Math.PI], ['urn', 174, D, 3.4, 1], ['urn', 177, D, 3.2, 0.9],
    ['pyramid', 200, 0, -75, 10, 0], ['sphinx', 182, D, -8, 2, 0.4], ['obelisk', 212, D + 11, -2.5, 1],
  ],

  exit: [210, D + 11, 0, Math.PI],
};
