// World 13 — Shoe Box Skyway: a delivery run across giant shoeboxes floating in the sky.
// Side scroller across the shoebox lids: walk the giant shoelace tightropes strung between them,
// catch a paper gust up to the tall box and ride the shoelace zipline down → over the shoulder in
// the sorting room: parcels ride along the conveyor belts (hop on one to reach the high shelf);
// stamp three delivery seals with your shots to open the gate → diorama: all aboard the Big
// Sneaker Express, a giant sneaker that stomps across the sky from box to box → chase run down
// the tape-measure road, dodging runaway thread spools → side scroller to the delivery dock.
import { ground, ledge, block, rails, pen, stairs, ramp } from './kit.js';

const floor = (...a) => ({ ...ground(...a), noScatter: true });
// A giant shoebox: a cardboard box with a red lid on top (top = the lid's top).
const shoebox = (x0, x1, top, z0 = -2.2, z1 = 2.2) => [
  block(x0, -9, z0, x1, top - 0.35, z1, 'cardboard'),
  block(x0 - 0.2, top - 0.35, z0 - 0.3, x1 + 0.2, top, z1 + 0.3, 'wood'),
];
// A giant shoelace sagging from one lid to the next: the steps you walk on along its top (the lace
// itself is drawn by `laces`).
const R = 0.22;
const laceSteps = (x0, y0, x1, y1, sag) => {
  const out = [], n = Math.ceil((x1 - x0) / 0.5);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, y = y0 + (y1 - y0) * t - 4 * sag * t * (1 - t) + R;
    out.push({ b: [x0 + (x1 - x0) * i / n, y - 0.3, -0.6, x0 + (x1 - x0) * (i + 1) / n, y, 0.6], invisible: true });
  }
  return out;
};
const lace = (x0, top0, x1, top1, sag, color) => ({ a: [x0, top0 - R, 0], b: [x1, top1 - R, 0], sag, color, r: R });
// The Big Sneaker's hops: from one landing to the next in an arc.
const hops = (pts, h, n = 10) => {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    for (let k = 1; k <= n; k++) { const t = k / n; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(Math.PI * t) * h, a[2] + (b[2] - a[2]) * t]); }
  }
  return out;
};
const SH = 3.2; // how far the sneaker's deck (just inside the collar) is above its sole
const LAND = [[149.6, SH, 0], [165.5, 1.5 + SH, -4], [183.5, 0.5 + SH, 3], [199.5, SH, 0]];

