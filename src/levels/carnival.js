// World 20 — Camera Carnival: a carnival tour of every camera view, one after another.
// 1. Side scroller: through the carnival gate, bouncing on the big drums → 2. chase run down the
// race track → 3. top-down pinball garden full of pop bumpers → 4. first-person hall of mirrors →
// 5. over the shoulder in the photo-booth plaza: say cheese on the three photo spots, then a launch
// star → 6. tiny carnival planets to run all the way round → 7. sky ride through the hoops over the
// fireworks → 8. diorama: home, with a fireworks finale.
// Every new camera has a big sign saying which one it is.
import { ground, ledge, block, rails, pen, wall } from './kit.js';

const floor = (...a) => ({ ...ground(...a), noScatter: true });
const mirror = (x0, z0, x1, z1) => wall(x0, z0, x1, z1, 3.2, 'cloud');
// A sign announcing each camera as you come to it.
const camSign = (x, z, text, n, yaw = 0, y = 0) => ({ x, y, z, w: 6, h: 2, lift: 1.4, yaw, text, sub: `camera ${n} of 8`, bg: ['#ff5e5e', '#ffd23f'], lights: true });
const drum = (x, z, color = '#e8453c') => ({ x, y: 0, z, w: 2.4, d: 2.4, power: 14, fwd: 5, model: 'drum', color });
// Tiny carnival planets (see planets.js).
const PLANETS = [
  { x: 264, y: 12, z: 0, r: 5, color: '#ff8fc8', bands: [[0.5, '#ffffff', 0.16], [-0.35, '#ffffff', 0.16]],
    dress: [['balloon', [0.3, 1, 0.5], 1], ['flag_pole', [-0.4, 0.6, -1], 1], ['balloon', [0.2, -1, 0.6], 1]],
    stars: [{ at: [0.6, 0.8, 0], to: 1, land: [-0.7, 0.7, 0.2] }] },
  { x: 286, y: 15, z: -5, r: 6, color: '#4aa8ff', bands: [[0.6, '#ffd23f', 0.3], [0.1, '#ff5e5e', 0.3], [-0.4, '#62d66b', 0.3]],
    dress: [['parade_drum', [0.2, 1, 0.3], 1.2], ['balloon', [-0.8, 0.4, 0.6], 1.1], ['flag_pole', [0.5, -0.5, 0.8], 1]],
    stars: [{ at: [0.7, 0.7, 0.2], to: [306, 0.1, 0] }] },
];

