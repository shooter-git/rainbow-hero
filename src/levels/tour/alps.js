// Swiss Alps Railway.
// Side scroller through a Swiss village (cowbells clanking) and up the mountain in a red cable
// car → over the shoulder across the snowy summit, with snowmen lobbing snowballs and an icy
// pond → first person riding a mine cart down through the inside of the mountain, like a roller
// coaster → out onto the snow, where an AVALANCHE comes down behind you: run, belly-slide and jump
// all the way down to the village at the bottom and the house.
import { ground, block, ledge, ramp } from '../kit.js';

const S = 22; // the summit

export default {
  id: 'alps',
  tour: true,
  name: 'Swiss Alps Railway',
  icon: '🏔️',
  intro: 'Cable car up, mine cart through, and outrun the avalanche down!',
  theme: 'alps',
  song: 'alps',
  ambience: 'alps',
  music: 'winter',
  seed: 606,
  spawn: [-8, 0, 0],
  center: [110, 10, 0],
  span: 340,
  waterY: -0.3, // (the backdrop is alpine meadow, just below the fields)

  zones: [
    { b: [-14, -10, -8, 71, 45, 8], view: 'side', lane: 0, gate: false },
    { b: [71, 10, -15, 110, 45, 15], view: 'shoulder' },
    { b: [110, 10, -4, 150, 45, 4], view: 'first' },
    { b: [150, -10, -8, 232, 45, 8], view: 'side', lane: 0 },
  ],

  platforms: [
    // The village and the valley station.
    ground(-12, 71, -18, 3, 0, 'grass'), // the valley, with the village and the cows behind
    block(6, 0, -1.6, 12, 2, 1.6, 'wood'), block(8, 2, -1.6, 12, 3.2, 1.6, 'wood'), // a woodpile
    block(18, 0, -2.5, 20.6, 1.2, 2.5, 'wood'), // the boarding platform
    // The mountain: a sheer cliff with the summit on top.
    block(71, 0, -15, 110, S, 15, 'stone'),
    { ...block(71, S - 0.3, -15, 110, S, 15, 'ice'), noScatter: true },
    block(82, S, 8, 86, S + 2.4, 12, 'stone'), // a rocky outcrop
    block(100, S, -15, 108, S + 5, -2.5, 'stone'), block(100, S, 2.5, 108, S + 5, 15, 'stone'), // the mine entrance
    block(100, S + 5, -15, 108, S + 6, 15, 'stone'),
    // Inside the mountain: the mine tunnel. The cart runs on rails; the floor follows below.
    { ...ground(108, 124, -2.5, 2.5, S, 'path'), noScatter: true },
    ramp(124, 130, -2.5, 2.5, S, 19.5, 'path'),
    { ...ground(130, 136, -2.5, 2.5, 19.5, 'path'), noScatter: true },
    ramp(136, 142, -2.5, 2.5, 19.5, 18.5, 'path'),
    ramp(142, 150, -2.5, 2.5, 18.5, 18, 'path'),
    block(108, 14, -15, 150, 27, -2.5, 'stone'), block(108, 14, 2.5, 150, 27, 15, 'stone'),
    block(108, 26, -2.5, 150, 27, 2.5, 'stone'), block(110, 0, -15, 150, 14, 15, 'stone'),
    // Down the mountain with the avalanche behind.
    // The mountainside behind the run down, stepping down to the village.
    block(150, -1, -16, 160, 17.4, -3.2, 'stone'), block(160, -1, -16, 172, 12.4, -3.2, 'stone'),
    block(172, -1, -16, 186, 10.4, -3.2, 'stone'), block(186, -1, -16, 199, 5.4, -3.2, 'stone'),
    ground(150, 156, -3, 3, 18, 'ice'),
    ramp(156, 170, -3, 3, 18, 12, 'ice'),
    ground(172, 183, -3, 3, 11, 'grass'),
    block(177.5, 11, -1.5, 178.3, 11.8, 1.5, 'wood'), // a fallen log
    ramp(183, 197, -3, 3, 11, 5, 'ice'),
    ground(197, 199, -3, 3, 5, 'ice'),
    ledge(201, 204, 5.4),
    ground(206, 232, -18, 3, 3, 'grass'),
    block(213, 3, -1.6, 217, 5.2, 1.6, 'wood'),
  ],

  fields: [
    // The icy pond on the summit.
    { b: [88, S - 0.1, -12, 98, S + 0.6, -2], kind: 'slick' },
    // Belly slides down the snow slopes.
    { b: [156, 11.5, -3, 170, 19, 3], kind: 'slide', dir: 0, strength: 13 },
    { b: [183, 4.5, -3, 197, 12, 3], kind: 'slide', dir: 0, strength: 13 },
  ],

  rides: [
    { path: [[22, 1.2, 0], [69.5, S + 0.2, 0]], size: [3, 2.4], model: 'cablecar', track: 'cable', speed: 3.6, start: 'step', returns: 3 },
    { path: [[111.5, S + 0.9, 0], [124, S + 0.9, 0], [130, 20.4, 0], [136, 20.4, 0], [142, 19.4, 0], [151, 18.9, 0]], size: [2.4, 1.8], model: 'minecart', track: 'rails', speed: 5.5, start: 'step', returns: 2 },
  ],

  chasers: [{ trigger: 153, from: 141, to: 208, speed: 8.4, y: 18, z0: -3, z1: 3 }],

  crayons: [
    [10, 3.2, 0],
    [84, S + 2.4, 10],
    [96.5, S, -10.5],
    [133, 19.5, 0],
    [180, 11, 0],
    [215, 5.2, 0],
  ],

  sparkles: [
    { line: [[-8, 0.6, 0], [4, 0.6, 0], 5] },
    { line: [[24, 3.6, 0], [66, 22.6, 0], 14] },
    { line: [[74, S + 0.6, 0], [98, S + 0.6, 0], 8] },
    { line: [[113, S + 2, 0], [147, 20, 0], 12] },
    { line: [[157, 18, 0], [169, 13, 0], 5] },
    { line: [[170, 13.4, 0], [173, 12.4, 0], 2], arc: 1.5 },
    { line: [[184, 11.6, 0], [196, 6.6, 0], 5] },
    { line: [[198.5, 7, 0], [205.5, 5.5, 0], 4], arc: 1.5 },
    { line: [[208, 3.6, 0], [212, 3.6, 0], 3] },
  ],

  hearts: [[11, 3.2, 0], [80, S, -10], [175, 11, 0]],
  checkpoints: [[-6, 0, -1.8], [74, S, 0], [109, S, 0], [152, 18, -1.8], [208, 3, -1.8]],

  enemies: [
    ['blob', 2, 0, 0, { range: 2 }],
    ['hopper', 14, 0, 0, { range: 1.5 }],
    ['crow', 34, 12, 0],
    ['crow', 52, 17, 0],
    ['snowman', 86, S, -2],
    ['snowman', 94, S, 8],
    ['blob', 90, S, 4, { range: 3 }],
    ['blob', 220, 3, 0, { range: 2 }],
  ],

  critters: [
    { model: 'cow', x: -4, y: 0, z: -5, anim: 'graze', scale: 1, yaw: 0.3 },
    { model: 'cow', x: 30, y: 0, z: -6, anim: 'graze', scale: 1, yaw: 2.8 },
    { model: 'cow', x: 44, y: 0, z: -5.5, anim: 'graze', scale: 0.9, yaw: 0.6 },
    { model: 'gull', x: 45, y: 16, z: -6, anim: 'circle', radius: 10, speed: 0.4 },
    { model: 'cow', x: 222, y: 3, z: -5, anim: 'graze', scale: 1, yaw: 2.2 },
    { model: 'cow', x: 212, y: 3, z: -5.5, anim: 'graze', scale: 0.9, yaw: 0.4 },
  ],

  signs: [
    { x: 16, y: 0, z: -3.6, w: 6, h: 2.6, lift: 1.4, text: 'SEILBAHN', sub: 'cable car to the top', bg: ['#e8453c', '#a82a22'] },
    { x: 99, y: S, z: -7, w: 6, h: 2.6, lift: 1, yaw: -Math.PI / 2, text: 'MINE', sub: 'hop in a cart!', bg: ['#6b3a22', '#3a2a1a'] },
  ],

  props: [
    // Snowy peaks all along the skyline.
    ...[[-10, -70, 1.6], [25, -95, 2.4], [60, -75, 1.8], [95, -100, 2.8], [130, -80, 2], [165, -95, 2.5], [200, -72, 1.7], [235, -90, 2.2]].map(([x, z, k], i) => ['alpPeak', x, -0.3, z, k, i * 1.1]),
    ['chalet', -8, 0, -8, 1.2, 0], ['chalet', 2, 0, -9, 1.1, 0.2], ['swissFlag', 14, 0, -3.5, 1], ['chalet', 26, 0, -9, 1.2, -0.2],
    ['snowyPine', 40, 0, -9, 1.6], ['snowyPine', 56, 0, -10, 1.8], ['pine', 48, 0, -7, 1.4],
    ['swissFlag', 74, S, 6, 1.2], ['chalet', 78, S, -12, 1.2, 0.3], ['snowyPine', 104, S, 13, 1.4],
    ['crystals', 118, S, -2.2, 0.8], ['lantern', 126, 21, 2.2, 0.8], ['crystals', 138, 19.5, 2.2, 0.8], ['lantern', 146, 18.2, -2.2, 0.8],
    ['snowyPine', 155, 17.4, -6, 1.4], ['snowyPine', 166, 12.4, -8, 1.5], ['snowyPine', 180, 10.4, -6, 1.6], ['snowyPine', 193, 5.4, -7, 1.5],
    ['chalet', 210, 3, -8, 1.3, 0], ['chalet', 224, 3, -9, 1.2, 0.3], ['swissFlag', 228, 3, -3.4, 1],
  ],

  exit: [226, 3, 0, Math.PI],
};
