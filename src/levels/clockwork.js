// World 17 — Clockwork Carnival: a brass-and-copper fairground where everything runs on clockwork.
// Side scroller along the midway: a cuckoo clock's bird pops out and flings you up to the high
// walkway, ticking light gates and swinging bells, and a Ferris wheel to ride up to the sky
// walkway (and a zipline back down) → over the shoulder: ride the clockwork roller coaster, pulled
// up the lift hill and then swooping down the drops among the giant gears → diorama: the carousel
// turns with its horses bobbing up and down: ride one and leap for the brass ring → side scroller
// home, swinging across the clockworks pit on two giant pendulums.
import { ground, ledge, block, pen } from './kit.js';

const frame = (x, z, base, top) => {
  const p = (dz) => ({ b: [x - 0.15, base, z + dz - 0.15, x + 0.15, top, z + dz + 0.15], style: 'stone', noCamera: true, noScatter: true });
  return [p(-2.85), p(2.85), { b: [x - 0.2, top, z - 3, x + 0.2, top + 0.3, z + 3], style: 'stone', noCamera: true, noScatter: true }];
};

// The Ferris wheel: gondolas hanging from the rim, going round a circle (centre wx, wy; radius WR).
const WX = 62, WY = 10.8, WR = 7, HANG = 3.6, N = 6, WV = 1.8;
const ring = (cx, cy, r, n = 48, start = 0) => Array.from({ length: n + 1 }, (_, i) => { const a = start + i / n * Math.PI * 2; return [+(cx + Math.cos(a) * r).toFixed(3), +(cy + Math.sin(a) * r).toFixed(3), 0]; });
const PERIM = 48 * 2 * WR * Math.sin(Math.PI / 48);
const GONDOLAS = ['#ff6b5e', '#2f7fe0', '#ffd23f', '#62d66b', '#b76ef0', '#ff8fc8'];
const gondolas = Array.from({ length: N }, (_, i) => ({ path: ring(WX, WY - HANG, WR, 48, i / N * Math.PI * 2), size: [2.4, 1.8], model: 'cabin', color: GONDOLAS[i], speed: WV, loop: true, face: false }));

// The carousel: horses going round (centre CX, CZ) and bobbing up and down.
const CX = 225, CZ = 0, CR = 6, HV = 2.4;
const HORSES = ['#ffffff', '#fff4e0', '#ffe0f0', '#e0f0ff', '#fff4e0', '#ffffff'];
const horses = Array.from({ length: 6 }, (_, i) => {
  const path = Array.from({ length: 41 }, (_, k) => { const a = i / 6 * Math.PI * 2 + k / 40 * Math.PI * 2; return [+(CX + Math.cos(a) * CR).toFixed(3), 1.5, +(CZ - Math.sin(a) * CR).toFixed(3)]; });
  return { path, size: [1.3, 1.0], model: 'horse', color: HORSES[i], speed: HV, loop: true, bob: 0.55 };
});
// A giant clock pendulum swinging over the pit (opposite = half a swing behind).
const pendulum = (x, opposite) => ({ path: [[x, 0.5, 0]], size: [1.8, 1.2], model: 'pendulum', face: false,
  swing: { pivot: [x, 9, 0], len: 8.5, amp: 0.6, period: 3.8, phase: opposite ? Math.PI : 0, tree: false, rope: '#b8984a', ropeR: 0.12 } });

