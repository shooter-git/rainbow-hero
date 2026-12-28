// World 3 — Moon Playground: a playground on the Moon, in floaty low gravity.
// Side scroller out of the moon base: bouncy craters, moon-rock towers and monkey bars over a
// crater pit (fall in and the purple moon-mist floats you back out) → the crater field in the
// diorama view, where a moon buggy drives round and round: hop on for a ride, hop off onto the
// crater rocks → up the rocket gantry to the launch pad → a sky ride out around the Earth → the
// big crater with the floating moon tower and the moon slide → spring moons home.
import { ground, ledge, block, pillar, pen, mover, ramp } from './kit.js';

const crater = (x0, x1, power = 12) => ({ ...ground(x0, x1, -3, 3, -0.9, 'stone'), bouncy: power });
const moonTramp = (x, z, power = 13) => ({ ...block(x - 1.6, 0, z - 1.6, x + 1.6, 0.3, z + 1.6, 'rail'), bouncy: power });

export default {
  id: 'moon',
  name: 'Moon Playground',
  icon: '🌙',
  intro: 'Low gravity! Ride the moon buggy and blast off round the Earth.',
  theme: 'moon',
  music: 'space',
  song: 'moon',
  ambience: 'space',
  seed: 58,
  gravity: 0.58,
  spawn: [-8, 0.2, 0],
  center: [150, 0, 0],
  span: 360,
  waterY: -5.3,
  backdrop: '#7a74a8', // grey moon dust as far as you can see
  autoScatter: false,
  noClouds: true, // (no clouds on the Moon)

  zones: [
    { b: [-14, -20, -7, 64, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [64, -20, -17, 118, 40, 17], view: 'iso' },
    { b: [118, -20, -7, 150, 40, 7], view: 'side', lane: 0 },
    { b: [150, -4, -10, 236, 30, 10], view: 'rail' },
    { b: [236, -20, -17, 282, 40, 17], view: 'iso' },
    { b: [282, -20, -7, 324, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The moon base, a bouncy crater, moon-rock towers.
    ground(-14, 10, -3, 3, 0, 'path'),
    crater(10, 16),
    ground(16, 36),
    pillar(22, 0, 1.4, 1.8), pillar(27, 0, 1.4, 3.4), pillar(32, 0, 1.4, 5),
    // Monkey bars over the crater pit.
    ...[37.5, 40.5, 43.5, 46.5].map((x) => ({ ...ledge(x - 0.6, x + 0.6, 4.2, -0.8, 0.8), style: 'rail' })),
    ground(36, 50, -3, 3, -3.2, 'stone'),
    ground(50, 64),
    block(55, 0, -1.4, 58, 1.2, 1.4, 'stone'),

    // The crater field: the moon buggy drives round it.
    { ...ground(64, 118, -16, 16, 0, 'grass'), noScatter: true },
    pillar(91, 0, 1.4, 4), pillar(80, 3, 1.1, 2.4), pillar(102, -3, 1.1, 2.8),
    moonTramp(74, -9), moonTramp(108, 9),
    ...pen(64, -16, 118, 16, 0.8, 'rail', [['w', -4, 4], ['e', -3, 3]]),

    // The rocket gantry: climb the ledges up to the launch pad.
    ground(118, 150),
    block(140, 0, -2.6, 143, 12, -1.4, 'rail'), // the gantry tower
    ledge(135, 138, 2.6), ledge(140, 143, 5.2), ledge(135.5, 138.5, 7.8), ledge(140.5, 143.5, 10.4),
    block(143, 11.6, -2, 150, 12.2, 2, 'wood'), // the launch deck

    // Moons drifting below the sky ride.
    block(174, -1, 6.5, 178, 0.6, 9.5, 'stone'),
    block(202, 0, -9.5, 205, 1.4, -6.5, 'stone'),

    // The big crater: the floating moon tower (in its moon-mist) and the moon slide.
    { ...ground(228, 282, -16, 16, 0, 'grass'), noScatter: true },
    ...pen(236, -16, 282, 16, 0.9, 'rail', [['w', -12, 12], ['e', -3, 3]]),
    block(252, 1.6, -1.5, 255, 2.4, 1.5, 'stone'),
    block(257.5, 3.6, 0.5, 260.5, 4.4, 3.5, 'stone'),
    block(256, 6.2, -3, 259, 7, 0, 'wood'),
    block(264, 0, 8, 268, 4.5, 12, 'wood'), block(261.5, 0, 9, 264, 2.2, 11, 'wood'),
    ramp(268, 278, 8.8, 11.2, 4.5, 0.3, 'rail'),

    // Home: spring moons and the lift.
    ground(282, 292),
    ground(292, 306, -3, 3, -1.2),
    pillar(296, 0, 2, 1),
    pillar(302, 0, 2, 2),
    ground(306, 324),
    mover(311, 3, -1.6, 314, 1.6, 'y', 2, 0.9, 'wood'),
    ledge(316, 321, 8),
  ],

  // Low gravity: gentle springs are plenty.
  springs: [[240, 0, -10, 9.0], [296, 1, 0, 8.3], [302, 2, 0, 8.3]],

  fields: [
    // Purple moon-mist in the pit under the monkey bars, and round the floating tower.
    { b: [36, -3.2, -3, 50, 3.4, 3], kind: 'antigrav' },
    { b: [250, 0, -4, 262, 8, 4], kind: 'antigrav' },
    { b: [268, 0, 8.8, 278, 5, 11.2], kind: 'slide', dir: 0, strength: 10 },
  ],

  rides: [
    // The moon buggy, driving round the crater field all by itself.
    { path: [[70, 0.95, 0], [80, 0.95, -11], [100, 0.95, -11], [112, 0.95, -1], [100, 0.95, 11], [80, 0.95, 11], [70, 0.95, 0]], size: [3.2, 2.2], model: 'rover', speed: 3.6, loop: true },
  ],

  launchers: [
    // The rocket launch pad on top of the gantry: blast off into the sky ride.
    { x: 147, y: 12.2, z: 0, w: 2.2, d: 2.2, power: 14, fwd: 9, color: '#ff5e5e', trigger: 'step', model: 'pad' },
  ],

  crayons: [
    [32, 5, 0],
    [42, -3.2, 0],
    [91, 4, 0],
    [194, 11, -4],
    [257.5, 7, -1.5],
    [318.5, 8, 0],
  ],

  pickups: [
    ['weapon', 'star', 4, 0, 0],
    ['weapon', 'rocket', 60, 0, 0],
    ['weapon', 'ducks', 248, 0, 4],
  ],

  sparkles: [
    { line: [[-8, 0.6, 0], [6, 0.6, 0], 6] },
    { line: [[11, 2.5, 0], [15, 2.5, 0], 3], arc: 1.5 },
    { line: [[18.5, 1.4, 0], [30.5, 5.8, 0], 6], arc: 1 },
    { line: [[37.5, 5, 0], [46.5, 5, 0], 4] },
    { line: [[52, 0.6, 0], [62, 0.6, 0], 5] },
    { line: [[72, 2.2, 0], [80, 2.2, -11], 4] }, { line: [[84, 2.2, -11], [98, 2.2, -11], 5] },
    { line: [[104, 2.2, -8], [110, 2.2, 0], 3] }, { line: [[98, 2.2, 11], [82, 2.2, 11], 5] },
    { line: [[74, 4, -9], [74, 8, -9], 3] }, { line: [[108, 4, 9], [108, 8, 9], 3] },
    { line: [[120, 0.6, 0], [133, 0.6, 0], 5] },
    { line: [[136.5, 3.3, 0], [142, 11, 0], 5], arc: 1 },
    { line: [[158, 12, 0], [174, 9, 5], 8] },
    { line: [[177, 9, 5], [191, 11, -4], 8] },
    { line: [[198, 11, -4], [214, 6, 4], 8] },
    { line: [[217, 5, 4], [232, 3, 0], 7] },
    { line: [[242, 0.6, 0], [250, 2.4, 0], 4] },
    { line: [[253, 3, 0], [258, 4.4, 2], 3], arc: 1 },
    { line: [[269, 4.2, 10], [277, 0.9, 10], 5] },
    { line: [[292.5, 1.5, 0], [301.5, 3, 0], 7], arc: 3 },
    { line: [[312.5, 5.5, 0], [312.5, 8, 0], 3] },
  ],

  hearts: [[43, 5, 0], [266, 4.5, 10], [310, 0, 0]],
  checkpoints: [[-4, 0, -1.8], [66, 0, 0], [120, 0, -1.8], [238, 0, -5], [284, 0, -1.8]],

  enemies: [
    ['hopper', 20, 0, 0, { range: 2 }],
    ['bat', 27, 6.5, 0],
    ['jelly', 44, 1.5, 0],
    ['eraser', 58, 1.2, 0, { range: 1 }],
    ['hopper', 84, 0, -4, { range: 3 }],
    ['crystal', 96, 0, 5, { range: 3 }],
    ['eraser', 112, 0, -8, { range: 3 }],
    ['bat', 138, 9, 0],
    ['plane', 180, 8, 3],
    ['jelly', 198, 6, 5],
    ['bat', 210, 9, -2],
    ['eraser', 246, 0, 9, { range: 4 }],
    ['turret', 272, 0, -9],
    ['hopper', 276, 0, -5],
    ['plane', 299, 6, 0],
    ['hopper', 318, 0, 0],
  ],

  props: [
    // The moon base's domes.
    ['igloo', -10, 0, -5, 2.2, 0.4], ['igloo', -2, 0, -6, 1.6, 2.4], ['telescope', 6, 0, -2.4, 1.1, 0.6],
    // The Earth and the planets in the black sky.
    ['planet', 40, 22, -40, 8], ['planet', 12, 14, -26, 3], ['planet', 150, 26, -40, 6],
    ['planet', 166, 13, -8, 2], ['planet', 186, 5, 8.5, 2.2], ['planet', 208, 15, 7, 2.6], ['planet', 222, 9, -8, 1.8],
    ['planet', 260, 22, -34, 7], ['planet', 310, 17, -28, 4],
    ['moonRock', 176, 0.6, 8, 1.2], ['moonRock', 203.5, 1.4, -8, 1],
    ['moonRock', 26, 0, -2.4, 1.2], ['crystals', 52, 0, -2.2, 1], ['moonRock', 60, 0, 2.4, 1],
    ['crystals', 68, 0, -14, 1.4], ['moonRock', 116, 0, 14, 1.6], ['crystals', 92, 0, 14, 1.2], ['moonRock', 86, 0, -14, 1.5],
    ['crystals', 124, 0, -2.2, 1], ['moonRock', 130, 0, 2.4, 1.2],
    ['telescope', 274, 0, -13, 1.4, 2.4], ['crystals', 240, 0, -13, 1.4], ['crystals', 278, 0, 13, 1.2],
    ['moonRock', 246, 0, 12, 1.5], ['moonRock', 262, 0, -13, 1.6], ['moonRock', 300, 0, -2.2, 1.3], ['crystals', 320, 0, -2, 1.2],
  ],

  exit: [322, 0, 0, Math.PI],
};
