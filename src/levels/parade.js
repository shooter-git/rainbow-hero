// World 16 — Parade of Pages: the storybook grew a parade, and the Wing Wyrm guards the next chapter.
// Chase run down the parade street: bounce over the marching band's big bass drums, confetti
// bursting overhead → side scroller: the drumline comes rolling down the street, so ride the
// parade floats above it, and bounce off the giant balloons tied to them up to the high perches →
// over the shoulder: a giant pop-up storybook lies open in the plaza, and its scenery springs up
// out of the pages as you come near — climb it to the bandstand → diorama boss arena with the Wing
// Wyrm → home.
import { ground, ledge, block, rails, pen } from './kit.js';

const FLOATS = ['#ff6b5e', '#2f7fe0', '#b76ef0'];
const BALLOONS = ['#ffd23f', '#ff8fc8', '#62d66b'];
// A parade float rolling to and fro along the street, and (optionally) its giant balloon.
const float = (x0, x1, speed, i) => ({ path: [[x0, 1.6, 0], [x1, 1.6, 0]], size: [6, 3], model: 'float', color: FLOATS[i], speed, loop: 'pingpong', pause: 1 });
const balloon = (x0, x1, speed, i) => ({ path: [[x0 - 1.8, 3.9, 0], [x1 - 1.8, 3.9, 0]], size: [2.4, 2.6], model: 'balloon', color: BALLOONS[i], speed, loop: 'pingpong', pause: 1, bouncy: 14, face: false });
const drum = (x, z, color = '#e8453c') => ({ x, y: 0, z, w: 2.4, d: 2.4, power: 14, fwd: 6, model: 'drum', color });
const POP = ['#ffd23f', '#ff8fc8', '#62d66b', '#4aa8ff', '#ff6b5e', '#b76ef0'];
const popup = (x0, z0, x1, z1, top, i, shape = 'castle', near = 6.5) => ({ b: [x0, 0.5, z0, x1, top, z1], color: POP[i % POP.length], shape, near });

