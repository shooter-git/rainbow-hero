// World 32 — Candy Cane Lane: down a snowy street of sweets at night to a cosy little gingerbread
// house... that turns out to have teeth. The house is a child's cut-paper drawing come to life.
// Side scroller over candy blocks and gumdrop trampolines, under strings of Christmas lights →
// chase run up the lane toward the glowing house, weaving between giant sweets → the Gingerbread
// Grump in his front garden (diorama view) → home.
import { ground, ledge, block, rails, pen } from './kit.js';

const floor = (...a) => ({ ...ground(...a), noScatter: true });
const lamps = [-8, 6, 20, 34];
const lane = [50, 60, 70, 80, 90];
const BOSS = 126;
// Lights all the way round the fence, from candy cane to candy cane.
const posts = [[101, -13.6], [113, -13.6], [125, -13.6], [137, -13.6], [147.6, -13.6], [147.6, -4.6], [147.6, 4.6], [147.6, 13.6], [137, 13.6], [125, 13.6], [113, 13.6], [101, 13.6]];

export default {
  id: 'gingerbread',
  name: 'Candy Cane Lane',
  icon: '🏠',
  art: 'assets/gingerbread-icon.webp', // his picture on the level card
  bonus: 'NEW BOSS!', // open from the start, at the top of the list
  intro: 'What a cosy little gingerbread house! Wait... does it have TEETH?',
  theme: 'gingerbread',
  music: 'boss',
  song: 'gingerbread',
  ambience: 'gingerbread',
  seed: 32,
  spawn: [-6, 0.2, 0],
  center: [80, 0, 0],
  span: 220,
  waterY: -6,
  backdrop: '#a9b6ea', // moonlit snow
  autoScatter: false,

  zones: [
    { b: [-12, -20, -7, 44, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [44, -20, -7, 100, 40, 7], view: 'chase' },
    { b: [100, -20, -15, 148, 40, 15], view: 'iso' },
    { b: [148, -20, -7, 178, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The street: candy to climb, gaps to hop.
    ground(-10, 17),
    block(7, 0, -1.6, 9.4, 1.1, 1.6, 'candy'), block(9.6, 0, -1.6, 12, 2.2, 1.6, 'stone'),
    ledge(13, 16.5, 3.9),
    ground(21, 46),
    ledge(17.6, 20.4, 1.2),
    ledge(28, 33, 6.6),
    block(37, 0, -1.6, 39.4, 1.2, 1.6, 'stone'), block(39.6, 0, -1.6, 42, 2.3, 1.6, 'candy'),

    // The lane: giant sweets to weave between.
    floor(44, 100, -5, 5, 0, 'path'),
    ...rails(46, 99, -5, 5),
    block(56, 0, -4.7, 57.6, 1.6, -1, 'candy'),
    block(66, 0, 1, 67.6, 1.6, 4.7, 'stone'),
    block(76, 0, -2.2, 77.6, 1.5, 2.2, 'wood'),
    block(86, 0, -4.7, 87.6, 1.6, -1.2, 'stone'), block(86, 0, 1.2, 87.6, 1.6, 4.7, 'candy'),

    // His front garden.
    floor(100, 148, -14, 14, 0, 'grass'),
    ...pen(100, -14, 148, 14, 1, 'rail', [['w', -3.2, 3.2], ['e', -3.2, 3.2]]),

    // Home.
    ground(148, 178),
    ledge(155, 159, 3.2),
  ],

  launchers: [
    // Gumdrops to boing off.
    { x: 25, y: 0, z: 0, w: 2, d: 2, power: 17, color: '#7ccf4f' },
    { x: 72, y: 0, z: 2.6, w: 2, d: 2, power: 13, color: '#ff6f8e' },
  ],

  fields: [
    { b: [61, 0, -1, 65, 1, 1], kind: 'boost' },
    { b: [90, 0, -1, 94, 1, 1], kind: 'boost' },
  ],

  gates: [{ id: 'arena', b: [147.4, 0, -3.2, 148.3, 3.2, 3.2] }],
  boss: { type: 'gingerbread', x: BOSS, y: 0, z: 0, radius: 13, opens: 'arena' },

  lights: [
    ...lamps.slice(0, -1).map((x, i) => ({ a: [x + 0.55, 2.75, -2.6], b: [lamps[i + 1] + 0.55, 2.75, -2.6], sag: 0.5 })),
    ...[-1, 1].flatMap((s) => lane.slice(0, -1).map((x, i) => ({ a: [x, 3.1, s * 5.7], b: [lane[i + 1], 3.1, s * 5.7], sag: 0.45 }))),
    ...posts.slice(0, -1).map(([x, z], i) => ({ a: [x, 3, z], b: [...[posts[i + 1][0], 3, posts[i + 1][1]]], sag: 0.45 })),
  ],

  crayons: [
    [14.7, 3.9, 0],
    [30.5, 6.6, 0],
    [66.8, 1.6, 3],
    [87, 1.6, -3],
    [104, 0, 11],
    [157, 3.2, 0],
  ],

  sparkles: [
    { line: [[-5, 0.6, 0], [5, 0.6, 0], 6] },
    { line: [[8, 1.7, 0], [11, 2.8, 0], 3] },
    { line: [[17.6, 1.8, 0], [20.4, 1.8, 0], 3], arc: 1 },
    { line: [[25, 3, 0], [25, 7, 0], 4] },
    { line: [[34, 0.6, 0], [36.4, 0.6, 0], 2] },
    { line: [[48, 0.6, 0], [54, 0.6, 2], 4] },
    { line: [[58, 0.6, 1], [65, 0.6, -1.5], 5] },
    { line: [[69, 0.6, -2.5], [75, 0.6, -3.4], 4] },
    { line: [[72, 2, 2.6], [72, 5, 2.6], 3] },
    { line: [[79, 0.6, 2], [85, 0.6, 0], 4] },
    { line: [[89, 0.6, 0], [98, 0.6, 0], 6] },
    { line: [[150, 0.6, 0], [164, 0.6, 0], 8] },
  ],

  hearts: [[43.5, 0, 0], [95, 0, 3], [103, 0, -11.5], [145, 0, 11.5], [145, 0, -11.5]],
  checkpoints: [[-6, 0, -1.8], [35, 0, -1.8], [47, 0, -3.4], [102.5, 0, -5], [151, 0, -1.8]],
  pickups: [['weapon', 'gumball', 97, 0, 0]],

  enemies: [
    ['snowman', 3, 0, 0, { range: 2 }],
    ['snowman', 34, 0, 0, { range: 2 }],
    ['bee', 41, 5, 0],
    ['blob', 53, 0, 2],
    ['snowman', 70, 0, -2, { range: 2 }],
    ['blob', 82, 0, -2],
  ],

  signs: [
    { x: 0, y: 0, z: -4.6, w: 6.5, h: 2.4, lift: 2.2, yaw: 0, text: 'CANDY CANE LANE', sub: 'the sweetest street in town!', bg: ['#e3262a', '#a01c1f'], lights: true },
    { x: 38, y: 0, z: -4.6, w: 6, h: 2.4, lift: 2.6, yaw: 0, text: 'NICE HOUSE!', sub: 'definitely no teeth', bg: ['#3fb04a', '#1f7a35'], lights: true },
  ],

  props: [
    ...lamps.map((x) => ['streetlamp', x, 0, -2.6, 1, Math.PI / 2]),
    ['snowyPine', -4, 0, -6, 2], ['snowyPine', 12, 0, -6.4, 2.4], ['snowyPine', 28, 0, -6, 2], ['lollipopTree', 21.8, 0, -2.4, 1.1], ['lollipopTree', 44, 0, -2.4, 1.1],
    ['candyCane', 4.5, 0, 2.4, 1.1], ['candyCane', 27, 0, 2.4, 1.1], ['gumdrop', 1, 0, 2.4, 1], ['gumdrop', 16, 0, -2.3, 1.2], ['gumdrop', 35.6, 0, 2.4, 0.9], ['cupcake', 32, 0, -2.4, 1.1],
    // The lane: candy cane lamp posts, pines and sweets on both sides.
    ...[-1, 1].flatMap((s) => lane.map((x) => ['candyCane', x, 0, s * 5.7, 2.2, s * Math.PI / 2])),
    ...[-1, 1].flatMap((s) => [55, 65, 75, 85, 95].map((x, i) => [['snowyPine', 'gumdrop', 'lollipopTree', 'cupcake', 'snowyPine'][(i + (s > 0 ? 2 : 0)) % 5], x, 0, s * 7.4, 2])),
    // Round the garden.
    ...posts.map(([x, z]) => ['candyCane', x, 0, z, 2.1, 0]),
    ['snowyPine', 107, 0, -16.5, 2.6], ['snowyPine', 119, 0, -17, 3.2], ['snowyPine', 131, 0, -16.5, 2.7], ['snowyPine', 142, 0, -17, 3], ['snowyPine', 151, 0, -10, 2.8], ['snowyPine', 151.5, 0, 9, 2.6],
    ['gumdrop', 113, 0, -12.6, 1.3], ['gumdrop', 137, 0, -12.6, 1.3], ['cupcake', 145.8, 0, -7, 1.3], ['cupcake', 145.8, 0, 7, 1.3],
    ['lollipopTree', 153, 0, -2.4, 1.2], ['candyCane', 162, 0, 2.4, 1.2], ['snowyPine', 160, 0, -6, 2.2], ['snowyPine', 172, 0, -6.4, 2.6], ['gumdrop', 165, 0, -2.4, 1.2],
  ],

  exit: [170, 0, 0, Math.PI],
};