export default {
  id: 'shoebox',
  name: 'Shoe Box Skyway',
  icon: '👟',
  intro: 'Walk the shoelaces, stamp three seals and ride the Big Sneaker!',
  theme: 'shoebox',
  music: 'sky',
  song: 'shoebox',
  ambience: 'wind',
  seed: 131,
  spawn: [-4, 0.2, 0],
  center: [140, 0, 0],
  span: 340,
  waterY: -8,

  zones: [
    { b: [-12, -20, -7, 100, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [100, -20, -15, 140, 40, 15], view: 'shoulder' },
    { b: [140, -20, -15, 214, 40, 15], view: 'iso' },
    { b: [214, -20, -8.5, 264, 40, 8.5], view: 'chase' },
    { b: [264, -20, -7, 304, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // Hopping across the shoebox lids and along the laces.
    ground(-8, 12),
    ...shoebox(15, 23, 1.2),
    ...shoebox(26, 31, 2.4),
    ...laceSteps(31.2, 2.4, 40.8, 2.4, 1),
    ...shoebox(41, 47, 2.4),
    ...shoebox(49, 54, 6.4),
    ...shoebox(70, 76, 1.2),
    ...laceSteps(76.2, 1.2, 85.8, 3.2, 0.6),
    ...shoebox(86, 92, 3.2),
    ground(92, 100, -3, 3, 0, 'path'),

    // The sorting room: two conveyor belts and the high shelf.
    floor(100, 140, -14, 14, 0, 'path'),
    ...pen(100, -14, 140, 14, 1.0, 'rail', [['w', -3.2, 3.2], ['e', -3.2, 3.2]]),
    block(104, 0, -9, 133, 0.3, -6, 'stone'),
    block(105, 0, 3.6, 129, 0.3, 6.4, 'stone'),
    block(128, 0, -13.5, 137, 3.2, -9.5, 'cardboard'),
    block(112, 0, 10, 118, 1.2, 13.5, 'cardboard'),

    // All aboard the Big Sneaker: up the steps to the boarding platform, the boxes it stomps across,
    // and the platform you step off onto at the far end.
    ...stairs(140, -6, -1.6, 2, 1.5, 1.0, 'cardboard'),
    block(143, 0, -6, 154, 3.0, -1.6, 'cardboard'),
    ...shoebox(146.5, 156, 0, -2.6, 2.6),
    ...shoebox(162.5, 172, 1.5, -6.6, -1.4),
    ...shoebox(180.5, 190, 0.5, 0.4, 5.6),
    ...shoebox(196.5, 206, 0, -2.6, 2.6),
    block(196, 0, 1.6, 208, 3.0, 6, 'cardboard'),
    ramp(208, 214, -1, 6, 3, 0, 'path'),

    // The tape-measure road.
    floor(214, 264, -4.5, 4.5, 0, 'path'),
    ...rails(215, 263, -4.5, 4.5),
    block(226, 0, -4.2, 226.6, 0.6, 4.2, 'rail'),
    block(244, 0, -4.2, 244.6, 0.6, 4.2, 'rail'),

    // The delivery dock.
    ground(264, 304),
    block(272, 0, -1.8, 275, 1.2, 1.8, 'wood'),
    ledge(280, 285, 3.4),
    ...stairs(288, -1.8, 1.8, 1, 2, 0.8, 'cardboard'),
  ],

  laces: [lace(31.2, 2.4, 40.8, 2.4, 1, '#ffffff'), lace(76.2, 1.2, 85.8, 3.2, 0.6, '#ff8fc8')],

  fields: [
    // A paper gust blows you up to the tall box.
    { b: [47.2, -9, -2.5, 48.8, 7.4, 2.5], kind: 'updraft' },
  ],

  rides: [
    // The shoelace zipline down from the tall box.
    { path: [[54.6, 6.4, 0], [69.4, 1.8, 0]], size: [1.8, 1.2], model: 'zipline', speed: 7, start: 'step', returns: 3, track: 'cable', cableStyle: 'zip' },
    // Parcels on the conveyor belts.
    { path: [[107, 1.2, -7.5], [130, 1.2, -7.5]], size: [1.8, 1.8], model: 'parcel', speed: 3, loop: 'pingpong', pause: 1.2 },
    { path: [[107, 1.2, 5], [127, 1.2, 5]], size: [1.6, 1.6], model: 'parcel', speed: 2.5, loop: 'pingpong', pause: 0.8, s0: 10 },
    // The Big Sneaker Express.
    { path: hops(LAND, 5), size: [2.4, 2.2], model: 'sneaker', scale: 5, offset: [1.75, -SH, 0], speed: 7, start: 'step', oneWay: true, returns: 4, stomp: SH },
  ],

  gates: [{ id: 'seals', b: [139.4, 0, -3.2, 140.2, 3, 3.2] }],
  // Three delivery seals to stamp with your shots.
  targets: [
    [103, 1.6, 11, 'seals', 'seal_stamp'],
    [135, 4.8, -11.5, 'seals', 'seal_stamp'],
    [137, 1.6, 10, 'seals', 'seal_stamp'],
  ],

  rollers: [
    // Runaway thread spools.
    { from: [262, 0, -2.4], to: [216, 0, -2.4], every: 5, speed: 4.5, model: 'spool' },
    { from: [262, 0, 2.4], to: [216, 0, 2.4], every: 5, speed: 4.5, model: 'spool', offset: 2.5 },
  ],

  crayons: [
    [28.5, 2.4, 0],
    [51.5, 6.4, 0],
    [131.5, 3.2, -11.5],
    [174.5, 10, -0.5],
    [236, 0, 3],
    [282.5, 3.4, 0],
  ],

  sparkles: [
    { line: [[-4, 0.4, 0], [11, 0.4, 0], 7] },
    { line: [[12.5, 0.8, 0], [14.5, 1.6, 0], 3], arc: 1 },
    { line: [[23.5, 1.8, 0], [25.5, 2.8, 0], 3], arc: 1 },
    { line: [[32, 2.3, 0], [40, 2.3, 0], 6], arc: -0.9 },
    { line: [[48, 1, 0], [48, 7, 0], 5] },
    { line: [[56, 5.4, 0], [68, 2.2, 0], 7] },
    { line: [[77, 1.5, 0], [85, 3.1, 0], 6], arc: -0.5 },
    { line: [[93, 0.4, 0], [99, 0.4, 0], 4] },
    { line: [[104, 0.6, 0], [112, 0.6, -4], 4] },
    { line: [[110, 1.8, -7.5], [126, 1.8, -7.5], 6] },
    { line: [[141, 1.6, -3.8], [150, 3.6, -3.8], 5] },
    { line: [[152, 6, -1], [163, 8, -4], 5], arc: 3 },
    { line: [[186, 7, 2], [196, 5, 0], 5], arc: 3 },
    { line: [[200, 3.6, 3.8], [208, 3.6, 3.8], 4] },
    { line: [[216, 0.6, 0], [224, 0.6, 0], 4] },
    { line: [[225.5, 1.6, 0], [227.2, 1.6, 0], 2], arc: 1 },
    { line: [[230, 0.6, 3], [242, 0.6, -3], 6] },
    { line: [[243.5, 1.6, 0], [245.2, 1.6, 0], 2], arc: 1 },
    { line: [[248, 0.6, 0], [262, 0.6, 0], 6] },
    { line: [[266, 0.4, 0], [271, 0.4, 0], 3] },
  ],

  hearts: [[44, 2.4, 0], [120, 0, -3], [150, 3, -4.5], [255, 0, -3]],
  checkpoints: [[-6, 0, -1.8], [43, 2.4, -1.2], [94, 0, -1.8], [103, 0, -2], [142, 2, -5], [216, 0, -3.3], [266, 0, -1.8]],

  enemies: [
    ['lace', 19, 1.2, 0, { range: 2.5 }],
    ['bee', 35, 5, 0],
    ['lace', 73, 1.2, 0, { range: 2 }],
    ['bee', 89, 5.5, 0],
    ['hopper', 106, 0, 10, { range: 3 }],
    ['eraser', 120, 0, -1, { range: 5 }],
    ['roller', 134, 0, 2, { range: 3 }],
    ['bee', 176, 8, 6],
    ['lace', 252, 0, 2, { range: 2 }],
    ['bee', 278, 3, 0],
    ['lace', 294, 0, 0, { range: 2 }],
  ],

  pickups: [['weapon', 'sneaker', 4, 0, 0], ['weapon', 'plane', 218, 0, 0], ['fuel', 145, 3, -3.8]],

  signs: [
    { x: 146, y: 3, z: -5.8, w: 7, h: 2.2, lift: 1.3, yaw: 0, text: 'BIG SNEAKER EXPRESS', sub: 'all aboard!', bg: ['#e8453c', '#2f7fe0'], lights: true },
    { x: 101.5, y: 0, z: -9, w: 5.5, h: 1.8, lift: 1.3, yaw: -Math.PI / 2, text: 'SORTING', sub: 'stamp 3 seals', bg: ['#e6c290', '#c49a62'], fg: '#5a3a22', lights: false },
  ],

  props: [
    // Shoeboxes, sneakers and spools on the way.
    ['sneaker', 4, 0, -2.2, 1.2, 0.4], ['spool', 10, 0, -2.4, 1.1], ['shoebox', -4, 0, -2.4, 1.1],
    ['spool', 44, 2.4, -1.6, 0.8], ['shoebox', 52, 6.4, -1.5, 0.7, 0.3], ['sneaker', 73, 1.2, -1.6, 0.9, 2.6],
    ['shoebox', 30, -9, -14, 5], ['sneaker', 60, -9, -16, 6, 0.8], ['spool', 82, -9, -12, 4.5],
    // Sorting room: stacks of parcels (shoeboxes) all round.
    ['shoebox', 104, 0, -12, 1.2], ['shoebox', 104, 1.1, -12, 1.1, 0.3], ['spool', 122, 0, -12, 1.3], ['sneaker', 126, 0, 12, 1.2, 2],
    ['shoebox', 108, 0, 12.5, 1.2], ['spool', 132, 0, 11, 1.1], ['shoebox', 121, 0, 12, 1.1, 0.4], ['shoebox', 121, 1, 12, 1, 0.9],
    // Clouds of boxes below the Big Sneaker's route.
    ['shoebox', 160, -9, 10, 5], ['spool', 190, -9, -12, 5], ['sneaker', 176, -9, 14, 5, 2.4],
    // Beside the tape-measure road (far out so the camera stays clear).
    ['shoebox', 234, -9, -14, 5], ['sneaker', 256, -9, 15, 6, 2.4],
    // The dock.
    ['shoebox', 268, 0, -2.4, 1.3], ['shoebox', 268, 1.2, -2.4, 1.2, 0.5], ['spool', 298, 0, -2.4, 1.3], ['sneaker', 285, 0, -2.2, 1.3, 1.1],
  ],

  exit: [296, 0, 0, Math.PI],
};
