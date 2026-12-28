// World 31 — Buc-ee's Christmas: a road trip to the biggest, friendliest beaver of a travel stop.
// Side scroller down the snowy Texas highway under strings of Christmas lights (the billboards count
// down the miles), climbing stacks of presents and boinging off a giant inflatable Buc-ee → chase
// run across the giant parking lot, between rows of gas pumps under the canopy, tumbleweeds blowing
// at you → over the shoulder inside the store: aisles stacked with Beaver Nuggets, the brisket
// board, and three jingle bells to ring to open the doors → ride in the back of a red pickup
// through the world's longest car wash, giant brushes spinning → the Christmas plaza (diorama):
// a giant Buc-ee to take your picture with, a Christmas tree, and home.
import { ground, ledge, block, rails, pen } from './kit.js';

const floor = (...a) => ({ ...ground(...a), noScatter: true });
// A gas-pump island across part of the lane: a red pump with a yellow top.
const pump = (x, z0, z1) => [block(x, 0, z0, x + 1.3, 1.5, z1, 'stone'), block(x - 0.08, 1.5, z0 - 0.08, x + 1.38, 1.75, z1 + 0.08, 'wood')];
const billboard = (x, sub) => ({ x, y: 0, z: -4.6, w: 6.5, h: 2.6, lift: 2.4, yaw: 0, text: "BUC-EE'S", sub, bg: ['#ffd23f', '#ffd23f'], fg: '#e3262a', border: '#e3262a', lights: true });
// Strings of Christmas lights between the lamp posts along the road.
const lamps = [-8, 8, 24, 40, 58, 74];
const roadLights = lamps.slice(0, -1).map((x, i) => ({ a: [x + 0.55, 2.75, -2.6], b: [lamps[i + 1] + 0.55, 2.75, -2.6], sag: 0.45 }));
// The Christmas tree's lights, strung down from the top.
const TREE = [336, -8];
const treeLights = [0, 1.3, 2.6, 3.9, 5.2].map((a) => ({ a: [TREE[0], 8.6, TREE[1]], b: [TREE[0] + Math.cos(a) * 3.2, 1.2, TREE[1] + Math.sin(a) * 3.2], sag: 0.15, n: 9 }));

