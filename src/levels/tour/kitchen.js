// The Giant's Kitchen — you're the size of a crayon on a giant's worktop.
// Side scroller along the counter: a toaster pops you up onto the cracker box, a spoon catapult
// flings you over the sink (fall in and bounce out off the sponge) → over the shoulder across a
// giant bowl of milk, hopping on cheerios that drift back and forth like logs in a river → top
// down over a giant waffle with sticky syrup pools in its squares → the mixing bowl in the
// diorama view, where the batter swirls you toward the middle → up the fridge magnets to the house
// on top of the fridge.
import { ground, block, ledge, pen } from '../kit.js';

// Cheerios drifting across the bowl, like logs across a river.
const cheerio = (x, speed, flip = false) => {
  const a = [x, 1.35, -9.5], b = [x, 1.35, 9.5];
  return { path: flip ? [b, a] : [a, b], size: [2.6, 2.6], model: 'cheerio', speed, loop: 'pingpong', pause: 0.4, bob: 0.08, sink: 0.2 };
};
// The waffle's grid of ridges, with a gap in the middle of every side so you can walk through.
const W0 = 106, W1 = 146, WZ = 16, CELL = 5, RIDGE = 0.7;
const waffle = [];
for (let x = W0 + CELL; x < W1; x += CELL) waffle.push(block(x - 0.3, 1.2, -WZ, x + 0.3, 1.2 + RIDGE, -1, 'wood'), block(x - 0.3, 1.2, 1, x + 0.3, 1.2 + RIDGE, WZ, 'wood'));
for (let z = -WZ + CELL * 1.2; z < WZ; z += CELL * 1.6) {
  for (let x = W0; x < W1; x += CELL) waffle.push(block(x + 0.3, 1.2, z - 0.3, x + CELL / 2 - 0.6, 1.2 + RIDGE, z + 0.3, 'wood'), block(x + CELL / 2 + 0.6, 1.2, z - 0.3, x + CELL - 0.3, 1.2 + RIDGE, z + 0.3, 'wood'));
}

