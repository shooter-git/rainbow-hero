// World 18 — Crystal Cavern: glowing crystals, giant mushrooms and a crystal xylophone.
// Side scroller through the caves: bounce across the pits on giant glowing mushrooms, a floaty
// cave, and watch the roof — stalactites shake and drop as you pass underneath → diorama: the
// crystal xylophone room: the music crystal plays a tune on the giant crystal keys; hop it back
// (land on the keys in the same order) and the door opens → over the shoulder: a mine-cart ride
// through the crystal canyon, over the broken bit of track → diorama: the glowing geode at the
// heart of the cavern → side scroller home.
import { ground, ledge, block, pen } from './kit.js';

const floor = (...a) => ({ ...ground(...a), noScatter: true });
// A cave doorway: a rock lintel you can't jump over, with a ticking light gate underneath.
const doorway = (x) => block(x - 0.8, 3.4, -3, x + 0.8, 10, 3, 'grass');
const gateAt = (x, offset = 0) => ({ kind: 'lightgate', b: [x - 0.25, 0, -2.4, x + 0.25, 3.4, 2.4], period: 3, on: 0.4, offset });
// The cave roof over a stretch (where the stalactites hang).
const roof = (x0, x1, y = 7.2) => ({ b: [x0, y, -3, x1, y + 2.5, 3], style: 'grass', noScatter: true, noCamera: true });
// The bumpy cave wall behind the side-scroller path: [x0, x1, top, z0].
const caveWall = [[-10, 6, 9, -7], [6, 18, 10.5, -7.4], [18, 32, 11, -7], [32, 41, 8, -8], [41, 53, 9.5, -7.2],
  [53, 62, 11, -7], [62, 74, 10, -7.6], [74, 86, 11, -7], [86, 97, 9, -7.2]]
  .map(([x0, x1, top, z0]) => ({ b: [x0, -6, z0, x1, top, z0 + 2.8], style: 'grass', noScatter: true }));
