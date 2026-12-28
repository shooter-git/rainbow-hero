// Great Barrier Reef — swim!
// Side scroller on a sunny beach and dock → dive in: over-the-shoulder swimming through a coral
// canyon, a fast ocean current to ride, and a sea turtle that carries you over a deep trench →
// first person inside a sunken ship full of treasure → a bubble column up to the surface →
// side scroller over a little island to the house. In the water, Jump is a swim stroke.
import { ground, block, pillar, ledge } from '../kit.js';

const F = -14;      // sea floor
const coral = (x, z, half, top, style = 'stone') => pillar(x, z, half, top, style, F - 2);

export default {
  id: 'reef',
  tour: true,
  name: 'Great Barrier Reef',
  icon: '🐠',
  intro: 'Dive in! Swim the reef, ride the current and a sea turtle.',
  theme: 'reef',
  song: 'reef',
  ambience: 'sea',
  music: 'sky',
  seed: 202,
  spawn: [-6, 0.2, 0],
  center: [95, 0, 0],
  span: 320,
  waterY: -40,
  waterFog: '#1f78c8',

  zones: [
    { b: [-14, -20, -8, 22, 30, 8], view: 'side', lane: 0, gate: false },
    { b: [22, -40, -30, 100, 12, 30], view: 'shoulder' },
    { b: [100, -40, -8, 124, 12, 8], view: 'first' },
    { b: [124, -40, -30, 152, 12, 30], view: 'shoulder' },
    { b: [152, -20, -8, 200, 30, 8], view: 'side', lane: 0 },
  ],

  platforms: [
    // Beach and dock.
    { ...ground(-12, 8, -4, 4, 0.2, 'grass'), noScatter: true },
    block(8, -1, -1.6, 18, 0.5, 1.6, 'wood'),
    // The sea floor.
    block(16, F - 3, -30, 70, F, 30, 'grass'),
    block(70, F - 16, -30, 96, F - 10, 30, 'grass'), // the deep trench
    block(96, F - 3, -8, 150, F, 8, 'grass'),
    block(124, F - 3, -30, 152, F, 30, 'grass'),
    // Coral canyon: towers of coral to swim between and rest on.
    coral(28, -6, 1.8, -9), coral(30, 7, 2.2, -6), coral(36, -10, 2, -4.5, 'hedge'), coral(38, 4, 1.5, -10),
    coral(44, 12, 2.5, -5), coral(46, -3, 1.4, -8, 'hedge'), coral(52, -13, 2.2, -7), coral(55, 8, 1.8, -3.5),
    coral(62, -5, 2, -6, 'hedge'), coral(58, -20, 2.2, -8),
    // Turtle platforms either side of the trench.
    block(64, F, 6, 70, -9, 14, 'stone'),
    block(94, F, 6, 100, -9, 14, 'stone'),
    // The sunken ship: a hull tunnel to swim through (walls, floor, ceiling with holes of light).
    block(100, F, -3.2, 122, F + 0.6, 3.2, 'wood'),
    block(100, F, -3.4, 122, -6, -2.8, 'wood'),
    block(100, F, 2.8, 122, -6, 3.4, 'wood'),
    // The old deck, with thin cracks between its planks where stripes of sunlight shine through.
    ...Array.from({ length: 14 }, (_, i) => block(100 + i * 1.6, -6.6, -3.4, 101.1 + i * 1.6, -6, 3.4, 'wood')),
    block(104, F + 0.6, -2.8, 106, F + 1.8, 2.8, 'wood'),
    block(114, F + 0.6, -2.8, 116, F + 2.6, 2.8, 'wood'),
    // Up to the island.
    coral(132, -8, 2, -10), coral(136, 9, 2, -7, 'hedge'),
    { ...block(150, F, -6, 200, 0.4, 6, 'grass'), noScatter: true },
    ledge(172, 176, 3.2),
  ],

  fields: [
    // All the water, from the dock to the island. Surface at y = 0.
    { b: [16, F - 16, -30, 152, 0, 30], kind: 'water', deep: true },
    // The ocean current: grab it and zoom along the canyon.
    { b: [40, -12, -3, 76, -6, 3], kind: 'current', dir: 0, strength: 9 },
    // A bubble column up to the surface.
    { b: [142, F, -3, 148, -0.3, 3], kind: 'updraft', strength: 26, cap: 8 },
  ],

  rides: [
    { path: [[67, -8.6, 10], [80, -7, 10], [97, -8.6, 10]], size: [3.2, 2.4], model: 'turtle', speed: 2.6, start: 'step', returns: 2 },
  ],

  crayons: [
    [3, 0.2, 0],
    [30, -6, 7],
    [55, -3.5, 8],
    [97, -9, 9],
    [110, F + 0.6, 0],
    [174, 3.2, 0],
  ],

  sparkles: [
    { line: [[-8, 0.5, 0], [6, 0.5, 0], 6] },
    { line: [[9, 1, 0], [17, 1, 0], 4] },
    { line: [[22, -3, 0], [34, -10, 0], 6], arc: 1 },
    { line: [[40, -9, 0], [76, -9, 0], 12] },
    { line: [[68, -6, 10], [98, -6, 10], 8], arc: 1 },
    { line: [[101, F + 1.5, 0], [121, F + 1.5, 0], 10] },
    { line: [[128, -10, 0], [144, -12, 0], 6] },
    { line: [[145, -12, 0], [145, -2, 0], 6] },
    { line: [[156, 1, 0], [170, 1, 0], 6] },
    { line: [[178, 1, 0], [188, 1, 0], 5] },
  ],

  hearts: [[46, -8, -3], [118, F + 0.6, 0], [176, 3.2, 0]],
  checkpoints: [[-2, 0.2, -2], [26, F, 0], [66, -9, 12], [124, F, 4], [156, 0.4, -2]],

  enemies: [
    ['crab', 2, 0.2, 0, { range: 2 }],
    ['jelly', 32, -8, -2],
    ['jelly', 48, -5, 6],
    ['squid', 58, -8, -8],
    ['crab', 34, F, 0, { range: 3 }],
    ['jelly', 82, -4, 10],
    ['squid', 88, -12, -6],
    ['crab', 118, F + 0.6, 0, { range: 2 }],
    ['jelly', 130, -8, 4],
    ['crab', 164, 0.4, 0, { range: 3 }],
    ['bat', 182, 5, 0],
  ],

  critters: [
    { model: 'fish', x: 34, y: -9, z: 0, anim: 'swim', radius: 5, speed: 1.2 },
    { model: 'fish', x: 34, y: -8, z: 0, anim: 'swim', radius: 6, speed: 1.1, scale: 0.8 },
    { model: 'fish', x: 50, y: -6, z: -4, anim: 'swim', radius: 4, speed: -1.4 },
    { model: 'fish', x: 60, y: -10, z: 6, anim: 'swim', radius: 7, speed: 0.9, scale: 1.3 },
    { model: 'fish', x: 84, y: -12, z: -8, anim: 'swim', radius: 6, speed: 1.3 },
    { model: 'fish', x: 132, y: -8, z: 0, anim: 'swim', radius: 5, speed: -1.1 },
    { model: 'whale', x: 90, y: -2, z: -45, anim: 'swim', radius: 18, speed: 0.25, flat: 0.4, scale: 1.3 },
    { model: 'whale', x: 60, y: 0, z: 60, anim: 'breach', scale: 1.2, yaw: 0.8 },
    { model: 'gull', x: 0, y: 7, z: -3, anim: 'fly', radius: 6, speed: 0.6 },
    { model: 'starfish', x: 26, y: F, z: 4, anim: 'none', scale: 1.4 },
    { model: 'starfish', x: 124, y: F, z: -6, anim: 'none', scale: 1.2, yaw: 1 },
  ],

  props: [
    ['palm', -9, 0.2, -2.8, 1.2], ['palm', 5, 0.2, 3, 1], ['shell', -3, 0.2, 2.5, 1.2],
    ['coral', 24, F, -8, 1.6], ['seaweed', 24, F, 8, 1.4], ['coral', 33, F, -14, 1.8], ['seaweed', 40, F, 16, 1.6],
    ['clam', 42, F, 2, 1.3, 0.4], ['coral', 58, F, 14, 1.8], ['seaweed', 50, F, -18, 1.5], ['coral', 68, F, -12, 1.6],
    ['treasure', 60, F, -2, 1.4, 2.5], ['seaweed', 64, F, 2, 1.3],
    ['coral', 90, F - 10, -14, 2], ['seaweed', 80, F - 10, 18, 2],
    // The big wreck lies beside the hull you swim through (standing right over it, its beams cut
    // through the corridor).
    ['sunkenShip', 108, F, -17, 2.4, 0.25], ['sunkenShip', 136, F, 18, 1.6, 2.8],
    ['treasure', 120, F + 0.6, 2, 1.1, Math.PI], ['clam', 108, F + 0.6, -2, 0.8, 1.2],
    // Little corals growing on top of the coral towers.
    ['coral', 29, -9, -7, 0.8], ['seaweed', 31, -6, 8.5, 0.8], ['coral', 37.2, -4.5, -11.2, 0.7], ['coral', 45, -5, 13.8, 0.9],
    ['seaweed', 53, -7, -14.5, 0.8], ['coral', 56.2, -3.5, 9.2, 0.7], ['coral', 63.2, -6, -6.4, 0.7], ['seaweed', 59, -8, -21.5, 0.9],
    ['coral', 128, F, 10, 1.6], ['seaweed', 140, F, -10, 1.4], ['clam', 134, F, -2, 1.2, 0.5],
    ['palm', 160, 0.4, -3, 1.2], ['palm', 186, 0.4, 3, 1.1], ['shell', 168, 0.4, 2.5, 1.2], ['lighthouse', 196, 0.4, -4, 1.2],
  ],

  exit: [192, 0.4, 0, Math.PI],
};