export default {
  id: 'kitchen',
  tour: true,
  name: "The Giant's Kitchen",
  icon: '🥣',
  intro: 'You are tiny! Toasters, spoons, cheerios in milk and sticky syrup.',
  theme: 'kitchen',
  song: 'kitchen',
  ambience: 'kitchen',
  music: 'toybox',
  seed: 808,
  spawn: [-8, 0, 0],
  center: [110, 0, 0],
  span: 330,
  waterY: -24,
  autoScatter: false,

  zones: [
    { b: [-14, -12, -8, 48, 30, 8], view: 'side', lane: 0, gate: false },
    { b: [48, -12, -15, 104, 30, 15], view: 'shoulder' },
    { b: [104, -12, -18, 150, 30, 18], view: 'top' },
    { b: [150, -12, -17, 196, 30, 17], view: 'iso' },
    { b: [196, -12, -8, 232, 40, 8], view: 'side', lane: 0 },
  ],

  platforms: [
    // The worktop, the cracker box, a mug, the sink.
    ground(-12, 30, -3, 3, 0, 'grass'),
    block(8, 0, -1.6, 12, 5.6, 1.6, 'cardboard'),
    block(17, 0, -1.2, 19.4, 2.2, 1.2, 'stone'),
    block(30, -7, -3, 38, -6, 3, 'stone'), // the bottom of the sink
    block(29.6, -7, -3.4, 30, 0, 3.4, 'stone'), block(38, -7, -3.4, 38.4, 0, 3.4, 'stone'),
    { ...block(32.6, -6, -1.8, 35.4, -4.4, 1.8, 'candy'), bouncy: 19 }, // the sponge: bounce back out
    ground(38, 104, -14, 14, 0, 'grass'),
    // The cereal bowl: sugar-cube steps up to the rim, milk inside, the rim all the way round.
    block(51, 0, -1.2, 53, 1.1, 1.2, 'cloud'), block(53, 0, -1.2, 55, 2.2, 1.2, 'cloud'),
    ...pen(55, -12, 97, 12, 3.2, 'candy'),
    block(55, -5, -12, 97, -4, 12, 'candy'),
    block(97.2, 0, -1.2, 99.2, 2.2, 1.2, 'cloud'), block(99.2, 0, -1.2, 101.2, 1.1, 1.2, 'cloud'),
    // The waffle.
    ground(104, 150, -17, 17, 0, 'grass'),
    { ...block(W0, 0, -WZ, W1, 1.2, WZ, 'wood'), noScatter: true },
    ...waffle,
    block(124, 1.2, -3.5, 128, 2.4, 3.5, 'cardboard'), // a pat of butter
    // The mixing bowl.
    ground(150, 196, -16, 16, 0, 'grass'),
    ...pen(154, -14, 192, 14, 1.4, 'stone', [['w', -2.5, 2.5], ['e', -2.5, 2.5]]),
    ...[[162, -8], [166, 8], [176, -9], [182, 7], [170, 11], [179, -2]].map(([x, z]) => block(x - 1.2, 0, z - 1.2, x + 1.2, 1.2, z + 1.2, 'wood')),
    // The fridge, and the magnets up its door.
    ground(196, 232, -3, 3, 0, 'grass'),
    // (fridge magnets)
    ...[[201, 204, 2.4], [205.5, 208.5, 4.6], [201.5, 204.5, 6.8], [206, 209, 9], [210.5, 213.5, 11.2]].map(([a, b, y]) => ({ ...ledge(a, b, y), style: 'candy' })),
    block(214, 0, -3, 232, 13, 3, 'stone'),
    block(214.6, 3, 3, 215.2, 10, 3.5, 'rail'), block(214, 7.4, 3, 232, 7.6, 3.1, 'rail'), // the handle and the door line
  ],

  fields: [
    // Water in the sink.
    { b: [30, -6, -3, 38, -5, 3], kind: 'water', color: '#7fd4ff' },
    // The milk: deep enough to swim in.
    { b: [55.4, -4, -11.6, 96.6, 0.9, 11.6], kind: 'water', deep: true, color: '#ffffff', surfaceOpacity: 1, opacity: 0.92 },
    // Syrup pools in the waffle squares.
    ...[[W0 + 5, -WZ + 1], [W0 + 15, -4], [W0 + 25, 5], [W0 + 30, -12], [W0 + 10, 9], [W0 + 35, 2]].map(([x, z]) => ({ b: [x + 0.4, 1.2, z, x + CELL - 0.4, 1.8, z + 5.5], kind: 'sticky', color: '#b8641e' })),
    // The batter swirling round the mixing bowl.
    { b: [156, 0, -12, 190, 3, 12], kind: 'vortex', strength: 3.2, color: '#f2d2a0' },
  ],

  hazards: [
    // Right in the middle of the mixing bowl: the beaters' chocolate batter.
    { b: [170, -0.6, -2.4, 175, 0.35, 2.4], kind: 'ink', color: '#6b3a1e' },
  ],

  launchers: [
    { x: 5, y: 0, z: 0, w: 1.6, d: 1.8, power: 17, fwd: 4.5, model: 'toaster', trigger: 'step' },
    { x: 26, y: 0, z: 0, w: 1.8, d: 1.6, power: 16, fwd: 15, model: 'spoon', trigger: 'step' },
  ],

  rides: [
    cheerio(60, 2.6), cheerio(64.5, 3.4, true), cheerio(69, 2.2), cheerio(73.5, 3, true), cheerio(78, 2.5), cheerio(82.5, 3.6, true), cheerio(87, 2.4), cheerio(91.5, 3.1, true),
  ],

  crayons: [
    [10, 5.6, 0],
    [34, -6, 2.4],
    [76, 3.2, 12],
    [126, 2.4, 0],
    [182, 1.2, 7],
    [212, 11.2, 0],
  ],

  sparkles: [
    { line: [[-8, 0.6, 0], [3, 0.6, 0], 5] },
    { line: [[5, 3, 0], [9, 7, 0], 3], arc: 1 },
    { line: [[26, 2, 0], [38, 3, 0], 6], arc: 3 },
    { line: [[60, 2.4, 0], [92, 2.4, 0], 9] },
    { line: [[108, 1.9, 0], [146, 1.9, 0], 10] },
    { line: [[158, 0.6, -12], [188, 0.6, 12], 8] },
    { line: [[202.5, 3, 0], [212, 11.8, 0], 6], arc: 1 },
  ],

  hearts: [[11, 5.6, 0], [101, 1.1, 0], [158, 0, 12]],
  checkpoints: [[-6, 0, -1.8], [44, 0, 0], [102, 0, 4], [152, 0, 0], [198, 0, -1.8]],

  enemies: [
    ['blob', -3, 0, 0, { range: 1.5 }],
    ['bee', 15, 4, 0],
    ['taffy', 22, 0, 0, { range: 1.5 }],
    ['blob', 42, 0, 0, { range: 2 }],
    ['bee', 70, 4.5, 0],
    ['bee', 86, 4.5, -4],
    ['taffy', 116, 1.2, 8, { range: 1.5 }],
    ['taffy', 136, 1.2, -8, { range: 1.5 }],
    ['bee', 128, 5, 6],
    ['blob', 160, 0, 3, { range: 2 }],
    ['blob', 186, 0, -6, { range: 2 }],
    ['bee', 207, 7, 0],
  ],

  signs: [
    { x: 4, y: 0, z: -3.6, w: 6, h: 2.6, lift: 1.6, text: 'TOASTER', sub: 'step on for a pop!', bg: ['#ff8a3c', '#c95a1a'] },
    { x: 101, y: 0, z: -6, w: 7, h: 3, lift: 1.4, yaw: -Math.PI / 2, text: 'SYRUP!', sub: 'sticky squares slow you down', bg: ['#b8641e', '#7a3a10'] },
  ],

  props: [
    ['cerealBox', 11, 0, -6, 1.4, -1.35], ['milkCarton', 20, 0, -6.5, 1.5, -1.15], ['saltShaker', -4, 0, -4.5, 1.2], ['apple', 1, 0, -4.5, 1.2],
    ['mug', 42, 0, -8, 1.8, 0.5], ['apple', 46, 0, -10, 1.4], ['cerealBox', 60, 0, -18, 2, -2.6], ['milkCarton', 90, 0, 17, 2, 2.5],
    ['saltShaker', 110, 0, -20, 1.6], ['mug', 140, 0, 20, 2, 2], ['apple', 152, 0, -15, 1.5], ['apple', 194, 0, 15, 1.3, 2],
    ['cerealBox', 206, 0, -6.5, 1.5, -1.4], ['milkCarton', 226, 13, -2, 1.1, -1.15],
  ],

  exit: [224, 13, 0, Math.PI],
};
