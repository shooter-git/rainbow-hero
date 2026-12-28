// World 12 — Cosmic Crayon Core: the last page, out among the planets, where the Eraser Moon wants
// the whole book rubbed out. Floaty low gravity all the way.
// Side scroller along the Crayon Road: a giant crayon draws the rainbow road just ahead of you,
// and a giant eraser comes scrubbing along behind, rubbing it out again — keep running! →
// top-down wormhole islands: little asteroids with swirling portals in matching colours; find the
// way across → a sky ride through the asteroid belt, flying through the glowing hoops → the core:
// the Eraser Moon's arena (diorama view) → the gate opens and it's home.
import { ground, ledge, block, pillar, pen, stairs } from './kit.js';

const floor = (...a) => ({ ...ground(...a), noScatter: true });
const ROAD = ['#ff5e5e', '#ffa53a', '#ffe14d', '#62d66b', '#4aa8ff', '#b76ef0'];
// A stretch of crayon road, drawn in as you come to it.
const road = (x0, x1, top, i) => ({ b: [x0, top - 0.5, -1.6, x1, top, 1.6], color: ROAD[i % ROAD.length] });

export default {
  id: 'cosmic',
  name: 'Cosmic Crayon Core',
  icon: '🪐',
  intro: 'Outrun the eraser, hop through the wormholes and stop the Eraser Moon!',
  theme: 'cosmos',
  music: 'space',
  song: 'cosmic',
  ambience: 'space',
  gravity: 0.64,
  seed: 121,
  spawn: [-4, 0.2, 0],
  center: [150, 0, 0],
  span: 340,
  waterY: -9,
  space: true,
  killY: -14,

  zones: [
    { b: [-12, -20, -7, 92, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [92, -20, -18, 150, 40, 18], view: 'top' },
    { b: [150, -4, -12, 222, 30, 12], view: 'rail' },
    { b: [222, -20, -17, 270, 40, 17], view: 'iso', gateAt: [224, 0], priority: 1 },
    { b: [270, -20, -7, 306, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The launch pad at the start of the Crayon Road, and the big asteroid at its end.
    ground(-10, 8, -3, 3, 0, 'stone'),
    ledge(43, 47, 4.8), // a little floating rock over the road
    ground(78, 92, -4, 4, 0, 'stone'),
    pillar(86, 0, 0.9, 2.4, 'path', -5),

    // The wormhole islands (too far apart to jump: take the portals).
    floor(92, 104, -6, 6, 0, 'stone'),
    floor(116, 124, -17, -9, 0, 'path'),   // red: a crayon
    floor(116, 124, 9, 17, 0, 'path'),     // yellow: on to green
    floor(136, 150, -6, 6, 0, 'stone'),    // the way on
    floor(136, 146, 12, 18, 0, 'grass'),   // purple: a heart and a way back
    block(120, 0, -16, 123, 1.2, -13, 'wood'),

    // The core: the Eraser Moon's arena.
    ground(222, 270, -16, 16, 0, 'stone'),
    ...pen(222, -16, 270, 16, 1.1, 'rail', [['w', -3.2, 3.2], ['e', -3.2, 3.2]]),

    // Home.
    ground(270, 306),
    ledge(283, 288, 5.2),
    block(290, 0, -1.8, 293, 1.2, 1.8, 'wood'),
    ...stairs(296, -1.8, 1.8, 1, 2, 0.8, 'stone'),
  ],

  // The Crayon Road, stretch by stretch, up and down across the gap to the big asteroid.
  roads: [
    road(8, 18, 0, 0), road(20.5, 28, 1.2, 1), road(30.5, 36, 2.6, 2), road(38.5, 48, 1.4, 3),
    road(50.5, 56, 3, 4), road(58.5, 66, 1.8, 5), road(68.5, 78, 0.6, 6),
  ],

  // Here comes the eraser, rubbing the road out behind you!
  chasers: [{ trigger: 10, from: 1.5, to: 76, speed: 5.6, keep: 8, y: 0, z0: -1.6, z1: 1.6, model: 'eraser', scale: 3.2, erases: true,
    colors: ['#ff9fc0', '#ffd6e4', '#ffffff'], shout: 'THE ERASER IS COMING! RUN!', phew: 'Phew! The eraser ran out of road!' }],

  portals: [
    { a: [101, 0, -3.5], b: [120, 0, -11], color: '#ff5e5e' },
    { a: [101, 0, 3.5], b: [118, 0, 12], color: '#ffe14d' },
    { a: [122, 0, 15], b: [139, 0, 0], color: '#62d66b' },
    { a: [95, 0, 4], b: [141, 0, 15], color: '#b76ef0' },
  ],

  // Rings to fly through on the way to the core.
  hoops: [
    { x: 160, y: 3.5, z: 0 }, { x: 171, y: 6.5, z: -4, color: '#ff8fc8' }, { x: 182, y: 9, z: 1, color: '#7fe3f5' },
    { x: 194, y: 7, z: 5, color: '#62d66b' }, { x: 206, y: 4.5, z: 0, color: '#ffa53a' },
  ],

  fields: [
    // A star-dust updraft near home.
    { b: [281, 0, -2, 283, 7.5, 2], kind: 'updraft' },
  ],

  gates: [{ id: 'arena', b: [269.4, 0, -3.2, 270.3, 3.2, 3.2] }],
  boss: { type: 'moon', x: 246, y: 0, z: 0, radius: 13, opens: 'arena' },

  crayons: [
    [45, 4.8, 0],
    [86, 2.4, 0],
    [121.5, 1.2, -14.5],
    [182, 9, 1],
    [226, 0, -13],
    [285.5, 5.2, 0],
  ],

  sparkles: [
    { line: [[-6, 0.4, 0], [6, 0.4, 0], 6] },
    { line: [[9, 0.6, 0], [17, 0.6, 0], 5] },
    { line: [[18.5, 1.6, 0], [20.5, 2, 0], 2], arc: 1.5 },
    { line: [[21.5, 1.8, 0], [27, 1.8, 0], 4] },
    { line: [[31.5, 3.2, 0], [35, 3.2, 0], 3] },
    { line: [[39.5, 2, 0], [47, 2, 0], 5] },
    { line: [[51.5, 3.6, 0], [55, 3.6, 0], 3] },
    { line: [[59.5, 2.4, 0], [65, 2.4, 0], 4] },
    { line: [[69.5, 1.2, 0], [77, 1.2, 0], 5] },
    { line: [[80, 0.6, 0], [84, 0.6, 0], 3] },
    { line: [[94, 0.6, 0], [99, 0.6, 0], 3] },
    { line: [[117.5, 0.6, -10], [117.5, 0.6, -16], 3] },
    { line: [[138, 0.6, -4], [148, 0.6, 0], 5] },
    { line: [[152, 2, 0], [158, 3.5, 0], 3] },
    { line: [[162, 4, 0], [169, 6.5, -4], 4] },
    { line: [[173, 7, -3], [180, 9, 1], 4] },
    { line: [[184, 8.8, 2], [192, 7, 5], 4] },
    { line: [[196, 6.5, 4], [204, 4.5, 0], 4] },
    { line: [[208, 4, 0], [220, 1.5, 0], 5] },
    { line: [[272, 0.4, 0], [279, 0.4, 0], 4] },
    { line: [[282, 2, 0], [282, 6.5, 0], 3] },
  ],

  hearts: [[143, 0, 16], [226, 0, 12], [266, 0, -12], [276, 0, 0]],
  checkpoints: [[-6, 0, -1.8], [80, 0, -2.5], [94, 0, -4], [138, 0, -4], [226, 0, -6], [273, 0, -1.8]],

  enemies: [
    ['bee', 83, 3, 0],
    ['crab', 96, 0, -3, { range: 2 }],
    ['jelly', 142, 1.5, -3],
    ['bat', 166, 6, 2],
    ['ghost', 188, 8, -2],
    ['bat', 200, 6, 3],
    ['roller', 290, 1.2, 0, { range: 1 }],
    ['bee', 300, 3, 0],
  ],

  pickups: [['weapon', 'paint', 2, 0, 0], ['weapon', 'unicorn', 97, 0, 0], ['weapon', 'meteor', 227, 0, 5], ['weapon', 'disco', 227, 0, -5], ['shield', 140, 0, 4]],

  signs: [
    { x: 97, y: 0, z: -5.8, w: 6, h: 2, lift: 1.2, yaw: 0, text: 'WORMHOLES', sub: 'step in a swirl!', bg: ['#b76ef0', '#40287a'], lights: false },
  ],

  props: [
    // Planets and crystals all around.
    ['planet', 12, 12, -26, 3], ['planet', 40, 16, -32, 6], ['planet', 66, 9, -22, 2.4], ['crystals', 4, 0, -2.4, 1],
    ['moonRock', 82, 0, -3, 1.1], ['crystals', 90, 0, 3, 1.1],
    ['crystals', 93.5, 0, -5, 1.2], ['moonRock', 103, 0, 5, 1], ['crystals', 148.5, 0, -5, 1.2], ['moonRock', 136.8, 0, 5.2, 1],
    ['crystals', 117, 0, 16, 1], ['crystals', 145, 0, 17, 1.1], ['planet', 128, 14, 0, 3],
    // The asteroid belt.
    ['moonRock', 164, 1, -6, 2.2], ['moonRock', 176, 12, 5, 2.6], ['moonRock', 188, 3, -7, 2], ['moonRock', 200, 11, -4, 2.4],
    ['moonRock', 211, 8, 6, 2], ['planet', 180, 20, -24, 5], ['planet', 204, -6, 20, 4],
    // The glowing core behind the arena.
    ['planet', 246, 30, -60, 16], ['crystals', 225, 0, 14, 1.5], ['crystals', 267, 0, -14, 1.6], ['crystals', 225, 0, -14, 1.3],
    ['crystals', 267, 0, 14, 1.4], ['moonRock', 236, 0, -14.5, 1.2], ['moonRock', 258, 0, 14.5, 1.2],
    ['planet', 290, 15, -24, 3.5], ['crystals', 299, 0, -2.4, 1.2], ['moonRock', 304, 0, -2.4, 1.1],
  ],

  exit: [302, 0, 0, Math.PI],
};
