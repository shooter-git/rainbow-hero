// World 19 — Starfall Observatory: low gravity among the stars, and the Prism Keeper.
// Side scroller with floaty moon hops, then the constellation bridge: touch a star and a line of
// starlight draws itself to the next one — walk it across the starry void → diorama: the giant
// orrery: planets on brass arms go round the sun, each at its own speed; hop from planet to planet
// in to the sun's pedestal, then draw the little constellation out → over the shoulder on the
// observatory deck, telescopes pointing at the sky → diorama boss arena with the Prism Keeper → home.
import { ground, ledge, block, pillar, pen } from './kit.js';

const OX = 118; // the orrery's middle

export default {
  id: 'observatory',
  name: 'Starfall Observatory',
  icon: '🔭',
  intro: 'Draw the constellations, ride the orrery and beat the Prism Keeper!',
  theme: 'space',
  music: 'space',
  song: 'observatory',
  ambience: 'space',
  seed: 44,
  gravity: 0.6,
  spawn: [-4, 0.2, 0],
  center: [125, 0, 0],
  span: 340,
  waterY: -9,
  space: true,
  killY: -12,

  zones: [
    { b: [-12, -20, -7, 96, 40, 7], view: 'side', lane: 0, gate: false },
    { b: [96, -20, -18, 140, 40, 18], view: 'iso' },
    { b: [140, -20, -14, 180, 40, 14], view: 'shoulder' },
    { b: [180, -20, -17, 226, 40, 17], view: 'iso', gateAt: [182, 0], priority: 1 },
    { b: [226, -20, -8, 254, 40, 8], view: 'side', lane: 0 },
  ],

  platforms: [
    // Moon hops: wide gaps are fine, gravity is low!
    ground(-8, 12, -3, 3, 0, 'grass'),
    pillar(18, 0, 2.2, 1.5, 'stone'),
    ledge(24, 29, 4.2),
    ground(32, 39, -3, 3, 0, 'grass'),
    // (the constellation bridge crosses the void from here)
    ground(80, 96, -3, 3, 0, 'grass'),
    ledge(88, 92, 6.5),

    // The orrery: the way in, the sun's pedestal in the middle, and the way out.
    block(97, -8, -3, 103, 1, 3, 'stone'),
    block(OX - 3, -12, -3, OX + 3, 4.2, 3, 'wood'),
    block(133, -8, -3, 140, 1, 3, 'stone'),

    // The observatory deck.
    ground(140, 180, -13, 13, 0, 'path'),
    ...pen(140, -13, 180, 13, 0.9, 'rail', [['w', -3, 3], ['e', -3, 3]]),
    block(154, 0, -10, 160, 2.2, -6, 'wood'),
    block(166, 0, 5, 171, 1.2, 10, 'stone'),
    block(161, 0, 8, 165, 6, 12, 'wood'), // the balcony the little constellation climbs to

    // Boss arena.
    ground(180, 226, -16, 16, 0, 'grass'),
    ...pen(180, -16, 226, 16, 1.1, 'rail', [['w', -3, 3], ['e', -3.2, 3.2]]),

    // Home.
    ground(226, 254),
  ],

  // Touch a star and starlight draws a walkway to the next one.
  constellations: [
    { stars: [[41.5, 1, 0], [48, 2.2, 0], [54, 1.6, 0], [60, 3, 0], [66, 4.4, 0], [72, 3.2, 0], [78.5, 1.2, 0]] },
    { stars: [[OX + 2.4, 4.2, 0], [127, 3, 0], [133.8, 1.8, 0]], color: '#ffe0f0' },
    { stars: [[146, 0.6, 9], [150.5, 2.4, 10], [155, 4.2, 10.5], [159.6, 6, 10]], color: '#e0ffd8' },
  ],

  // The giant orrery.
  orreries: [{ x: OX, y: 0, z: 0, armY: -3, sun: { y: 9, r: 2.2 }, planets: [
    { orbit: 13, size: 1.7, deck: 1.2, speed: 2.6, color: '#4aa8ff', start: Math.PI },
    { orbit: 9.5, size: 1.5, deck: 2.3, speed: 2.4, color: '#ff6b5e', start: 0.8 },
    { orbit: 6, size: 1.3, deck: 3.3, speed: 2.1, color: '#62d66b', start: 2.4 },
  ] }],

  springs: [[36, 0, 0, 12], [171, 0, 0, 14]],
  gates: [{ id: 'arena', b: [225.4, 0, -3.2, 226.3, 3.2, 3.2] }],
  boss: { x: 204, y: 0, z: 0, radius: 13, hp: 14, opens: 'arena', name: 'The Prism Keeper' },

  crayons: [
    [26.5, 4.2, 0],
    [90, 6.5, 0],
    [OX - 1.5, 4.2, 1.5],
    [157, 2.2, -8],
    [163, 6, 10],
    [240, 0, 0.5],
  ],

  sparkles: [
    { line: [[-4, 0.4, 0], [10, 0.4, 0], 7] },
    { line: [[12.5, 1, 0], [16, 3.5, 0], 3], arc: 1.5 },
    { line: [[20.5, 3, 0], [23.5, 5, 0], 3], arc: 1 },
    { line: [[29.5, 3, 0], [32.5, 1, 0], 3], arc: 1 },
    { line: [[36, 3, 0], [36, 7, 0], 3] },
    { line: [[44, 2.3, 0], [76, 2.6, 0], 14], arc: 2 },
    { line: [[82, 0.4, 0], [86, 0.4, 0], 3] },
    { line: [[99, 1.6, 0], [102, 1.6, 0], 2] },
    { line: [[123, 4.6, 0], [132, 2.6, 0], 4] },
    { line: [[144, 0.4, 0], [150, 0.4, 0], 3] },
    { line: [[184, 0.4, 0], [192, 0.4, 0], 4] },
    { line: [[230, 0.4, 0], [236, 0.4, 0], 4] },
  ],

  hearts: [[34, 0, 0], [100, 1, 0], [150, 0, -10], [186, 0, -12], [186, 0, 12], [218, 0, -12]],
  pickups: [['weapon', 'unicorn', 4, 0, 0], ['weapon', 'meteor', 164, 0, -2], ['weapon', 'disco', 184, 0, 6], ['shield', 186, 0, -4]],
  checkpoints: [[-6, 0, -1.8], [34, 0, -1.8], [82, 0, -1.8], [99, 1, -2], [142, 0, -6], [184, 0, -6], [228, 0, -1.8]],

  enemies: [
    ['crystal', 8, 0, 0],
    ['jelly', 30, 5, 0],
    ['jelly', 58, 7, 0],
    ['jelly', 72, 8, 0],
    ['crystal', 86, 0, 0],
    ['jelly', 110, 7, 8],
    ['jelly', 126, 8, -8],
    ['crystal', 166, 0, -8],
    ['jelly', 156, 3, 6],
    ['crystal', 176, 0, 2],
  ],

  signs: [
    { x: 36, y: 0, z: -2.8, w: 6, h: 2, lift: 1.3, yaw: 0, text: 'CONSTELLATIONS', sub: 'touch the stars!', bg: ['#3a2f7a', '#ffd23f'], lights: true },
  ],

  props: [
    ['planet', 90, 16, -18, 4], ['planet', 140, 20, 20, 5], ['planet', 60, 12, -26, 3], ['planet', 40, 18, -30, 6],
    ['planet', 204, 22, -30, 7], ['planet', 12, 14, -26, 3], ['moonRock', 2, 0, -2.4, 1.1], ['moonRock', 84, 0, -2.4, 1.2],
    ['telescope', 34, 0, -2.2, 1.2, 0.6], ['telescope', 94, 0, -2.2, 1.3, 2.6],
    ['telescope', 144, 0, -10, 1.8, 0.6], ['telescope', 176, 0, 10, 1.6, 2.4], ['telescope', 176, 0, -10, 1.4, 1.2], ['telescope', 144, 0, 10, 1.5, -0.4],
    ['crystals', 188, 0, 13, 1.4], ['crystals', 220, 0, -13, 1.6], ['crystals', 188, 0, -13, 1.2], ['crystals', 220, 0, 13, 1.3],
    ['moonRock', 240, 0, -5, 1.4], ['crystals', 244, 0, 4, 1.2],
  ],

  exit: [245, 0, 0, Math.PI],
};