export default {
  id: 'parade',
  name: 'Parade of Pages',
  icon: '🎉',
  intro: 'Bounce on the drums, ride the floats and beat the Wing Wyrm!',
  theme: 'parade',
  music: 'city',
  song: 'parade',
  ambience: 'parade',
  seed: 16,
  spawn: [0, 0.2, 0],
  center: [140, 0, 0],
  span: 330,
  waterY: -6,

  zones: [
    { b: [-12, -20, -8, 92, 40, 8], view: 'chase', gate: false },
    { b: [92, -20, -7, 164, 40, 7], view: 'side', lane: 0 },
    { b: [164, -20, -16, 204, 40, 16], view: 'shoulder' },
    { b: [204, -20, -18, 248, 40, 18], view: 'iso', gateAt: [206, 0], priority: 1 },
    { b: [248, -20, -7, 284, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // Parade street.
    ground(-8, 40, -4.5, 4.5, 0, 'path'),
    ground(43, 92, -4.5, 4.5, 0, 'path'),
    ...rails(-8, 40, -4.5, 4.5),
    ...rails(43, 92, -4.5, 4.5),
    block(80, 0, -4.2, 81.5, 1.0, -1.2, 'stone'),
    block(80, 0, 1.2, 81.5, 1.0, 4.2, 'stone'),

    // The street where the floats roll (the drumline comes rolling down it too).
    ground(92, 164, -3, 3, 0, 'path'),
    ledge(122, 127, 6.4),
    ledge(143, 148, 6.6),

    // The plaza, and the giant storybook lying open in it.
    ground(164, 204, -15, 15, 0, 'path'),
    ...pen(164, -15, 204, 15, 0.9, 'rail', [['w', -4, 4], ['e', -3, 3]]),
    block(169.5, 0, -10.5, 198.5, 0.3, 10.5, 'wood'), // the cover
    block(170, 0.3, -10, 183.8, 0.5, 10, 'cloud'), block(184.2, 0.3, -10, 198, 0.5, 10, 'cloud'), // the pages
    block(189, 0.5, 3, 197, 6.2, 10, 'stone'), // the bandstand

    // The Wing Wyrm's arena, with a red carpet down the middle and updrafts to float up and stomp it.
    ground(204, 248, -17, -2.5, 0, 'path'),
    ground(204, 248, -2.5, 2.5, 0, 'grass'),
    ground(204, 248, 2.5, 17, 0, 'path'),
    ...pen(204, -17, 248, 17, 1.1, 'rail', [['w', -3, 3], ['e', -3.2, 3.2]]),
    block(224, 0, 12.5, 228, 1.2, 15.5, 'stone'),

    // Home.
    ground(248, 284),
    ledge(258, 263, 2.4),
  ],

  // The marching band's big bass drums: bounce on them!
  launchers: [drum(24, -2), drum(24, 2, '#2f7fe0'), drum(46, 0, '#ffd23f'), drum(64, -2, '#62d66b'), drum(64, 2)],

  rides: [
    float(103, 115, 1.8, 0),
    float(121, 135, 2.2, 1), balloon(121, 135, 2.2, 1),
    float(141, 153, 1.6, 2), balloon(141, 153, 1.6, 2),
  ],

  // The drumline, rolling down the street.
  rollers: [{ from: [162, 0, 0], to: [96, 0, 0], every: 3.2, speed: 4.5, model: 'parade_drum' }],

  // The pop-up book: scenery that springs up as you come near.
  popups: [
    // Steps up to the bandstand.
    popup(172, 4, 175, 7, 1.7, 0), popup(176, 5.5, 179, 8.5, 2.9, 1), popup(180, 4, 183, 7, 4.1, 2), popup(184.8, 5.5, 187.8, 8.5, 5.3, 3),
    // A castle tower and its step on the other page.
    popup(178, -7.5, 180.5, -5, 1.9, 4), popup(172.5, -8.5, 176.5, -4.5, 3.4, 5),
    // Trees and houses along the way (just for looks, and things to hop on).
    popup(191, -8, 193, -6, 2.6, 2, 'tree'), popup(194, -4.5, 197, -1.5, 1.6, 4, 'house'), popup(186, -3, 188, -1, 2.2, 2, 'tree'), popup(172, -1, 174, 1, 2.4, 2, 'tree'),
  ],

  fields: [
    { b: [50, 0, -2, 57, 1, 2], kind: 'boost' },
    { b: [70, 0, -2, 76, 1, 2], kind: 'boost' },
    { b: [212, 0, -13, 215, 7.5, -10], kind: 'updraft', strength: 50, cap: 8 },
    { b: [237, 0, 10, 240, 7.5, 13], kind: 'updraft', strength: 50, cap: 8 },
    { b: [237, 0, -13, 240, 7.5, -10], kind: 'updraft', strength: 50, cap: 8 },
  ],

  // Confetti bursting over the street.
  fireworks: [{ x: 30, y: 7, z: 0, every: 1.3, spread: 14 }, { x: 70, y: 7, z: 0, every: 1.5, spread: 14 }, { x: 196, y: 10, z: 6, every: 2, spread: 8 }],

  gates: [{ id: 'arena', b: [247.4, 0, -3.2, 248.3, 3.2, 3.2] }],
  boss: { type: 'wyrm', x: 226, y: 0, z: 0, radius: 14, hp: 16, opens: 'arena' },

  crayons: [
    [54, 0, -3.2],
    [124.5, 6.4, 0],
    [145.5, 6.6, 0],
    [193, 6.2, 6.5],
    [226, 1.2, 14],
    [260.5, 2.4, 0],
  ],

  sparkles: [
    { line: [[3, 0, 0], [12, 0, 0], 6] },
    { line: [[22, 2.5, 0], [28, 4, 0], 4], arc: 2 },
    { line: [[39, 0.5, 0], [44, 0.5, 0], 4], arc: 2.2 },
    { line: [[50, 0, 0], [57, 0, 0], 5] },
    { line: [[62, 2.5, 0], [68, 4, 0], 4], arc: 2 },
    { line: [[82, 0, 0], [90, 0, 0], 5] },
    { line: [[96, 0.4, 0], [100, 0.4, 0], 3] },
    { line: [[104, 2.2, 0], [114, 2.2, 0], 5] },
    { line: [[121, 5, 0], [121, 7.5, 0], 3] },
    { line: [[141, 5, 0], [141, 7.5, 0], 3] },
    { line: [[155, 0.4, 0], [162, 0.4, 0], 4] },
    { line: [[168, 0.6, 0], [171, 0.6, 5], 3] },
    { line: [[173.5, 2.3, 5.5], [186.3, 5.9, 7], 5] },
    { line: [[252, 0.3, 0], [257, 0.3, 0], 4] },
  ],

  hearts: [[98, 0, 0], [179, 0.5, 0], [210, 0, 13], [242, 0, -13.5], [252, 0, 0]],
  checkpoints: [[94, 0, -1.8], [136, 0, -1.8], [167, 0, -8], [208, 0, -6], [250, 0, -1.8]],

  pickups: [
    ['weapon', 'pizza', 28, 0, 3],
    ['weapon', 'feather', 97, 0, 0],
    ['weapon', 'glitter', 168, 0, -4],
    ['weapon', 'lollipop', 210, 0, -13],
  ],

  enemies: [
    ['lace', 18, 0, 1.5],
    ['taffy', 37, 0, -1.5],
    ['bee', 47, 1.5, 1],
    ['bat', 67, 2.2, 0],
    ['crab', 86, 0, 2],
    ['ghost', 118, 4.5, 0],
    ['plane', 138, 6, 0],
    ['turret', 162, 0, -1.8],
    ['crab', 176, 0.5, -2],
    ['lace', 192, 0.5, 0],
    ['bee', 196, 8, 5],
    ['ember', 254, 0, 0],
  ],

  signs: [
    { x: 168, y: 0, z: -12.5, w: 7, h: 2.4, lift: 1.4, yaw: 0, text: 'THE POP-UP BOOK', sub: 'walk on the pages!', bg: ['#2f7fe0', '#ffd23f'], lights: true },
  ],

  props: [
    // Along the parade street.
    ['balloon', 6, 0, -6.2, 1.4], ['flagPole', 10, 0, 6.2, 1.2], ['paradeDrum', 16, 0, -6.5, 1.4],
    ['balloon', 22, 0, 6.3, 1.6], ['flagPole', 30, 0, -6.2, 1.2], ['balloon', 36, 0, 6.3, 1.3],
    ['paradeDrum', 46, 0, 6.5, 1.5], ['balloon', 52, 0, -6.2, 1.5], ['flagPole', 58, 0, 6.2, 1.2],
    ['balloon', 66, 0, -6.3, 1.7], ['paradeDrum', 72, 0, -6.5, 1.3], ['flagPole', 78, 0, -6.2, 1.2],
    ['balloon', 84, 0, 6.3, 1.5], ['flagPole', 90, 0, 6.2, 1.2],
    // The float street.
    ['flagPole', 96, 0, -2.4, 1.1], ['balloon', 118, 0, -2.6, 1.2], ['flagPole', 138, 0, -2.4, 1.1], ['balloon', 158, 0, -2.6, 1.3],
    // Plaza.
    ['flagPole', 166, 0, 13, 1.4], ['flagPole', 202, 0, -13, 1.4], ['balloon', 200, 0, 12.5, 1.8],
    ['paradeDrum', 193, 6.2, 8.5, 1.2], ['balloon', 196, 6.2, 4.5, 1.5], ['paradeDrum', 167, 0, 12, 1.3],
    // Arena.
    ['flagPole', 206, 0, -15.5, 1.5], ['flagPole', 206, 0, 15.5, 1.5], ['flagPole', 246, 0, -15.5, 1.5], ['flagPole', 246, 0, 15.5, 1.5],
    ['balloon', 216, 0, 16, 2], ['balloon', 236, 0, -16, 2], ['paradeDrum', 226, 1.2, 15, 1.2],
    // Home.
    ['balloon', 266, 0, -2.4, 1.5], ['flagPole', 274, 0, -2.4, 1.2], ['paradeDrum', 280, 0, -2.4, 1.3],
  ],

  exit: [275, 0, 0, Math.PI],
};
