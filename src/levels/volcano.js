// World 8 — Sketchbook Volcano: lava, eruptions, and a run for your life.
// Side scroller up the volcano's flank over lava pits (the ground bubbles in a glowing ring, then
// a column of lava shoots up: time your dash), riding the hot vents → the crater at the top
// (diorama view), with its bubbling lava pool → the volcano erupts: a chase run back down the
// mountain with a LAVA FLOW pouring after you → over the shoulder across the lava lake at the
// bottom on drifting rafts of cooled rock → side scroller home.
// Lava stings and bounces you back out; hot vents lift you even without holding jump.
import { ground, ledge, block, pen, mover, ramp } from './kit.js';

const lava = (x0, x1, z0 = -3, z1 = 3, y1 = -0.35, y0 = -3) => ({ b: [x0, y0, z0, x1, y1, z1], kind: 'lava' });
const puddle = (x0, x1, z0, z1, y = 0) => ({ b: [x0, y - 0.3, z0, x1, y + 0.02, z1], kind: 'lava' });
const vent = (x0, x1, top, z0 = -2, z1 = 2, y0 = 0) => ({ b: [x0, y0, z0, x1, top, z1], kind: 'updraft', strength: 30, cap: 9 });
const boost = (x0, x1, z0 = -2, z1 = 2) => ({ b: [x0, 0, z0, x1, 1.5, z1], kind: 'boost', dir: 0 });
const erupt = (x, z, offset, y = 0, period = 4, h = 6, r = 1.2) => ({ kind: 'eruption', x, y, z, r, h, period, offset });
const L = -12; // the foot of the volcano, where the lava lake is
// A raft of cooled lava rock drifting back and forth across the lake.
const raft = (x, speed, flip) => ({ path: flip ? [[x, L + 0.1, 9], [x, L + 0.1, -9]] : [[x, L + 0.1, -9], [x, L + 0.1, 9]], size: [3.6, 3.6], model: 'rockraft', speed, loop: 'pingpong', pause: 0.5, bob: 0.06 });
const C = -96; // the crater, moved along from where it used to be
const H = 62;  // home, moved along

