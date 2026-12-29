// World 7 — Jellyfish Lagoon: floaty low gravity, bubbles and bouncy jellyfish.
// Side scroller along the beach and the docks: bubble columns lift you, and glowing jellyfish
// bobbing over the gaps are trampolines (a slip into the water is a bounce, not a splash) →
// over the shoulder riding a manta ray as it glides across the lagoon, under the rock arches →
// side scroller up the lighthouse and down the water slide from the top → the coral reef maze
// (top down) → spring docks home.
import { ground, ledge, block, pen, mover } from './kit.js';

const dock = (x0, x1) => block(x0, -0.3, -1.6, x1, 0.4, 1.6, 'wood');
const rock = (x0, x1, top, hz = 2.5) => block(x0, -5, -hz, x1, top, hz, 'stone');
// A bubble column: tall ones lift you high, low ones are a cushion under a gap that catches a
// fall quickly and pops you back up to dock height.
const bubbles = (x0, x1, top = 0.7, z0 = -2, z1 = 2, y0 = -4.5) => ({ b: [x0, y0, z0, x1, top, z1], kind: 'updraft', strength: top > 1 ? 28 : 60, cap: 9 });
// A glowing jellyfish bobbing up and down: land on its dome and it bounces you high. (You can come
// up through it from below, so it never pins you down in the bubbles.)
const jelly = (x, y0, bob = 1.4, speed = 0.9, z = 0, size = 2.6) => ({ path: [[x, y0, z], [x, y0 + bob, z]], size: [size, size], model: 'jellyfish', speed, loop: 'pingpong', pause: 0.3, bouncy: 13, through: true, bob: 0.05 });
// A rock arch out in the lagoon, for the manta ray to glide under.
const arch = (x, z0, z1) => [block(x - 1, -4, z0, x + 1, 3.4, z0 + 1.2, 'stone'), block(x - 1, -4, z1 - 1.2, x + 1, 3.4, z1, 'stone'), block(x - 1.2, 3.4, z0, x + 1.2, 4.4, z1, 'stone')];
const R = 28; // the reef maze and the docks home, moved along from where they used to be

