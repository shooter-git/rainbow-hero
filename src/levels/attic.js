// World 10 — Haunted Marker Attic: a friendly-spooky attic full of old toys and dust.
// Side scroller past the trunks, where a jack-in-the-box pops you up onto the high shelf →
// first-person cardboard box maze → side scroller over the rafters (cobweb trampolines, a lift,
// a dusty floaty draft, a warm vent, friendly ghosts) → over the shoulder in the moonlight
// room: bump or zap the mirrors to bounce the moonbeam from the round window onto the lantern
// and open the door, with a toy train chugging round the room to ride → side scroller home.
import { ground, ledge, block, pen, mover, wall } from './kit.js';

// A cobweb stretched across a gap: bounce on it.
const web = (x0, x1, y, power = 13) => ({ ...block(x0, y - 0.25, -1.5, x1, y, 1.5, 'cloud'), bouncy: power });

const floor = (...a) => ({ ...ground(...a), noScatter: true });
// A rafter beam: a narrow wooden plank.
const beam = (x0, x1, top) => block(x0, top - 1, -1.5, x1, top, 1.5, 'wood');

export default {
  id: 'attic',
  name: 'Haunted Marker Attic',
  icon: '🕯️',
  intro: 'Bounce on the cobwebs and bounce the moonbeam onto the lantern!',
  theme: 'haunted',
  music: 'city',
  song: 'attic',
  ambience: 'attic',
  seed: 101,
  spawn: [-6, 0.2, 0],
  center: [120, 0, 0],
  span: 300,
  waterY: -6,

  zones: [
    { b: [-12, -20, -7, 30, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [30, -20, -8, 70, 40, 8], view: 'first' },
    { b: [70, -20, -7, 150, 40, 7], view: 'side', lane: 0 },
    { b: [150, -20, -15, 196, 40, 15], view: 'shoulder' },
    { b: [196, -20, -7, 244, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // Dusty floorboards and old boxes.
    ground(-8, 30),
    block(12, 0, -1.8, 14.5, 1.1, 1.8, 'cardboard'),
    block(20, 0, -1.8, 23, 1.1, 1.8, 'cardboard'),
    block(21, 1.1, -1.5, 23, 2.2, 1.5, 'cardboard'),
    ledge(24.5, 28.5, 3.4),
    ledge(1.5, 7.5, 6.2), // the high shelf the jack-in-the-box pops you up to

    // First-person maze made of big cardboard boxes.
    floor(30, 70, -7, 7, 0, 'path'),
    wall(30, -7, 31, -2), wall(30, 2, 31, 7),
    wall(69, -7, 70, -2), wall(69, 2, 70, 7),
    wall(31, -7, 69, -6.4), wall(31, 6.4, 69, 7),
    wall(37, -6.4, 38, 2.2),
    wall(45, -2.2, 46, 6.4),
    wall(53, -6.4, 54, 2.2),
    wall(61, -2.2, 62, 6.4),

    // The rafters: planks over the dark gaps between the floor joists.
    ground(70, 80),
    web(80.5, 83, 0.4), beam(83, 90, 0.8), web(90.5, 92.8, 0.8, 14),
    mover(93, 1.8, -1.5, 96.5, 1.5, 'y', 1.2, 1.1, 'wood'),
    web(97, 99.3, 1.4, 14),
    beam(99.5, 107, 2.4),
    ledge(108, 111.5, 9),
    beam(111, 121, 1.2),
    ground(121, 140),
    block(130, 0, -1.8, 132.5, 1.0, 1.8, 'cardboard'),
    ledge(124.5, 131, 6.4),
    ground(143.5, 151),

    // The moonlight room: the round window, the mirrors, and a shelf with a crayon.
    floor(150, 196, -14, 14, 0, 'grass'),
    ...pen(150, -14, 196, 14, 1.0, 'rail', [['w', -3.2, 3.2], ['e', -3.2, 3.2]]),
    block(158, 0, 5, 164, 1.2, 8.5, 'wood'),
    block(176, 0, -13, 184, 2.2, -10.5, 'wood'),
    block(150.2, 0, -14, 151, 4.5, -10.5, 'stone'), // the wall with the round window

    // Home stretch.
    ground(196, 214),
    block(203, 0, -1.8, 205.5, 1.2, 1.8, 'cardboard'),
    ground(217.5, 244),
    block(224, 0, -1.8, 227, 1.1, 1.8, 'cardboard'),
  ],

  fields: [
    // A dusty draft makes you float over the gap (jump up high for the crayon!).
    { b: [106, -6, -3, 112, 13, 3], kind: 'antigrav' },
    // A warm vent puffs you up to the high shelf.
    { b: [122.5, 0, -2, 124.8, 7.5, 2], kind: 'updraft' },
  ],

  gates: [{ id: 'moon', b: [195.4, 0, -3.2, 196.2, 3, 3.2] }],
  // The moonbeam: bump or zap the mirrors to bounce it from the window onto the lantern.
  mirrors: {
    color: '#bfe6ff', beamName: 'moonbeam',
    mirrors: [
      { x: 154, y: 0, z: 0, state: 1 },
      { x: 172, y: 0, z: 0, state: 1 },
      { x: 172, y: 0, z: 10, state: 1 },
      { x: 164, y: 0, z: -7, state: 0 },
    ],
    beams: [{ from: [154, 1.55, -12.5], dir: 1, target: [194.8, 1.55, 10], gate: 'moon' }],
  },

  launchers: [
    // The jack-in-the-box: step on and out he pops, up onto the high shelf.
    { x: 5, y: 0, z: 0, w: 1.6, d: 1.6, power: 21, fwd: 1, model: 'jackbox', trigger: 'step' },
  ],

  rides: [
    // A wind-up toy train chugging round the moonlight room.
    { path: [[156, 0.45, 11], [190, 0.45, 11], [190, 0.45, -5], [180, 0.45, -8], [156, 0.45, -8], [156, 0.45, 11]], size: [2.8, 1.4], model: 'toytrain', speed: 2.6, loop: true, track: 'rails' },
  ],

  // Arrow yaw: 0 points +x, +1.57 points -z, -1.57 points +z.
  arrows: [[33, 0, 0, -0.9], [37.5, 0, 4.3, 0], [41.5, 0, 4.3, 1.57], [41.5, 0, -4.3, 0], [45.5, 0, -4.3, 0],
    [49.5, 0, -4.3, -1.57], [49.5, 0, 4.3, 0], [53.5, 0, 4.3, 0], [57.5, 0, 4.3, 1.57], [57.5, 0, -4.3, 0],
    [61.5, 0, -4.3, 0], [65.5, 0, -4.3, -0.8]],

  crayons: [
    [4.5, 6.2, 0],
    [49.5, 0, 5.2],
    [109.8, 9, 0],
    [128, 6.4, 0],
    [161, 1.2, 7],
    [180, 2.2, -11.8],
  ],

  sparkles: [
    { line: [[3, 0.2, 0], [10, 0.2, 0], 5] },
    { line: [[15, 1.4, 0], [19.5, 1.4, 0], 3], arc: 1 },
    { line: [[33.5, 0, 1], [37.5, 0, 4.3], 3] },
    { line: [[41.5, 0, 2], [41.5, 0, -2], 3] },
    { line: [[49.5, 0, -2], [49.5, 0, 2], 3] },
    { line: [[57.5, 0, 2], [57.5, 0, -2], 3] },
    { line: [[80.5, 0.8, 0], [82.5, 1.2, 0], 3], arc: 1.5 },
    { line: [[90.5, 1.5, 0], [92.5, 2.4, 0], 3], arc: 1.2 },
    { line: [[97, 3, 0], [99, 3.2, 0], 3], arc: 1 },
    { line: [[107.5, 3, 0], [110.5, 2.5, 0], 3], arc: 3 },
    { line: [[123.6, 1.5, 0], [123.6, 6, 0], 4] },
    { line: [[140.5, 0.6, 0], [143, 0.6, 0], 3], arc: 2 },
    { line: [[5, 2.5, 0], [5, 5.5, 0], 3] },
    { line: [[81.7, 2.5, 0], [81.7, 4.5, 0], 2] }, { line: [[91.6, 3, 0], [98, 4.5, 0], 3], arc: 1 },
    { line: [[158, 1.5, 11], [188, 1.5, 11], 10] },
    { line: [[156, 0.6, 0], [170, 0.6, 0], 5] },
    { line: [[199, 0.3, 0], [202, 0.3, 0], 3] },
    { line: [[214.3, 0.6, 0], [217.3, 0.6, 0], 3], arc: 2 },
  ],

  hearts: [[65.5, 0, -5], [137, 0, 0], [167.5, 1.0, 0]],
  checkpoints: [[27, 0, -1.8], [73, 0, -1.8], [134, 0, -1.2], [153, 0, -6], [199, 0, -1.8]],

  enemies: [
    ['ghost', 17, 2.4, 0],
    ['bat', 41.5, 2.2, 0],
    ['eraser', 57.5, 0, -2, { range: 3 }],
    ['bat', 77, 3, 0],
    ['bomber', 136, 7, 0],
    ['turret', 131.3, 1.0, 0],
    ['ghost', 168, 2, 4],
    ['eraser', 182, 0, 3, { range: 4 }],
    ['ghost', 186, 2, -4],
    ['bomber', 226, 7, 0],
    ['eraser', 232, 0, 0, { range: 4 }],
  ],

  pickups: [['weapon', 'piano', 10, 0, 0], ['weapon', 'paint', 76, 0, 0], ['weapon', 'vortex', 160, 0, -3]],

  signs: [
    { x: 150.9, y: 0, z: -12.3, w: 2.2, h: 2.2, lift: 1.6, yaw: Math.PI / 2, text: '☾', bg: ['#1a1446', '#3f3060'], border: '#bfe6ff', lights: false },
    { x: 157, y: 0, z: -13.6, w: 7, h: 2.4, lift: 1.4, text: 'MOONBEAM', sub: 'bump the mirrors onto the lantern', bg: ['#3f3060', '#2a1f3f'], border: '#bfe6ff', lights: false },
  ],

  props: [
    // The attic behind the side scroller.
    ['atticLamp', 3, 0, -2.4, 1.1], ['trunk', 8, 0, -5, 1.3, 0.2], ['rockingChair', 16, 0, -5, 1.4, 0.5], ['cobweb', 1, 3.6, -4.5, 1.4],
    ['trunk', 26, 0, -5.4, 1.2, -0.3], ['cobweb', 28, 3.8, -4.5, 1.2],
    // Cobwebs and lamps in the box maze.
    ['cobweb', 32, 2.6, -6.2, 1], ['cobweb', 44.2, 2.6, 6.2, 1], ['atticLamp', 50.5, 0, -5.6, 0.9], ['cobweb', 60.2, 2.6, -6.2, 1],
    ['atticLamp', 66, 0, 5.5, 0.9],
    // Old furniture below and behind the rafters.
    ['trunk', 74, 0, -4.5, 1.3], ['rockingChair', 78, 0, -5, 1.3, 0.4], ['atticLamp', 127, 0, -2.4, 1.1],
    ['cobweb', 96, 5.5, -4, 1.6], ['cobweb', 119, 6, -4, 1.6], ['atticLamp', 137, 0, -2.4, 1.1], ['trunk', 147, 0, -4.5, 1.2],
    // The moonlight room.
    ['rockingChair', 153, 0, 10, 1.3, 2.4], ['trunk', 160, 0, -12, 1.2], ['atticLamp', 194, 0, -12, 1.1],
    ['cobweb', 151, 3, 13, 1.4], ['cobweb', 195, 3, -13, 1.4], ['rockingChair', 186, 0, 3, 1.2, 1.2],
    ['cobweb', 81.7, 0.2, -1.6, 1], ['cobweb', 91.6, 0.6, -1.6, 1], ['cobweb', 98.1, 1.2, -1.6, 1],
    // Home.
    ['atticLamp', 198, 0, -2.4, 1.1], ['rockingChair', 212, 0, -5, 1.3], ['trunk', 230, 0, -5, 1.2], ['cobweb', 240, 3.5, -4.5, 1.3],
  ],

  exit: [238, 0, 0, Math.PI],
};