export default {
  id: 'volcano',
  name: 'Sketchbook Volcano',
  icon: '🌋',
  intro: 'Dodge the eruptions, then outrun the lava flow!',
  theme: 'volcano',
  music: 'canyon',
  song: 'volcano',
  ambience: 'volcano',
  seed: 77,
  spawn: [-6, 0.2, 0],
  center: [160, -6, 0],
  span: 380,
  waterY: -16,

  zones: [
    { b: [-12, -20, -7, 92, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [92, -20, -16, 140, 40, 16], view: 'iso' },
    { b: [140, -20, -8, 230, 40, 8], view: 'chase' },
    { b: [230, -30, -14, 298, 30, 14], view: 'shoulder' },
    { b: [298, -30, -7, 350, 30, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // Up the flank: hop the lava pits.
    ground(-8, 14),
    ground(18, 30),
    ledge(22, 26, 2.8),
    mover(32, 1, -1.6, 35.5, 1.6, 'y', 1, 1.0),
    ground(38, 54),
    block(40.5, 0, -1.6, 42.5, 1.1, 1.6, 'stone'),
    ledge(47, 52, 7),
    ground(59, 92),
    block(68, 0, -1.6, 70, 1.1, 1.6, 'stone'),

    // The crater: a rocky ring around a bubbling lava pool.
    ground(188 + C, 206 + C, -15, 15),
    ground(220 + C, 236 + C, -15, 15),
    ground(206 + C, 220 + C, -15, -6),
    ground(206 + C, 220 + C, 6, 15),
    ...pen(188 + C, -15, 236 + C, 15, 1, 'rail', [['w', -4.5, 4.5], ['e', -3, 3]]),
    block(207.6 + C, -3, -1, 209.4 + C, 0.3, 1, 'stone'),
    block(211 + C, -3, -1.5, 214 + C, 0.6, 1.5, 'stone'),
    block(215.5 + C, 6, -1.5, 218.5 + C, 6.6, 1.5, 'wood'),
    block(226 + C, 0, 9, 232 + C, 4.5, 14.7, 'stone'),
    block(196 + C, 0, -12, 201 + C, 1.2, -8, 'stone'),

    // Down the mountain, the lava flow behind you.
    ground(140, 148, -4.5, 4.5, 0, 'path'),
    ramp(148, 172, -4.5, 4.5, 0, -6, 'path'),
    ground(172, 186, -4.5, 4.5, -6, 'path'),
    ramp(186, 210, -4.5, 4.5, -6, L, 'path'),
    ground(210, 232, -4.5, 4.5, L, 'path'),
    { b: [140, -14, -4.9, 232, 4, -4.5], invisible: true }, { b: [140, -14, 4.5, 232, 4, 4.9], invisible: true },
    block(179, -6, -4.2, 181, -4.8, -0.8, 'stone'), block(196, L + 3.3, 1, 198, L + 5, 4.2, 'stone'), block(218, L, -1.2, 220, L + 1.2, 1.2, 'stone'),

    // The lava lake at the foot: shores, a rock island in the middle.
    ground(230, 240, -13, 13, L),
    ground(290, 298, -13, 13, L),
    block(262, L - 3, -2, 266, L + 1.2, 2, 'stone'),

    // Home: ride a vent up the hot rock, then down to the house.
    ground(236 + H, 246 + H, -3, 3, L),
    block(250 + H, L - 5, -2.5, 256 + H, L + 3, 2.5, 'stone'),
    ground(259 + H, 284 + H, -3, 3, L),
    ledge(262 + H, 266 + H, L + 3.2),
  ],

  hazards: [
    lava(14, 18),
    lava(30, 38),
    lava(54, 59),
    lava(206 + C, 220 + C, -6, 6),
    lava(240, 290, -13, 13, L - 0.35, L - 3),
    lava(246 + H, 250 + H, -3, 3, L - 0.35, L - 3),
    lava(256 + H, 259 + H, -3, 3, L - 0.35, L - 3),
  ],

  traps: [
    // Eruptions on the flank, in the crater, down the mountain road and on the lake.
    erupt(26.5, 0, 0), erupt(62, 0, 1.4), erupt(78, 0, 2.6, 0, 3.6),
    erupt(99, 8, 0.8, 0, 4.4, 7), erupt(128, -8, 2.2, 0, 4.4, 7),
    erupt(160, -2, 1.1, -3, 3.4, 5), erupt(176, 2, 0.3, -6, 3.4, 5), erupt(200, -1.5, 1.8, -9.5, 3.4, 5), erupt(224, 2, 0.9, L, 3.4, 5),
    erupt(252, 6, 1.2, L, 4, 6), erupt(276, -6, 2.6, L, 4, 6),
  ],

  fields: [
    vent(44, 47, 7.5),
    boost(49.5, 54),
    vent(211 + C, 214 + C, 7.5, -1.5, 1.5, 0.6),
    vent(222 + C, 225.5 + C, 5.5, 10, 13.5),
    vent(246 + H, 250 + H, L + 3.8, -2, 2, L - 3),
  ],

  // The volcano erupts: the lava flow pours down the mountain after you.
  chasers: [{ trigger: 143, from: 128, to: 226, speed: 7.6, y: 0, z0: -4, z1: 4, colors: ['#ff6a1a', '#ffb400', '#ff3b1f', '#8a2a1a'], shout: 'THE VOLCANO! RUN!', phew: 'Phew! You outran the lava!' }],

  rides: [
    raft(245, 2.4), raft(251, 3, true), raft(257, 2.2), raft(270, 2.8, true), raft(276, 2.4), raft(283, 3.2, true),
  ],

  crayons: [
    [24, 2.8, 0],
    [49.5, 7, 0],
    [217 + C, 6.6, 0],
    [180, -4.8, -2.5],
    [264, L + 1.2, 0],
    [264 + H, L + 3.2, 0],
  ],

  pickups: [
    ['weapon', 'melon', 6, 0, 0],
    ['weapon', 'piano', 194 + C, 0, 5],
  ],

  sparkles: [
    { line: [[-4, 0.6, 0], [12, 0.6, 0], 7] },
    { line: [[13.5, 0.8, 0], [18.5, 0.8, 0], 4], arc: 2 },
    { line: [[29.5, 0.8, 0], [32.5, 1.8, 0], 2], arc: 1 },
    { line: [[35.5, 1.8, 0], [38.5, 0.8, 0], 2], arc: 1 },
    { line: [[45.5, 1.5, 0], [45.5, 6.5, 0], 4] },
    { line: [[54.5, 1, 0], [58.5, 1, 0], 3], arc: 2 },
    { line: [[64, 0.6, 0], [90, 0.6, 0], 10] },
    { line: [[95, 0.6, 0], [104, 0.6, 0], 5] },
    { line: [[212.5 + C, 1.5, 0], [212.5 + C, 6, 0], 3] },
    { line: [[142, 0.6, 0], [228, L + 0.6, 0], 30] },
    { line: [[242, L + 0.8, 0], [288, L + 0.8, 0], 14] },
    { line: [[300, L + 0.6, 0], [308, L + 0.6, 0], 4] },
    { line: [[248 + H, L + 1, 0], [248 + H, L + 4, 0], 3] },
  ],

  hearts: [[70, 1.1, 0], [230 + C, 4.5, 12], [212, L, -3], [292, L, 3]],
  checkpoints: [[-4, 0, -1.8], [60, 0, -1.8], [94, 0, 0], [142, 0, -3], [232, L, -6], [300, L, -1.8]],

  enemies: [
    ['ember', 22, 0, 0, { range: 2 }],
    ['bomber', 36, 9, 0],
    ['ember', 64, 0, 0, { range: 3 }],
    ['bat', 84, 5, 0],
    ['ember', 104, 0, -9, { range: 3 }],
    ['bomber', 116, 10, 4],
    ['ember', 131, 0, 8, { range: 3 }],
    ['bomber', 262, L + 9, 0],
    ['ember', 294, L, 0, { range: 2 }],
    ['ember', 324, L, 0, { range: 2 }],
    ['bat', 334, L + 5, 0],
  ],

  signs: [
    { x: 234, y: L, z: -8, w: 6.5, h: 2.4, lift: 1.4, yaw: -Math.PI / 2, text: 'LAVA LAKE', sub: 'hop the rock rafts', bg: ['#ff6a1a', '#8a2a1a'], lights: false },
  ],

  props: [
    ['volcanoRock', 4, 0, -2.4, 1.2], ['charredTree', 20, 0, -2.4, 1.1], ['volcanoRock', 42, 0, 2.4, 1], ['charredTree', 66, 0, -2.4, 1.2],
    ['volcanoRock', 86, 0, -2.4, 1.3], ['charredTree', 74, 0, 2.4, 1],
    ['volcanoRock', 196 + C, 1.2, -10, 1.4], ['charredTree', 230 + C, 0, -12, 1.4], ['volcanoRock', 192 + C, 0, 12, 1.4],
    ['charredTree', 150, -1, -6, 1.3], ['volcanoRock', 168, -5, 6, 1.4], ['charredTree', 190, -7, -6, 1.2], ['volcanoRock', 214, L, 6, 1.4],
    ['volcanoRock', 234, L, 10, 1.4], ['charredTree', 294, L, -10, 1.3], ['volcanoRock', 264, L + 1.2, -1.2, 0.8],
    ['charredTree', 302, L, -2.4, 1.2], ['volcanoRock', 320, L, 2.4, 1.1], ['volcanoRock', 342, L, -2.4, 1.2],
  ],

  exit: [338, L, 0, Math.PI],
};