export default {
  id: 'lagoon',
  name: 'Jellyfish Lagoon',
  icon: '🪼',
  intro: 'Bounce on the jellyfish, ride a manta ray and slide down the lighthouse!',
  theme: 'ocean',
  music: 'sky',
  song: 'lagoon',
  ambience: 'sea',
  seed: 69,
  gravity: 0.69,
  spawn: [-6, 0.2, 0],
  center: [150, 0, 0],
  span: 340,
  waterY: -2.5,

  zones: [
    { b: [-12, -20, -7, 72, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [72, -20, -15, 150, 40, 15], view: 'shoulder' },
    { b: [150, -20, -7, 196, 40, 7], view: 'side', lane: 0 },
    { b: [196, -20, -16, 248, 40, 16], view: 'top' },
    { b: [248, -20, -7, 302, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The beach, the docks, the rocks, a bubble column up to a high ledge.
    ground(-12, 14),
    dock(17, 27),
    ledge(23.5, 28.5, 4.5),
    rock(30.5, 37, 3),
    ledge(31, 35, 7.5),
    dock(43, 55),
    rock(62.5, 66, 3.5),
    dock(66, 72),
    // The manta ray's pier.
    dock(72, 77),

    // The lagoon: a sandy bottom, sandbars, and rock arches.
    block(70, -5, -15, 146, -4, 15, 'grass'),
    block(107, -4, 6, 117, -0.8, 11, 'grass'),
    block(126, -4, -11, 135, -0.8, -7, 'grass'),
    ...arch(99, -9.5, -2.5), ...arch(125, 1.5, 8.5),

    // The lighthouse island: ledges up to the gallery, the tower, and the water slide.
    ground(144, 196, -3, 3, 0.4, 'grass'),
    block(160, 0.4, -3.8, 166, 14, -1.3, 'cloud'),
    block(159.9, 4.5, -3.9, 166.1, 5.1, -1.2, 'rail'), block(159.9, 9, -3.9, 166.1, 9.6, -1.2, 'rail'),
    ledge(151, 154, 2.6), ledge(156, 159, 4.8), ledge(151.5, 154.5, 7), ledge(156, 159, 9.2), ledge(151.5, 154.5, 11.4), ledge(156, 158.6, 13.6),
    block(158.6, 14, -3.2, 170, 14.5, 3.2, 'wood'), // the gallery round the top
    block(161, 14.5, -3.2, 165, 17, -1.3, 'cloud'), // the lamp room
    { ramp: { axis: 'x', a0: 170, a1: 190, c0: -1.3, c1: 1.3, y0: 14.5, y1: 0.9, bottom: 0.4 }, style: 'rail' }, // the water slide

    // The coral reef (top down).
    ground(168 + R, 220 + R, -15, 15, 0, 'grass'),
    ...pen(168 + R, -15, 220 + R, 15, 0.9, 'rail', [['w', -12, 12], ['e', -3, 3]]),
    block(184 + R, 0, -15, 186 + R, 1.6, -4, 'stone'),
    block(184 + R, 0, 4, 186 + R, 1.6, 15, 'stone'),
    block(192 + R, 0, -8, 194 + R, 1.6, 8, 'stone'),
    block(200 + R, 0, -15, 202 + R, 1.6, -3, 'stone'),
    block(200 + R, 0, 3, 202 + R, 1.6, 15, 'stone'),
    block(208 + R, 0, -9, 216 + R, 1.6, -7, 'stone'),
    block(208 + R, 0, 7, 216 + R, 1.6, 9, 'stone'),
    block(211 + R, 0, -14.7, 215 + R, 3.2, -10, 'stone'),
    block(176 + R, 0, 9, 181 + R, 0.4, 13, 'wood'),

    // Home: a spring dock, the high rock and a lift back down.
    ground(220 + R, 229 + R),
    dock(231 + R, 240 + R),
    rock(243 + R, 250 + R, 4),
    mover(252 + R, 2, -1.6, 255 + R, 1.6, 'y', 1.6, 0.9),
    ground(257 + R, 274 + R),
  ],

  springs: [[24.5, 0.4, 0, 12.4], [178.5 + R, 0.4, 11, 9.7], [209 + R, 0, -12.3, 11.0], [238.5 + R, 0.4, 0, 12.4]],

  fields: [
    bubbles(12.5, 18.5),
    bubbles(27, 30.5, 8),
    bubbles(37, 44.5),
    bubbles(53.5, 63.5),
    bubbles(227.5 + R, 232.5 + R),
    bubbles(240 + R, 243 + R, 4.6),
    bubbles(250 + R, 258.5 + R),
    // The lagoon: swim if you fall off the manta ray (it floats you).
    { b: [77, -4, -15, 144, -0.2, 15], kind: 'water', color: '#2f9fd8' },
    // The water slide.
    { b: [170, 0.4, -1.3, 190, 15, 1.3], kind: 'slide', dir: 0, strength: 14 },
  ],

  rides: [
    // Glowing jellyfish over the gaps: bounce on their domes.
    jelly(40.8, 0.3, 1.2, 0.8), jelly(58.5, 0.4, 1.6, 0.9),
    // The manta ray, gliding across the lagoon.
    { path: [[79, 0.3, 0], [92, 0.3, -6], [106, 0.3, -6], [118, 0.3, 4], [132, 0.3, 5], [144, 0.3, 0]], size: [4.2, 3.6], model: 'manta', speed: 4.2, start: 'step', returns: 3, oneWay: true, bob: 0.1 },
  ],

  crayons: [
    [26, 4.5, 0],
    [33, 7.5, 0],
    [112, -0.8, 8.5],
    [166, 14.5, 0],
    [213 + R, 3.2, -12],
    [248.5 + R, 4, 0],
  ],

  pickups: [
    ['weapon', 'firework', 6, 0, 0],
    ['weapon', 'paint', 180 + R, 0, 4],
  ],

  sparkles: [
    { line: [[-6, 0.6, 0], [10, 0.6, 0], 7] },
    { line: [[14.5, 1, 0], [17, 1.3, 0], 2], arc: 1 },
    { line: [[24.5, 2.5, 0], [24.5, 4.5, 0], 2] },
    { line: [[28.8, 2, 0], [28.8, 7.5, 0], 4] },
    { line: [[40.8, 3, 0], [40.8, 6, 0], 3] },
    { line: [[45, 0.9, 0], [54, 0.9, 0], 5] },
    { line: [[58.5, 3.5, 0], [58.5, 7, 0], 3] },
    { line: [[80, 1.5, 0], [143, 1.5, 0], 20] },
    { line: [[152.5, 3.2, 0], [157.5, 14, 0], 7], arc: 1 },
    { line: [[171, 14.5, 0], [189, 1.8, 0], 10] },
    { line: [[178 + R, 0.6, 0], [190 + R, 0.6, 0], 6] },
    { line: [[190 + R, 0.6, 11], [198 + R, 0.6, 11], 4] },
    { line: [[203 + R, 0.6, 0], [208 + R, 0.6, 0], 3] },
    { line: [[209 + R, 2, -12.3], [211.5 + R, 4, -12.3], 2] },
    { line: [[222 + R, 0.6, 0], [229 + R, 0.6, 0], 4] },
    { line: [[238.5 + R, 2.5, 0], [243 + R, 6.5, 0], 4], arc: 1 },
    { line: [[251 + R, 4.5, 0], [256 + R, 1, 0], 3], arc: 1 },
  ],

  hearts: [[53, 0.4, 0], [130, -0.8, -9], [214 + R, 0, 12], [260 + R, 0, 0]],
  checkpoints: [[-4, 0, -1.8], [45, 0.4, -1.2], [74, 0.4, -1.2], [148, 0.4, -1.8], [178 + R, 0, -6], [222 + R, 0, -1.8]],

  enemies: [
    ['crab', 21, 0.4, 0, { range: 3 }],
    ['turret', 35, 3, 0],
    ['jelly', 48, 3, 0],
    ['squid', 64, 5.5, 0],
    ['jelly', 96, 2.5, -4],
    ['jelly', 122, 2.5, 4],
    ['squid', 138, 3, 0],
    ['crab', 176, 0.4, 0, { range: 3 }],
    ['bat', 156, 12, 0],
    ['crab', 189 + R, 0, 10, { range: 3 }],
    ['crab', 197 + R, 0, -11, { range: 3 }],
    ['hopper', 205 + R, 0, 6],
    ['squid', 204 + R, 2.5, -4],
    ['crab', 234 + R, 0.4, 0, { range: 2 }],
    ['bat', 246 + R, 7, 0],
    ['jelly', 262 + R, 3, 0],
  ],

  critters: [
    { model: 'gull', x: 40, y: 12, z: -8, anim: 'circle', radius: 14, speed: 0.4 },
    { model: 'fish', x: 104, y: -2.2, z: 2, anim: 'swim', radius: 6, speed: 1 },
    { model: 'fish', x: 128, y: -2.5, z: -2, anim: 'swim', radius: 5, speed: -1.2 },
    { model: 'whale', x: 110, y: -2.5, z: -40, anim: 'breach', scale: 1.2, yaw: 0.4 },
    { model: 'gull', x: 163, y: 18, z: -2, anim: 'circle', radius: 6, speed: 0.6, scale: 0.8 },
  ],

  props: [
    ['palm', 3, 0, -2.3, 1.1], ['shell', 9, 0, 2.2, 1],
    ['coral', 31.5, 3, -1.8, 1], ['seaweed', 64, 3.5, -1.8, 1], ['shell', 70, 0.4, -1.4, 1.2],
    ['palm', 110, -0.8, 8, 1.2], ['palm', 114.5, -0.8, 7.5, 1], ['shell', 112, -0.8, 10, 1.2],
    ['palm', 130, -0.8, -8.5, 1.2], ['coral', 133, -0.8, -9.5, 1],
    ['lantern', 163, 17, -2.2, 2.2], ['palm', 147, 0.4, -2.3, 1.2], ['shell', 180, 0.4, 2.2, 1.2], ['palm', 193, 0.4, -2.3, 1.1],
    ['coral', 185 + R, 1.6, -10, 1.2], ['seaweed', 185 + R, 1.6, 9, 1.1], ['coral', 193 + R, 1.6, 0, 1.3], ['seaweed', 193 + R, 1.6, -5, 1],
    ['coral', 201 + R, 1.6, 9, 1.1], ['coral', 201 + R, 1.6, -9, 1.2], ['seaweed', 212 + R, 1.6, 8, 1], ['shell', 212 + R, 1.6, -8, 1],
    ['coral', 172 + R, 0, -12, 1.4], ['seaweed', 190 + R, 0, -13, 1.2], ['shell', 196 + R, 0, 5, 1], ['coral', 218 + R, 0, 12, 1.2],
    ['palm', 224 + R, 0, -2.3, 1.2], ['lighthouse', 247 + R, -2.5, -18, 2], ['shell', 246 + R, 4, -1.8, 1], ['palm', 272 + R, 0, -2.3, 1.1],
  ],

  exit: [266 + R, 0, 0, Math.PI],
};