export default {
  id: 'carnival',
  name: 'Camera Carnival',
  icon: '📸',
  intro: 'Every camera, one after another: run, fly, peek and say cheese!',
  theme: 'meadow',
  music: 'meadow',
  song: 'carnival',
  ambience: 'parade',
  seed: 7,
  spawn: [-4, 0.2, 0],
  center: [190, 0, 0],
  span: 420,
  waterY: -4,
  planets: PLANETS,
  launchStars: [{ x: 246, y: 0, z: 0, to: 0, land: [-0.8, 0.6, 0] }],

  zones: [
    { b: [-12, -20, -7, 62, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [62, -20, -9, 150, 40, 9], view: 'chase' },
    { b: [150, -20, -16, 186, 40, 16], view: 'top' },
    { b: [186, -20, -8, 214, 40, 8], view: 'first' },
    { b: [214, -20, -14, 250, 40, 14], view: 'shoulder' },
    { b: [250, -30, -40, 302, 60, 40], view: 'planet' },
    { b: [302, -3, -9, 346, 30, 9], view: 'rail' },
    { b: [346, -20, -14, 390, 40, 14], view: 'iso', gateAt: [348, 0] },
  ],

  platforms: [
    // 1. Side scroller: the carnival gate and the drums.
    ground(-8, 16),
    ground(19, 34),
    ground(37, 62),
    ledge(8, 12, 2.6),
    ledge(23.5, 28.5, 3.3),
    block(29, 0, -1.6, 31, 1.2, 1.6),
    ledge(47, 52, 6.4),
    block(-2, 3.6, -2.8, 2, 4.4, 2.8, 'rail'), block(-2.2, 0, -2.8, -1.4, 3.6, -2, 'rail'), block(-2.2, 0, 2, -1.4, 3.6, 2.8, 'rail'), // the gate

    // 2. Chase run: a wide road with things to steer around and hop over.
    ground(62, 90, -4.5, 4.5),
    ground(93, 120, -4.5, 4.5),
    ground(120, 135, -4.5, -0.8),
    ground(120, 135, 0.8, 4.5),
    ground(135, 150, -4.5, 4.5),
    block(74, 0, -4.5, 75, 1.1, 0.2, 'hedge'),
    block(82, 0, -0.2, 83, 1.1, 4.5, 'hedge'),
    block(104, 0, -4.5, 105, 0.7, 4.5, 'wood'),
    block(141, 0, -4.5, 142, 1.1, -1.2, 'hedge'),
    block(141, 0, 1.2, 142, 1.1, 4.5, 'hedge'),
    ...rails(66, 90, -4.5, 4.5),
    ...rails(93, 120, -4.5, 4.5),
    ...rails(120, 135, -4.5, -0.8),
    ...rails(120, 135, 0.8, 4.5),
    ...rails(135, 149, -4.5, 4.5),

    // 3. Top-down pinball garden.
    ground(150, 186, -14, 14),
    block(158, 0, -14, 159, 1.6, -3, 'hedge'),
    block(158, 0, 3, 159, 1.6, 14, 'hedge'),
    block(174, 0, -14, 175, 1.6, -4, 'hedge'),
    block(174, 0, 4, 175, 1.6, 14, 'hedge'),
    block(178, 0, -14, 186, 0.8, -8, 'stone'),

    // 4. First-person hall of mirrors.
    floor(186, 214, -7, 7, 0, 'path'),
    mirror(186, -7, 187, -2), mirror(186, 2, 187, 7),
    mirror(213, -7, 214, -2), mirror(213, 2, 214, 7),
    mirror(187, -7, 213, -6.4), mirror(187, 6.4, 213, 7),
    mirror(192, -6.4, 193, 2),
    mirror(199, -2, 200, 6.4),
    mirror(206, -6.4, 207, 2),

    // 5. The photo-booth plaza.
    floor(214, 250, -13, 13, 0, 'path'),
    ...pen(214, -13, 250, 13, 0.9, 'rail', [['w', -3, 3], ['e', -13, 13]]),
    block(236, 0, 7, 241, 1.6, 12, 'wood'),

    // 6/7. Where you land from the planets, and the sky ride.
    ground(302, 312),

    // 8. Home, on the diorama island.
    ground(346, 390, -11, 11),
    block(362, 0, -8.5, 367, 1.5, -4, 'wood'),
    block(368, 0, 4, 372, 1.0, 8, 'stone'),
  ],

  launchers: [drum(42, 0), drum(56, 0, '#2f7fe0')],

  bumpers: [
    { x: 154, y: 0, z: -8, r: 1 }, { x: 154, y: 0, z: 8, r: 1, color: '#4aa8ff' }, { x: 166, y: 0, z: 0, r: 1.2, color: '#ffd23f' },
    { x: 166, y: 0, z: -9, r: 1, color: '#62d66b' }, { x: 166, y: 0, z: 9, r: 1 }, { x: 180, y: 0, z: 3, r: 1, color: '#b76ef0' },
  ],

  photos: [{ x: 222, y: 0, z: -6, yaw: -Math.PI / 2 }, { x: 230, y: 0, z: 6, yaw: Math.PI / 2 }, { x: 238, y: 0, z: -9, yaw: -Math.PI / 2 }],

  hoops: [
    { x: 314, y: 5, z: 0 }, { x: 322, y: 8, z: 3, color: '#ff8fc8' }, { x: 330, y: 9, z: -2, color: '#7fe3f5' },
    { x: 338, y: 6, z: 1, color: '#62d66b' },
  ],

  fireworks: [
    { x: 30, y: 12, z: -10, every: 2.2, spread: 20 }, { x: 320, y: 16, z: -12, every: 1.2, spread: 24 },
    { x: 368, y: 14, z: -8, every: 0.8, spread: 24 }, { x: 368, y: 16, z: 8, every: 1, spread: 20 },
  ],

  crayons: [
    [26, 3.3, 0],
    [49.5, 6.4, 0],
    [112, 0, 3.2],
    [182, 0.8, -11],
    [203, 0, -5.2],
    [364.5, 1.5, -6.2],
  ],

  sparkles: [
    { line: [[-4, 0.4, 0], [6, 0.4, 0], 5] },
    { line: [[15.5, 0.6, 0], [19.5, 0.6, 0], 4], arc: 2 },
    { line: [[34.5, 0.6, 0], [36.5, 0.6, 0], 3], arc: 1.8 },
    { line: [[42, 3, 0], [47, 6.8, 0], 4], arc: 1 },
    { line: [[66, 0, -2.5], [72, 0, 2.5], 6] },
    { line: [[76, 0, 2.5], [81, 0, -2.5], 6] },
    { line: [[89, 0.5, 0], [93.5, 0.5, 0], 4], arc: 2.2 },
    { line: [[122, 0, 2.6], [134, 0, 2.6], 8] },
    { line: [[122, 0, -2.6], [134, 0, -2.6], 8] },
    { line: [[160, 0, -10], [160, 0, 10], 8] },
    { line: [[170, 0, -12], [170, 0, 12], 8] },
    { line: [[189, 0, 4], [196, 0, 4], 5] },
    { line: [[196, 0, -4], [203, 0, -4], 5] },
    { line: [[203, 0, 4], [211, 0, 4], 5] },
    { line: [[217, 0.4, 0], [244, 0.4, 0], 9] },
    { line: [[308, 1.5, 0], [344, 4, 0], 12], arc: 4 },
    { line: [[350, 0, -6], [350, 0, 6], 6] },
  ],

  hearts: [[171, 0, 11], [226, 0, 0], [308, 0, 2], [357, 0, 9]],

  arrows: [[189, 0, 0, -0.9], [190.5, 0, 4.5, 0], [196, 0, 4.5, 0.9], [197, 0, -4.5, 0], [203, 0, -4.5, -0.9], [204, 0, 4.5, 0], [209.5, 0, 4.5, 0.9], [211, 0, 0, 0]],

  checkpoints: [[-6, 0, -1.8], [38, 0, -1.8], [64, 0, -3.2], [152, 0, -2.5], [216, 0, -6], [304, 0, -2], [348, 0, -3]],

  pickups: [['weapon', 'confetti', 4, 0, 0], ['weapon', 'firework', 218, 0, 6], ['weapon', 'rainbow', 352, 0, 6]],

  enemies: [
    ['blob', 22, 0, 0],
    ['bee', 30, 4.5, 0],
    ['blob', 58, 0, 0],
    ['bee', 98, 1.4, -2],
    ['blob', 116, 0, -2],
    ['blob', 146, 0, 0],
    ['blob', 162, 0, -8],
    ['bigblob', 180, 0, -3, { range: 3 }],
    ['bee', 196, 1.3, 4],
    ['bee', 210, 1.3, 4],
    ['blob', 232, 0, -8],
    ['bee', 322, 5, 3],
    ['blob', 370, 1.0, 6],
    ['blob', 358, 0, -3],
  ],

  signs: [
    camSign(4, -2.8, 'SIDE SCROLLER', 1),
    camSign(64, -6, 'CHASE RUN', 2),
    camSign(152, -12, 'TOP DOWN', 3),
    camSign(188, -6.2, 'FIRST PERSON', 4),
    camSign(216, -12, 'OVER THE SHOULDER', 5),
    camSign(246, -6, 'TINY PLANETS', 6, -Math.PI / 2),
    camSign(304, -4, 'SKY RIDE', 7),
    camSign(350, -9.5, 'DIORAMA', 8),
    { x: 374, y: 0, z: -9.5, w: 8, h: 2.6, lift: 1.8, yaw: 0, text: 'YOU DID IT!', sub: 'every camera in the carnival', bg: ['#ff8fc8', '#4aa8ff'], lights: true },
  ],

  props: [
    ['balloon', 8, 0, -2.4, 1.3], ['flagPole', 18, 0, -2.4, 1.1], ['balloon', 30, 0, -2.4, 1.5], ['paradeDrum', 38, 0, -2.4, 1.1],
    ['balloon', 60, 0, -2.4, 1.4],
    ['balloon', 70, 0, -6.5, 1.4], ['flagPole', 86, 0, 6.3, 1.2], ['balloon', 108, 0, 6.5, 1.5], ['flagPole', 128, 0, -6.3, 1.2], ['balloon', 146, 0, 6.5, 1.3],
    ['tree', 180, 0, 11, 1.2], ['tree', 153, 0, 12, 1.1], ['tree', 153, 0, -12, 1.3],
    ['balloon', 220, 0, 11, 1.6], ['flagPole', 244, 0, -11, 1.3], ['paradeDrum', 246, 0, 11, 1.2], ['balloon', 232, 0, -11.5, 1.5],
    ['balloon', 306, 0, -3, 1.3],
    ['pine', 384, 0, -9, 1.3], ['pine', 384, 0, 9, 1.1], ['fence', 363, 0, 9.5, 1, 0], ['fence', 366, 0, 9.5, 1, 0],
    ['crayonBox', 348, 0, 9, 1.2], ['balloon', 356, 0, -9, 1.6], ['balloon', 382, 0, 3, 1.5],
    ['lamp', 60, 0, -2.6, 1], ['lamp', 148, 0, 4, 1], ['lamp', 213, 0, -2.6, 1],
  ],

  exit: [379, 0, 0, Math.PI],
};
