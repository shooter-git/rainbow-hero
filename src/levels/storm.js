// World 4 — Notebook Storm: a thunderstorm over a giant school notebook.
// Side scroller over the ruled pages: paper pages sliding over ink puddles, gusts of wind to lean
// into, and storm clouds that flash a warning ring on the ground before the lightning strikes →
// over the shoulder riding a paper boat down the rushing rain gutter (hop the pencils lying
// across it; you keep the boat's speed, so you land back on board) → first person through the
// folded-page maze → a sky ride on the storm winds → paper lifts over the ink, home.
import { ground, ledge, block, mover, wall } from './kit.js';

// A pool of sticky ink: falling in stings a little and bounces you back out.
const ink = (x0, x1, z0 = -3, z1 = 3, y0 = -1.4, y1 = -0.35) => ({ b: [x0, y0, z0, x1, y1, z1], kind: 'ink' });
const bolt = (x, offset = 0, period = 4, y = 0, z = 0) => ({ kind: 'lightning', x, y, z, r: 1.5, period, offset });
const G = -0.6; // the rain gutter's water level
// A pencil lying across the gutter from wall to wall: the boat slips under it, you hop over.
const pencil = (x) => block(x - 0.25, 0.1, -5, x + 0.25, 0.55, 5, 'rail');
const M = -28; // the maze moved along from where it used to be