export default {
  id: 'clockwork',
  name: 'Clockwork Carnival',
  icon: '⏰',
  intro: 'Ride the Ferris wheel, the roller coaster and the carousel!',
  theme: 'clockwork',
  music: 'canyon',
  song: 'clockwork',
  ambience: 'carnival',
  seed: 17,
  spawn: [-4, 0.2, 0],
  center: [140, 0, 0],
  span: 340,
  waterY: -6,

  zones: [
    { b: [-12, -20, -7, 100, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [100, -20, -12, 200, 40, 12], view: 'shoulder' },
    { b: [200, -20, -16, 250, 40, 16], view: 'iso' },
    { b: [250, -20, -7, 302, 40, 7], view: 'side', lane: 0 },
  ],

  platforms: [
    // The midway.
    ground(-8, 100),
    ledge(27, 38, 6),
    block(20.6, 0, -1.4, 22.4, 1.2, 1.4, 'wood'), // a crate to climb onto the cuckoo clock
    block(70, 0, -2, 86, 12, 2, 'wood'), // the sky walkway beside the Ferris wheel
    ...frame(18, 0, 0, 4.6),
    ...frame(90, 0, 0, 4.6),

    // The roller coaster ground, with its stations.
    ground(100, 200, -12, 12, 0, 'path'),
    block(101, 0, -3.5, 108, 0.8, -1.3, 'stone'), // boarding
    block(189, 0, 1.3, 197, 0.8, 3.5, 'stone'),   // getting off

    // The carousel square (and the carousel's platter: roughly round).
    ground(200, 250, -15, 15, 0, 'path'),
    ...pen(200, -15, 250, 15, 0.9, 'rail', [['w', -4, 4], ['e', -3, 3]]),
    block(CX - 8.5, 0, -3.5, CX + 8.5, 0.4, 3.5, 'wood'), block(CX - 3.5, 0, -8.5, CX + 3.5, 0.4, 8.5, 'wood'),
    block(CX - 6.2, 0, -6.2, CX + 6.2, 0.4, 6.2, 'wood'),
    { b: [CX - 1.2, 0.4, -1.2, CX + 1.2, 6.6, 1.2], invisible: true }, // (the centre column)

    // Home, over the clockworks pit.
    ground(250, 262),
    ground(284, 302),
    block(290, 0, -1.8, 293, 1.2, 1.8, 'wood'),
  ],

  launchers: [
    // The cuckoo clock: step on its roof ledge and the bird flings you up.
    { x: 24, y: 0, z: 0, w: 1.8, d: 1.8, power: 18, fwd: 5, model: 'cuckoo' },
  ],

  traps: [
    { kind: 'lightgate', b: [11.8, 0, -1.8, 12.3, 3.4, 1.8], period: 3, on: 0.4 },
    { kind: 'bell', x: 18, y: 4.6, z: 0, len: 3.2, swing: 0.85, speed: 1.7, axis: 'z' },
    { kind: 'lightgate', b: [44, 0, -1.8, 44.5, 3.4, 1.8], period: 2.8, on: 0.4, offset: 1 },
    { kind: 'bell', x: 90, y: 4.6, z: 0, len: 3.2, swing: 0.85, speed: 1.8, axis: 'z', phase: 1 },
  ],

  wheels: [{ x: WX, y: WY, z: 0, r: WR, omega: WV * Math.PI * 2 / PERIM }],
  carousels: [{ x: CX, y: 0, z: CZ, r: CR, top: 6.6, omega: HV / CR }],

  rides: [
    ...gondolas,
    // Back down from the sky walkway.
    { path: [[86.8, 12, 0], [98, 1.4, 0]], size: [1.8, 1.2], model: 'zipline', speed: 7, start: 'step', returns: 3, track: 'cable', cableStyle: 'zip' },
    // The clockwork roller coaster.
    { path: [[104, 1.2, 0], [109, 1.2, 0], [121, 12, 0], [124, 12.4, 0], [128, 10.5, 1], [133, 2.2, 3.5], [138, 1.8, 6], [143, 5.5, 6.5],
      [146, 7, 5.5], [149, 5.5, 4], [155, 2, 1], [160, 2.5, -4], [166, 5.5, -7], [171, 6, -6], [177, 3, -2], [184, 1.6, 1.5], [190, 1.2, 0], [196, 1.2, 0]],
      size: [2.6, 1.6], model: 'coaster', speed: 3.5, start: 'step', oneWay: true, returns: 4, track: 'rails', supports: true, stick: true,
      coaster: { lift: 21, chain: 3.5, g: 16, min: 3.5, max: 13 } },
    ...horses,
    pendulum(267), pendulum(279, true),
  ],

  fields: [
    { b: [30, 0, -1.8, 37, 1, 1.8], kind: 'boost' },
  ],

  crayons: [
    [33, 6, 0],
    [80, 12, 0],
    [146, 7.9, 5.5],
    [CX + 5.4, 4.2, -5.4],
    [255, 0, 0],
    [291.5, 1.2, 0],
  ],

  sparkles: [
    { line: [[-4, 0.4, 0], [10, 0.4, 0], 7] },
    { line: [[24, 3, 0], [24, 7, 0], 3] },
    { line: [[28, 6.6, 0], [37, 6.6, 0], 5] },
    { line: [[46, 0.4, 0], [54, 0.4, 0], 4] },
    { line: [[64, 13, 0], [68, 13.5, 0], 3], arc: 1 },
    { line: [[72, 12.4, 0], [85, 12.4, 0], 6] },
    { line: [[88, 10, 0], [96, 3, 0], 5] },
    { line: [[112, 5, 0], [120, 12.6, 0], 5] },
    { line: [[130, 7, 2], [140, 3, 6], 5] },
    { line: [[156, 3, 0], [164, 5.5, -6], 4] },
    { line: [[172, 6.5, -6], [186, 2.5, 1.5], 6] },
    { line: [[204, 0.6, 0], [212, 0.6, 0], 4] },
    { line: [[256, 0.4, 0], [261, 0.4, 0], 3] },
    { line: [[264, 1.5, 0], [282, 1.5, 0], 8], arc: -1.2 },
  ],

  hearts: [[56, 0, 0], [150, 0, -8], [206, 0, 12], [258, 0, 0]],
  checkpoints: [[-6, 0, -1.8], [48, 0, -1.8], [98, 0, -1.8], [102, 0, -6], [198, 0, -6], [202, 0, -6], [252, 0, -1.8]],

  pickups: [
    ['weapon', 'piano', 6, 0, 0],
    ['weapon', 'horseshoe', 206, 0, -8],
    ['weapon', 'yoyo', 286, 0, 0],
  ],

  enemies: [
    ['gear', 8, 0, 0],
    ['bee', 40, 3, 0],
    ['gear', 52, 0, 0, { range: 2 }],
    ['moth', 80, 14, 0],
    ['gear', 94, 0, 0],
    ['gear', 126, 0, -6, { range: 5 }],
    ['moth', 150, 9, 0],
    ['gear', 175, 0, 8, { range: 4 }],
    ['moth', 212, 2, -10],
    ['gear', 240, 0, 9, { range: 4 }],
    ['moth', 273, 5, 0],
    ['gear', 296, 0, 0],
  ],

  signs: [
    { x: 104, y: 0, z: -5, w: 7, h: 2.4, lift: 1.4, yaw: 0, text: 'CLOCKWORK COASTER', sub: 'hold on tight!', bg: ['#e8453c', '#ffd23f'], lights: true },
    { x: 56, y: 0, z: -3, w: 5.5, h: 2, lift: 1.3, yaw: 0, text: 'FERRIS WHEEL', sub: 'step aboard!', bg: ['#2f7fe0', '#ffd23f'], lights: true },
  ],

  props: [
    ['clockTower', 2, 0, -2.6, 1.3, 0], ['lamp', 14, 0, -2.5, 1], ['bigGear', 22, 0, -2.8, 1.4, 0],
    ['lamp', 40, 0, -2.5, 1], ['clockTower', 50, 0, -2.6, 1.2, 0], ['bigGear', 90, 12, -1.5, 1, 0],
    ['clockTower', 96, 0, -2.6, 1.4, 0],
    // Around the coaster: giant gears and clock towers.
    ['bigGear', 118, 0, -9, 4, 0], ['bigGear', 140, 0, 10, 3.5, 0.8], ['clockTower', 158, 0, 9, 2.4, 0], ['bigGear', 170, 0, -10.5, 3, 0],
    ['clockTower', 132, 0, -9, 2.2, 0], ['lamp', 186, 0, -6, 1.3], ['bigGear', 194, 0, 9, 2.6, 0],
    // The carousel square.
    ['lamp', 204, 0, 12.5, 1.1], ['lamp', 246, 0, -12.5, 1.1], ['clockTower', 204, 0, -12.5, 1.5, 0.6], ['clockTower', 246, 0, 12.5, 1.5, 2.4],
    ['bigGear', 214, 0, -14, 1.6, 0], ['bigGear', 236, 0, 14, 1.6, 0],
    // The pit, and home.
    ['lamp', 258, 0, -2.5, 1], ['bigGear', 256, 0, -2.8, 1.4, 0], ['bigGear', 288, 0, -2.8, 1.5, 0], ['clockTower', 298, 0, -2.6, 1.4, 0],
  ],

  exit: [296, 0, 0, Math.PI],
};
