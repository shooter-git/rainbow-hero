// World 1 — Backyard Breakout: the gentle first adventure, all round a real back garden.
// Side scroller off the back porch, past the flower pots, a sprinkler pops you up onto the garden
// fence to walk along it → over the shoulder in the playground: a trampoline onto the shed roof,
// up the slide tower and down the slide, a paddling pool and a sandbox → side scroller up the big
// tree, branch by branch, to the treehouse, and a zipline right across the garden → a chase run
// down the garden path, beach balls bouncing at you, to the house.
import { ground, block, ledge, ramp, pen } from './kit.js';

const tramp = (x, z, power = 17) => ({ ...block(x - 1.3, 0, z - 1.3, x + 1.3, 0.6, z + 1.3, 'rail'), bouncy: power });
const pot = (x, h) => block(x - 0.8, 0, -0.8, x + 0.8, h, 0.8, 'wood');

export default {
  id: 'backyard',
  name: 'Backyard Breakout',
  icon: '🏡',
  intro: 'The drawing woke up! Find six crayons and run home.',
  theme: 'meadow',
  music: 'meadow',
  song: 'backyard',
  ambience: 'garden',
  seed: 3,
  spawn: [-6, 0.9, 0],
  center: [115, 0, 0],
  span: 300,
  waterY: -0.3,
  backdrop: '#7fcf5f', // the lawn goes on beyond the garden
  autoScatter: false,

  zones: [
    { b: [-14, -10, -8, 58, 30, 8], view: 'side', lane: 0, gate: false },
    { b: [58, -10, -18, 118, 30, 18], view: 'shoulder' },
    { b: [118, -10, -8, 170, 40, 8], view: 'side', lane: 0 },
    { b: [170, -10, -7, 240, 30, 7], view: 'chase' },
  ],

  platforms: [
    // The whole garden: one big lawn.
    ground(-14, 240, -22, 22, 0, 'grass'),
    // The back porch, and the flower pots.
    block(-14, 0, -4, 2, 0.9, 3, 'wood'),
    pot(8, 1), pot(12, 1.5),
    // The garden fence: walk along the top of it (the sprinkler pops you up).
    block(20, 2.9, -0.35, 40, 3.2, 0.35, 'wood'),
    ...[20.2, 25, 30, 35, 39.8].map((x) => block(x - 0.15, 0, -0.9, x + 0.15, 2.9, -0.4, 'wood')),
    // A garden bench.
    block(46, 0, -1, 50, 0.9, 1, 'wood'),

    // The playground: the shed (trampoline up onto its roof), the slide tower and the slide,
    // the paddling pool and the sandbox.
    block(62, 0, -16, 70, 3.6, -9, 'wood'),
    tramp(66, -6.2),
    block(77, 0, 6.5, 78.5, 1.4, 8.5, 'wood'), block(78.5, 0, 6.5, 80, 2.8, 8.5, 'wood'),
    block(80, 0, 6, 83, 4.4, 9, 'wood'),
    ramp(83, 95, 6.3, 8.7, 4.4, 0.3, 'rail'),
    ...pen(86, -12, 96, -4, 0.8, 'candy'),
    ...pen(100, 4, 110, 12, 0.5, 'wood', [['w', 6, 9]]),

    // The big tree: branches up the trunk to the treehouse.
    block(128, 0, -3, 131, 11.6, -1.3, 'cardboard'), // the trunk
    ledge(123.5, 126.5, 2.6), ledge(132, 135, 5), ledge(124, 127, 7.4), ledge(131.5, 134.5, 9.8),
    ledge(124.5, 127.4, 11),
    block(127.6, 11.6, -3, 138.5, 12.2, 3, 'wood'), // the treehouse floor
    block(127.6, 12.2, -3, 138.5, 14.6, -2.6, 'wood'), // its back wall
    block(127, 15, -3.4, 139, 15.5, 3.4, 'rail'), // and roof

    // The garden path home, with flower beds along it.
    ground(170, 240, -4, 4, 0.05, 'path'),
    ...[176, 196, 216].map((x) => block(x, 0, -4, x + 6, 0.5, -3.2, 'hedge')),
    ...[186, 206].map((x) => block(x, 0, 3.2, x + 6, 0.5, 4, 'hedge')),
  ],

  fields: [
    // The playground slide.
    { b: [83, 0, 6.3, 95, 5, 8.7], kind: 'slide', dir: 0, strength: 12 },
    // The paddling pool: splash about.
    { b: [86.4, -0.4, -11.6, 95.6, 0.7, -4.4], kind: 'water', color: '#6fd0ff', surfaceOpacity: 0.6 },
    // The sandbox: slow going.
    { b: [100.4, 0, 4.4, 109.6, 0.6, 11.6], kind: 'sticky', color: '#f4d58d' },
  ],

  launchers: [
    // The sprinkler: it pops you up onto the fence.
    { x: 17.5, y: 0, z: 0, w: 1.8, d: 1.8, power: 17.5, fwd: 5.5, trigger: 'step', model: 'geyser' },
    // Sprinklers on the lawn by the path.
    { x: 190, y: 0.05, z: 1.5, w: 1.8, d: 1.8, power: 12, every: 2.6, model: 'geyser' },
    { x: 212, y: 0.05, z: -1.5, w: 1.8, d: 1.8, power: 12, every: 2.6, offset: 1.3, model: 'geyser' },
  ],

  rides: [
    // The zipline from the treehouse right across the garden.
    { path: [[139.6, 12.3, 0], [166, 1.2, 0]], size: [1.6, 1.4], model: 'zipline', track: 'cable', cableStyle: 'zip', speed: 6, start: 'step', returns: 2 },
  ],

  rollers: [
    // Beach balls bouncing down the garden path at you.
    { from: [236, 0.5, -2], to: [172, 0.05, -2], every: 3.2, speed: 5, model: 'weapon_beachball' },
    { from: [236, 0.5, 2], to: [172, 0.05, 2], every: 3.2, speed: 5, model: 'weapon_beachball', offset: 1.6 },
  ],

  crayons: [
    [30, 3.2, 0],
    [66, 3.6, -12.5],
    [81.5, 4.4, 7.5],
    [91, 0, -8],
    [133, 12.2, 0],
    [205, 0.05, 2.5],
  ],

  sparkles: [
    { line: [[-8, 1.5, 0], [0, 1.5, 0], 4] },
    { line: [[4, 0.6, 0], [15, 0.6, 0], 6], arc: 1.5 },
    { line: [[17, 2, 0], [17, 6, 0], 3] },
    { line: [[22, 3.8, 0], [38, 3.8, 0], 8] },
    { line: [[42, 0.6, 0], [56, 0.6, 0], 7], arc: 1 },
    { line: [[62, 0.6, 0], [74, 0.6, 0], 5] },
    { line: [[84, 4.4, 7.5], [94, 1.2, 7.5], 6] },
    { line: [[100, 0.6, -6], [112, 0.6, -6], 5] },
    { line: [[120, 0.6, 0], [127, 0.6, 0], 3] },
    { line: [[125, 3.3, 0], [133.5, 10.5, 0], 6], arc: 1 },
    { line: [[142, 11.5, 0], [164, 3, 0], 10] },
    { line: [[174, 0.6, 0], [228, 0.6, 0], 18] },
  ],

  hearts: [[48, 0.9, 0], [105, 0, 8], [135, 12.2, -1.8]],
  pickups: [['weapon', 'crayon', 44, 0, 0], ['weapon', 'confetti', 108, 0, -8], ['fuel', 72, 0, 4]],
  checkpoints: [[-2, 0.9, -2.4], [60, 0, 3], [120, 0, -1.8], [172, 0.05, 0]],

  enemies: [
    ['blob', 5, 0, 0, { range: 1.5 }],
    ['blob', 28, 0, 0, { range: 3 }],
    ['bee', 44, 2.4, 0],
    ['blob', 53, 0, 0, { range: 2 }],
    ['blob', 74, 0, -4, { range: 3 }],
    ['bee', 88, 3, 0],
    ['blob', 104, 0, -2, { range: 3 }],
    ['bee', 124, 5, 0],
    ['blob', 150, 0, 0, { range: 3 }],
    ['bee', 158, 5, 0],
    ['blob', 200, 0.05, 0, { range: 2 }],
    ['bee', 222, 2.2, 0],
  ],

  critters: [
    { model: 'weapon_ducks', x: 90, y: 0.6, z: -8, anim: 'bob', scale: 2.5 },
    { model: 'gull', x: 20, y: 9, z: -8, anim: 'circle', radius: 12, speed: 0.4, scale: 0.7 },
    { model: 'pigeon', x: 45, y: 0, z: -3, anim: 'hop', scale: 0.7, yaw: 2 },
    { model: 'pigeon', x: 115, y: 0, z: -12, anim: 'hop', scale: 0.7 },
  ],

  signs: [
    { x: 16, y: 0, z: -3.2, w: 5, h: 2.2, lift: 1.4, text: 'SPRINKLER', sub: 'hop on for a boost!', bg: ['#4aa8ff', '#2a6fc8'], lights: false },
  ],

  props: [
    ['veniceHouse', -8, 0.9, -8, 2.2, 0], ['veniceHouse2', 2, 0, -9, 1.8, 0],
    ['bigFlower', 8, 1, 0, 0.5], ['tulip', 12, 1.5, 0.2, 1.4], ['pottedPlant', -2, 0.9, 2, 1],
    ['wateringCan', 14, 0, 2.4, 0.8], ['mailbox', -10, 0.9, 2.2, 1],
    ...[22, 26, 30, 34, 38].map((x, i) => [i % 2 ? 'pumpkin' : 'sunflower', x, 0, -2.6, 1]),
    ['tree', 52, 0, -8, 1.6], ['bush', 56, 0, 2.6, 1.2], ['flower', 42, 0, 2.6, 1], ['flower', 34, 0, 2.6, 1],
    ['tree', 60, 0, 14, 1.8], ['tree', 112, 0, -14, 1.6], ['bush', 98, 0, -14, 1.4], ['flower', 76, 0, -2, 1.2],
    ['flower', 98, 0, 2, 1.2], ['tulip', 72, 0, 12, 1.3], ['bush', 116, 0, 12, 1.4],
    ['bush', 129.5, 12, -2, 4.5], ['bush', 126, 13.5, 1.5, 3], ['bush', 133, 14.5, -3, 3.5], // the tree's leaves
    ['tree', 150, 0, -6, 1.5], ['flower', 145, 0, 2.6, 1], ['tulip', 160, 0, 2.6, 1.2],
    ...[180, 200, 220].map((x) => ['bigFlower', x, 0.5, -3.6, 0.6]), ...[190, 210].map((x) => ['bigFlower', x, 0.5, 3.6, 0.6]),
    ['tree', 184, 0, -12, 1.6], ['tree', 214, 0, 12, 1.5],
  ],

  exit: [232, 0.05, 0, Math.PI],
};