const MUSH = ['#b76ef0', '#7fe3f5', '#ff8fc8', '#62d66b'];
const mushroom = (x, base, h, i, power = 15, fwd = 4) => ({ x, y: base, z: 0, w: 2.8, d: 2.8, h, power, fwd, model: 'mushroom', color: MUSH[i % MUSH.length] });
// The crystal xylophone's keys: C D E G A, rising like a staircase toward the door.
const KEYS = [[104, -6, 0.6, 0], [108.5, -3, 0.9, 2], [113, 0, 1.2, 4], [117.5, 3, 1.5, 7], [122, 6, 1.8, 9]]
  .map(([x, z, top, note], i) => ({ x, z, top, note, w: 2.8, d: 2.8, color: ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff'][i] }));

export default {
  id: 'crystal',
  name: 'Crystal Cavern',
  icon: '💎',
  intro: 'Bounce on glowing mushrooms, play the crystal tune and ride the mine cart!',
  theme: 'crystal',
  music: 'space',
  song: 'crystal',
  ambience: 'cave',
  gravity: 0.86,
  seed: 18,
  spawn: [-4, 0.2, 0],
  center: [140, 0, 0],
  span: 330,
  waterY: -8,

  zones: [
    { b: [-12, -20, -7, 96, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [96, -20, -16, 140, 40, 16], view: 'iso' },
    { b: [140, -20, -12, 220, 40, 12], view: 'shoulder' },
    { b: [220, -20, -16, 254, 40, 16], view: 'iso' },
    { b: [254, -20, -7, 292, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The caves.
    ...caveWall,
    ground(-8, 18),
    roof(3, 16),
    ground(18, 32, -3, 3, -4, 'stone'), // the mushroom pit
    ground(32, 40),
    ground(40, 52, -3, 3, -2.5, 'stone'), // the floaty cave
    ledge(42, 45, 3), ledge(46.5, 50.5, 5.6),
    ground(52, 96),
    roof(55, 71),
    ledge(79, 83, 7.2),
    doorway(89),

    // The crystal xylophone room.
    floor(96, 140, -14, 14, 0, 'grass'),
    ...pen(96, -14, 140, 14, 0.9, 'rail', [['w', -4, 4], ['e', -3, 3]]),
    block(110.5, 0, -10.5, 113.5, 1.2, -7.5, 'stone'), // the music crystal's stand
    block(132, 0, -12.5, 136, 2, -9.5, 'stone'),

    // The crystal canyon the mine cart runs through.
    floor(140, 220, -12, 12, 0, 'grass'),
    block(141, 0, -3.5, 147, 0.8, -1.3, 'stone'), // boarding
    block(213, 0, 1.3, 219, 0.8, 3.5, 'stone'),   // getting off
    block(150, 0, -12, 210, 4.5, -6, 'grass'), block(150, 0, 6, 210, 4.5, 12, 'grass'), // the canyon walls

    // The geode at the heart of the cavern.
    floor(220, 254, -14, 14, 0, 'grass'),
    ...pen(220, -14, 254, 14, 0.9, 'rail', [['w', -4, 4], ['e', -3, 3]]),
    block(233, 0, -3, 241, 1.2, 3, 'stone'), block(234.5, 1.2, -1.5, 239.5, 2.4, 1.5, 'stone'),

    // Home.
    ground(254, 292),
    doorway(276),
  ],

  launchers: [
    // Giant glowing mushrooms to bounce on.
    mushroom(21.5, -4, 3.6, 0), mushroom(27, -4, 4.4, 1),
    mushroom(76, 0, 1.5, 2, 18, 3),
    mushroom(262, 0, 1.4, 3, 15, 4),
  ],

  // (The mushroom pit is too deep to jump out of, so there's a spring beside each mushroom.)
  springs: [[19.05, -4, 0, 17], [24.25, -4, 0, 17], [30.2, -4, 0, 17]],

  drips: [
    { x: 7, y: 7.2, z: 0 }, { x: 12.5, y: 7.2, z: 0, len: 2.5 },
    { x: 59, y: 7.2, z: 0 }, { x: 63.5, y: 7.2, z: 0, len: 2.5 }, { x: 68, y: 7.2, z: 0 },
  ],

  chimes: { keys: KEYS, tune: [0, 0, 3, 3, 4, 4, 3], gate: 'tune', show: [112, 3.6, -9] },
  gates: [{ id: 'tune', b: [139.4, 0, -3, 140.2, 3.4, 3] }],

  rides: [
    // The mine cart.
    { path: [[143, 1.2, 0], [150, 1.2, 0], [160, 4.5, -2], [168, 5, 1], [172, 5.6, 2], [176, 6.6, 2], [180, 5.6, 2], [186, 3, -1],
      [194, 1.4, -3], [202, 2.5, 0], [210, 1.4, 2], [216, 1.2, 0]],
      size: [2.4, 1.6], model: 'minecart', speed: 4, start: 'step', oneWay: true, returns: 4, track: 'rails', supports: '#8a93a6', stick: true,
      noTrack: [5, 6], coaster: { lift: 25, chain: 4, g: 14, min: 4, max: 11 } },
  ],

  fields: [
    // The floaty cave.
    { b: [40, -2.5, -2.5, 52, 12, 2.5], kind: 'antigrav' },
  ],

  traps: [gateAt(89, 1), gateAt(276, 2)],

  crayons: [
    [48.5, 5.6, 0],
    [81, 7.2, 0],
    [134, 2, -11],
    [176, 7.9, 2],
    [237, 2.4, 0],
    [284, 0, 0],
  ],

  sparkles: [
    { line: [[-4, 0.4, 0], [16, 0.4, 0], 9] },
    { line: [[19, 1.5, 0], [30, 2, 0], 6], arc: 2.5 },
    { line: [[33, 0.4, 0], [39, 0.4, 0], 3] },
    { line: [[41, 1, 0], [44, 3.6, 0], 3] },
    { line: [[53, 0.4, 0], [72, 0.4, 0], 9] },
    { line: [[76, 3, 0], [76, 6.5, 0], 3] },
    { line: [[90, 0.4, 0], [95, 0.4, 0], 3] },
    { line: [[99, 0.6, 0], [103, 0.6, -5], 3] },
    { line: [[125, 0.6, 3], [137, 0.6, 0], 5] },
    { line: [[152, 2.5, 0], [166, 6, 0], 6] },
    { line: [[184, 4, 0], [212, 2.5, 1], 10] },
    { line: [[223, 0.6, 0], [232, 0.6, 0], 4] },
    { line: [[256, 0.4, 0], [272, 0.4, 0], 7] },
  ],

  hearts: [[36, 0, 0], [100, 0, 10], [148, 0, 4], [226, 0, -10], [258, 0, 0]],
  checkpoints: [[-6, 0, -1.8], [34, 0, -1.8], [54, 0, -1.8], [92, 0, -1.8], [99, 0, -6], [142, 0, -6], [222, 0, -6], [256, 0, -1.8]],

  pickups: [
    ['weapon', 'pop', 3, 0, 0],
    ['weapon', 'glitter', 100, 0, -6],
    ['weapon', 'meteor', 228, 0, 8],
  ],

  enemies: [
    ['eraser', 14, 0, 0, { range: 2 }],
    ['moth', 30, 3, 0],
    ['jelly', 46, 7, 0],
    ['moth', 66, 3, 0],
    ['shard', 84, 4, 0],
    ['moth', 126, 2.4, -8],
    ['jelly', 130, 2.6, 9],
    ['moth', 172, 9, -3],
    ['shard', 196, 5, 3],
    ['eraser', 244, 0, -8, { range: 4 }],
    ['moth', 230, 3, 8],
    ['moth', 270, 3, 0],
    ['eraser', 282, 0, 0, { range: 2 }],
  ],

  signs: [
    { x: 101, y: 0, z: -12.8, w: 6.5, h: 2.2, lift: 1.3, yaw: 0, text: 'HOP THE TUNE!', sub: 'listen to the music crystal', bg: ['#7fe3f5', '#b76ef0'], lights: true },
  ],

  props: [
    // Caves.
    ['crystals', 2, 0, -3.3, 1.4], ['caveMushroom', 9, 0, -2.4, 1.2], ['stalagmite', 14, 0, -2.6, 1.3],
    ['crystals', 17, 0, -3.8, 3], ['crystals', 24, -4, -2.5, 1.5], ['caveMushroom', 30, -4, 2.2, 1.2],
    ['crystals', 36, 0, -3.3, 1.6], ['crystals', 44, -2.5, -2.3, 1.3], ['stalagmite', 50, -2.5, 2.2, 1],
    ['crystals', 56, 0, -3.3, 2], ['caveMushroom', 62, 0, -2.4, 1.2], ['crystals', 70, 0, -3.8, 3.2], ['stalagmite', 73, 0, -2.6, 1.2],
    ['crystals', 86, 0, -3.3, 1.5], ['caveMushroom', 93, 0, -2.4, 1.3],
    // The xylophone room.
    ['crystals', 100, 0, 11.5, 2.2], ['crystals', 137, 0, 11.5, 2.4], ['stalagmite', 128, 0, -12, 1.6], ['caveMushroom', 106, 0, 10.5, 1.5],
    ['crystals', 120, 0, -12.5, 1.6], ['caveMushroom', 130, 0, 10, 1.4],
    // The crystal canyon (on top of its walls).
    ['crystals', 156, 4.5, -8, 3], ['crystals', 170, 4.5, 8.5, 3.5], ['stalagmite', 182, 4.5, -9, 3], ['crystals', 196, 4.5, 9, 3.2], ['crystals', 206, 4.5, -8.5, 2.6],
    ['caveMushroom', 145, 0, 6, 1.6], ['crystals', 216, 0, -6, 2],
    // The geode: a ring of giant crystals round the middle.
    // (only round the back and sides, so they don't block the camera)
    ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return ['crystals', +(237 + Math.cos(a) * 11).toFixed(1), 0, +(Math.sin(a) * 11).toFixed(1), 3 + (i % 3), a]; }).filter((p) => p[3] < -3),
    ['crystals', 224, 0, 11, 1.6], ['crystals', 250, 0, 11, 1.5],
    ['crystals', 239, 2.4, 0.6, 2.2, 0.4], ['crystals', 234.2, 1.2, 2.2, 1.4, 2], ['crystals', 240.5, 1.2, -2.2, 1.5, 4],
    // Home.
    ['crystals', 258, 0, -2.4, 1.3], ['caveMushroom', 268, 0, -2.4, 1.2], ['crystals', 272, 0, -2.6, 1.6], ['stalagmite', 280, 0, -2.6, 1.3],
  ],

  exit: [286, 0, 0, Math.PI],
};