export default {
  id: 'storm',
  name: 'Notebook Storm',
  icon: '⛈️',
  intro: 'Dodge the lightning and sail a paper boat down the rain gutter!',
  theme: 'storm',
  music: 'meadow',
  song: 'storm',
  ambience: 'rainstorm',
  seed: 71,
  spawn: [-6, 0.2, 0],
  center: [140, 0, 0],
  span: 330,
  waterY: -10,

  zones: [
    { b: [-12, -20, -7, 72, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [72, -20, -7, 152, 40, 7], view: 'shoulder' },
    { b: [152, -20, -8, 192, 40, 8], view: 'first' },
    { b: [192, -2, -10, 262, 30, 10], view: 'rail' },
    { b: [262, -20, -7, 306, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The ruled pages: sliding paper over ink, a blue pencil post.
    ground(-12, 16),
    mover(18, 0, -1.6, 22.5, 1.6, 'x', 1.2, 1.2),
    ground(25, 40),
    ledge(29, 33, 2.8),
    block(36, 0, -1.6, 38.5, 1.2, 1.6, 'wood'),
    mover(42, 0, -1.6, 45.5, 1.6, 'x', 1.6, 1.3, 'wood', 0),
    block(48.8, -5, -1.4, 51.2, 0.8, 1.4, 'stone'),
    ground(53, 72),
    ledge(60, 64, 3),

    // The rain gutter: a metal channel, the boat dock, pencils across, and the landing at the end.
    block(72, -6, -5, 152, -2.2, 5, 'stone'),
    block(72, -6, -6, 152, 1, -5, 'stone'), block(72, -6, 5, 152, 1, 6, 'stone'),
    block(72, -2.2, -5, 76, -0.3, 5, 'wood'),
    pencil(92), pencil(110), pencil(128),
    block(146, -2.2, -5, 152, -0.2, 5, 'wood'),

    // First-person maze: a folded notebook page with cardboard walls.
    ground(152, 192, -7, 7, 0, 'path'),
    wall(180 + M, -7, 181 + M, -2), wall(180 + M, 2, 181 + M, 7),
    wall(219 + M, -7, 220 + M, -2), wall(219 + M, 2, 220 + M, 7),
    wall(181 + M, -7, 219 + M, -6.4), wall(181 + M, 6.4, 219 + M, 7),
    wall(186 + M, -6.4, 187 + M, 2.2),
    wall(193 + M, -2.2, 194 + M, 6.4),
    wall(200 + M, -6.4, 201 + M, 2.2),
    wall(207 + M, -2.2, 208 + M, 6.4),
    wall(213 + M, -6.4, 214 + M, 2.2),

    // Home: paper lifts bobbing over the ink.
    ground(258, 272),
    mover(274, 0.8, -1.6, 277.5, 1.6, 'y', 1, 1.1),
    mover(279, 1.2, -1.6, 282.5, 1.6, 'y', 1, 1.1, 'wood', Math.PI),
    ground(284, 306),
    block(289, 0, -1.6, 291.5, 1.2, 1.6, 'stone'),
    ledge(293, 297, 3.2),
  ],

  fields: [
    // Gusts of storm wind blowing back at you: wait for the lull, or lean in.
    { b: [25, 0, -3, 70, 8, 3], kind: 'wind', dir: Math.PI, strength: 6, gust: 4.5, color: '#dfe6ff' },
    // The rain gutter: it floats you, and the rushing water carries you along.
    { b: [76, -2.2, -5, 146, G, 5], kind: 'water', color: '#6f8fc9' },
    { b: [76, -2.2, -5, 146, G + 0.5, 5], kind: 'current', dir: 0, strength: 4 },
  ],

  traps: [bolt(10, 0), bolt(33, 1.3, 4.4), bolt(57, 2.6), bolt(68, 0.7, 3.6), bolt(288, 1.4, 4.2)],

  rides: [
    { path: [[78, G + 0.3, 0], [95, G + 0.3, -2], [112, G + 0.3, 2], [130, G + 0.3, -1.5], [144, G + 0.3, 0]], size: [3.2, 2.2], model: 'paperboat', speed: 4.5, start: 'step', returns: 2, bob: 0.08 },
  ],

  hazards: [
    ink(16, 25),
    ink(40, 53),
    ink(272, 284),
  ],

  arrows: [[182.5 + M, 0, 1.5, -0.8], [188.5 + M, 0, 4.3, 0.8], [195.5 + M, 0, -4.3, -0.8], [202.5 + M, 0, 4.3, 0.8],
    [209.5 + M, 0, -4.3, -0.8], [215.5 + M, 0, 4.3, 0.8], [218 + M, 0, 0, 0]],

  crayons: [
    [31, 2.8, 0],
    [62, 3, 0],
    [120, 1, -5.5],
    [176, 0, 0],
    [226, 11, 0],
    [295, 3.2, 0],
  ],

  pickups: [
    ['weapon', 'crayon', 6, 0, 0],
    ['weapon', 'vortex', 56, 0, 0],
    ['weapon', 'unicorn', 102, 1, 5.5],
    ['weapon', 'firework', 162, 0, 0],
  ],

  sparkles: [
    { line: [[-8, 0.6, 0], [14, 0.6, 0], 8] },
    { line: [[16.5, 0.8, 0], [24.5, 0.8, 0], 6], arc: 1.5 },
    { line: [[35, 1.8, 0], [39.5, 1.8, 0], 3], arc: 1 },
    { line: [[40.5, 0.8, 0], [52.5, 0.8, 0], 8], arc: 1.5 },
    { line: [[80, 0.8, 0], [144, 0.8, 0], 20] },
    { line: [[92, 2.2, 0], [128, 2.2, 0], 3] },
    { line: [[154, 0.6, 1], [157, 0.6, 4.3], 3] },
    { line: [[160, 0.6, 3], [164, 0.6, -4.3], 4] },
    { line: [[167, 0.6, -3], [171, 0.6, 4.3], 4] },
    { line: [[174, 0.6, 3], [178, 0.6, -4.3], 4] },
    { line: [[181, 0.6, -3], [184.5, 0.6, 4.3], 4] },
    { line: [[198, 5, 0], [214, 8, -5], 7] },
    { line: [[218, 9, -5], [232, 11, 0], 6] },
    { line: [[238, 10, 0], [256, 4, 4], 8] },
    { line: [[262, 0.6, 0], [270, 0.6, 0], 5] },
    { line: [[272.5, 1.4, 0], [283.5, 1.4, 0], 7], arc: 1.8 },
  ],

  hearts: [[66, 0, 0], [140, 1, 5.5], [264, 0, 0]],
  checkpoints: [[-4, 0, -1.8], [54.5, 0, -1.8], [74, -0.3, -3.5], [155.5, 0, -5], [261, 0, -1.8]],

  enemies: [
    ['turret', 37.2, 1.2, 0],
    ['bat', 45, 3, 0],
    ['eraser', 58, 0, 0, { range: 3 }],
    ['bomber', 66, 6, 0],
    ['bat', 100, 2.5, 0],
    ['plane', 118, 3, 0],
    ['bat', 136, 2.5, -2],
    ['eraser', 169, 0, 0, { range: 2 }],
    ['bat', 183, 1.5, 0],
    ['plane', 212, 8, 3],
    ['bomber', 240, 10, -3],
    ['turret', 290.2, 1.2, 0],
    ['bomber', 300, 6, 0],
  ],

  props: [
    ['crayonBox', 2, 0, -2.3, 1.2, 0.3], ['lamp', 14, 0, -2.4, 1], ['spool', 27, 0, -2.3, 1.1], ['crayonBox', 66, 0, -2.3, 1.1, -0.4],
    ['spool', 57, 0, 2.3, 0.8],
    ['crayonBox', 154, 0, 5.5, 1], ['spool', 188.5, 0, -5.5, 1],
    ['lamp', 262, 0, -2.4, 1], ['crayonBox', 287, 0, -2.3, 1.2], ['spool', 300, 0, -2.3, 1], ['lamp', 304, 0, -2.4, 1],
  ],

  exit: [302, 0, 0, Math.PI],
};