export default {
  id: 'bucees',
  name: "Buc-ee's Christmas",
  icon: '🦫',
  intro: 'Road trip! Ring the jingle bells, ride through the car wash and meet Buc-ee!',
  theme: 'bucees',
  music: 'toybox',
  song: 'bucees',
  ambience: 'bucees',
  seed: 31,
  spawn: [-6, 0.2, 0],
  center: [170, 0, 0],
  span: 380,
  waterY: -6,
  backdrop: '#e6edf5', // snowy fields all around
  autoScatter: false,

  zones: [
    { b: [-12, -20, -7, 84, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [84, -20, -6, 172, 40, 6], view: 'chase' },
    { b: [172, -20, -15, 232, 40, 15], view: 'shoulder' },
    { b: [232, -20, -7, 300, 40, 7], view: 'shoulder' },
    { b: [300, -20, -14, 346, 40, 14], view: 'iso', gateAt: [302, 0] },
  ],

  platforms: [
    // The highway: presents to climb, gaps to hop.
    ground(-10, 22),
    block(8, 0, -1.6, 10, 1.1, 1.6, 'stone'), block(10.2, 0, -1.6, 12.4, 2.1, 1.6, 'wood'),
    ledge(13.5, 17.5, 3.6),
    ground(26, 46),
    ledge(35.5, 41, 7.4),
    ground(50, 84),
    block(58, 0, -1.6, 60.4, 1.2, 1.6, 'stone'), block(60.6, 0, -1.6, 62.6, 2.3, 1.6, 'wood'), block(62.8, 0, -1.6, 64.6, 1.2, 1.6, 'candy'),
    ledge(70, 74, 3.4),

    // The parking lot: rows of gas pumps under the canopy.
    floor(84, 172, -5, 5, 0, 'path'),
    ...rails(85, 171, -5, 5),
    ...pump(96, -4.7, -1), ...pump(106, 1, 4.7), ...pump(116, -4.7, -1.1), ...pump(116, 1.1, 4.7),
    ...pump(128, -4.7, -1), ...pump(140, 1, 4.7), ...pump(152, -4.7, -1.1), ...pump(152, 1.1, 4.7),
    { b: [88, 6.2, -6, 168, 6.6, 6], style: 'wood', noCamera: true, noScatter: true },
    ...[90, 110, 130, 150, 166].flatMap((x) => [block(x, 0, -5.8, x + 0.4, 6.2, -5.4, 'stone'), block(x, 0, 5.4, x + 0.4, 6.2, 5.8, 'stone')]),

    // The store.
    floor(172, 232, -14, 14, 0, 'cloud'),
    ...pen(172, -14, 232, 14, 1.2, 'stone', [['w', -4, 4], ['e', -3, 3]]),
    block(172, 0, -14.6, 232, 6, -14, 'wood'), // the back wall
    // Aisles of shelves either side of the middle.
    ...[[-11, -9.6], [-6.2, -4.8], [4.8, 6.2], [9.6, 11]].map(([z0, z1]) => block(180, 0, z0, 200, 2.2, z1, 'wood')),
    block(178, 0, -9, 179.6, 1.1, -7.6, 'stone'), // a step stool
    block(206, 0, -12.5, 221, 1.1, -9.5, 'path'), // the brisket counter
    block(206, 0, 9, 214, 1.1, 12.5, 'candy'), // the fudge counter

    // The car wash: the tunnel, the truck's loading crate, and the way out.
    floor(232, 300, -6, 6, 0, 'path'),
    block(240, 0, -4.2, 296, 6.6, -3.6, 'wood'), block(240, 0, 3.6, 296, 6.6, 4.2, 'wood'),
    { b: [240, 6.6, -4.2, 296, 7, 4.2], style: 'stone', noCamera: true, noScatter: true },
    block(233, 0, -1, 234.5, 0.6, 1, 'wood'),

    // The Christmas plaza, home.
    ground(300, 346, -12, 12),
    ...pen(300, -12, 346, 12, 0.9, 'rail', [['w', -3, 3]]),
    block(323, 0, -9.5, 329, 0.6, -4.5, 'stone'), // Buc-ee's pedestal
    block(331, 0, -5.5, 332.4, 0.9, -4.1, 'stone'), block(339.6, 0, -6, 341, 1.2, -4.6, 'wood'), block(333, 0, -11, 334.6, 0.8, -9.4, 'candy'), // presents
  ],

  launchers: [
    // A giant inflatable Buc-ee to boing off.
    { x: 33, y: 0, z: 0, w: 2.2, d: 2.2, power: 17, color: '#ffd23f' },
  ],

  rollers: [
    { from: [170, 0, -2.6], to: [86, 0, -2.6], every: 3.6, speed: 5.5 },
    { from: [170, 0, 2.6], to: [86, 0, 2.6], every: 3.6, speed: 5.5, offset: 1.8 },
  ],

  fields: [
    { b: [122, 0, -1, 127, 1, 1], kind: 'boost' },
    { b: [160, 0, -1, 165, 1, 1], kind: 'boost' },
  ],

  rides: [
    // The car wash ride, in the back of a red pickup.
    { path: [[236.5, 1.04, 0], [297, 1.04, 0]], size: [3.6, 2], model: 'truck', speed: 4.2, start: 'step', oneWay: true, returns: 4 },
  ],

  spinners: [
    ...[248, 262, 276].flatMap((x) => [{ x, y: 0, z: -2.6, r: 0.9, h: 3.6, speed: 5 }, { x, y: 0, z: 2.6, r: 0.9, h: 3.6, speed: -5 }]),
    ...[255, 269, 283].map((x) => ({ x, y: 5.6, z: 0, r: 0.8, h: 6.6, axis: 'z', speed: 4 })), // (up above the camera)
  ],

  lights: [
    ...roadLights,
    { a: [88, 6.15, -5.9], b: [168, 6.15, -5.9], sag: 0.3, n: 70 }, { a: [88, 6.15, 5.9], b: [168, 6.15, 5.9], sag: 0.3, n: 70 },
    { a: [172.5, 5.8, -13.9], b: [231.5, 5.8, -13.9], sag: 0.5, n: 50 },
    { a: [240, 6.5, -3.5], b: [296, 6.5, -3.5], sag: 0.2, n: 45 },
    ...treeLights,
  ],

  gates: [{ id: 'doors', b: [231.4, 0, -3, 232.2, 3.2, 3] }],
  // Three jingle bells to ring with your shots.
  targets: [[184, 1.6, 12.4, 'doors', 'jungle_bell'], [204, 1.6, -7, 'doors', 'jungle_bell'], [226, 1.6, 11.6, 'doors', 'jungle_bell']],

  photos: [{ x: 326, y: 0, z: -2.6, yaw: -Math.PI / 2 }],

  critters: [
    { model: 'buc_beaver', x: 33, y: 0, z: -4.6, scale: 2.2, anim: 'bob', yaw: -Math.PI / 2 },
    { model: 'buc_beaver', x: 326, y: 0.6, z: -7, scale: 2.6, yaw: -Math.PI / 2 },
  ],

  crayons: [
    [15.5, 3.6, 0],
    [38.2, 7.4, 0],
    [134, 0, 3.2],
    [190, 2.2, -10.3],
    [262, 2.8, 0],
    [340.3, 1.2, -5.3],
  ],

  sparkles: [
    { line: [[-6, 0.4, 0], [6, 0.4, 0], 6] },
    { line: [[9, 1.7, 0], [12, 2.7, 0], 3] },
    { line: [[22.5, 0.8, 0], [25.5, 0.8, 0], 3], arc: 2 },
    { line: [[33, 3, 0], [33, 8, 0], 4] },
    { line: [[46.5, 0.8, 0], [49.5, 0.8, 0], 3], arc: 2 },
    { line: [[52, 0.4, 0], [56, 0.4, 0], 3] },
    { line: [[66, 0.4, 0], [82, 0.4, 0], 8] },
    { line: [[88, 0.6, 0], [94, 0.6, 0], 4] },
    { line: [[99, 0.6, 2.6], [104, 0.6, -2.6], 4] },
    { line: [[110, 0.6, -2.6], [114, 0.6, 0], 3] },
    { line: [[131, 0.6, 2.6], [138, 0.6, -2.6], 4] },
    { line: [[144, 0.6, -2.6], [150, 0.6, 0], 4] },
    { line: [[176, 0.6, 0], [196, 0.6, 0], 9] },
    { line: [[208, 0.6, 3], [228, 0.6, 0], 8] },
    { line: [[240, 2.2, 0], [294, 2.2, 0], 20] },
    { line: [[304, 0.6, 0], [320, 0.6, -2], 7] },
  ],

  hearts: [[30, 0, 0], [158, 0, 0], [214, 1.1, 11], [316, 0, 6]],
  checkpoints: [[-6, 0, -1.8], [52, 0, -1.8], [87, 0, -3.5], [175, 0, -6], [233, 0, -3], [303, 0, -6]],

  pickups: [['weapon', 'nuggets', 4, 0, 0]],

  enemies: [
    ['snowman', 18, 0, 0, { range: 2 }],
    ['bee', 44, 4.5, 0],
    ['snowman', 54, 0, 0, { range: 2 }],
    ['eraser', 78, 0, 0, { range: 3 }],
    ['blob', 102, 0, 2],
    ['blob', 146, 0, -2],
    ['eraser', 186, 0, 0, { range: 5 }],
    ['blob', 196, 0, 8],
    ['snowman', 216, 0, 3, { range: 4 }],
    ['bee', 224, 2.5, -6],
    ['snowman', 312, 0, 4, { range: 3 }],
    ['blob', 334, 0, 6],
  ],

  signs: [
    billboard(2, 'only 22 miles!'), billboard(30, '12 miles! hang on!'), billboard(66, 'next exit! YEE-HAW!'),
    { x: 213.5, y: 0, z: -13.6, w: 6.5, h: 2, lift: 2.6, yaw: 0, text: 'BRISKET', sub: 'fresh on the board!', bg: ['#e3262a', '#a01c1f'], lights: false },
    { x: 210, y: 0, z: 13.6, w: 5, h: 1.8, lift: 2.4, yaw: Math.PI, text: 'FUDGE', sub: 'so many kinds!', bg: ['#8a5a30', '#5e3a1c'], lights: false },
    { x: 237, y: 0, z: -5.6, w: 7, h: 2.2, lift: 2.6, yaw: 0, text: 'CAR WASH', sub: "the world's longest!", bg: ['#4aa8ff', '#2f6fd0'], lights: true },
    { x: 304, y: 0, z: -11.6, w: 7, h: 2.2, lift: 1.4, yaw: 0, text: 'MERRY CHRISTMAS', sub: 'say cheese with Buc-ee!', bg: ['#e3262a', '#3fb04a'], lights: true },
  ],

  props: [
    // The road: lamp posts, candy canes, snowy pines and the odd tumbleweed.
    ...lamps.map((x) => ['streetlamp', x, 0, -2.6, 1, Math.PI / 2]),
    ['candyCane', 6, 0, 2.4, 1.2], ['candyCane', 20, 0, 2.4, 1.2], ['candyCane', 54, 0, 2.4, 1.2], ['candyCane', 80, 0, 2.4, 1.2],
    ['snowyPine', 0, 0, -6, 1.8], ['snowyPine', 16, 0, -6.5, 2.2], ['snowyPine', 44, 0, -6, 2], ['snowyPine', 72, 0, -6.5, 2.4],
    ['tumbleweed', 28, 0, 2.2, 1], ['tumbleweed', 62, 0, -2.4, 1.2],
    // The store: bags of Beaver Nuggets and plush Buc-ees on the shelves.
    ...[182, 186, 190, 194, 198].flatMap((x, i) => [['nuggetBag', x, 2.4, i % 2 ? -10.3 : -5.5, 1.6, 0], ['nuggetBag', x + 1.2, 2.4, i % 2 ? 5.5 : 10.3, 1.6, 0]]),
    ['bucBeaver', 184, 2.2, -5.5, 0.35, -Math.PI / 2], ['bucBeaver', 196, 2.2, 10.3, 0.35, -Math.PI / 2], ['bucBeaver', 188, 2.2, 5.5, 0.35, Math.PI / 2],
    // The plaza: the Christmas tree, more presents, pines.
    ['snowyPine', TREE[0], 0, TREE[1], 4], ['snowyPine', 304, 0, 10, 2], ['snowyPine', 344, 0, 10, 2.2], ['snowyPine', 344, 0, -10, 2],
    ['candyCane', 310, 0, -10, 1.6], ['candyCane', 320, 0, -10, 1.6],
  ],

  exit: [342, 0, 0, Math.PI],
};
