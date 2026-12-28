// Saturn's Rings — tiny planets you can run all the way around.
// Side scroller across a space station deck (floaty low gravity) to a launch star → the tiny
// planets: every little world pulls you toward its middle, so you can run right round it and
// find the crayon hiding underneath; launch stars fling you from planet to planet → a belly
// slide down Saturn's icy rings, dodging ice chunks, to the moon base and the house.
import { ground, block, ledge, ramp } from '../kit.js';

const PLANETS = [
  { x: 48, y: 14, z: 0, r: 6, color: '#ff9ec8', bands: [[0.35, '#ff6fae', 0.18], [-0.3, '#ffd1e8', 0.14]] },
  { x: 76, y: 20, z: 10, r: 8, color: '#7fe3f5', ring: { r0: 10.5, r1: 13.5, color: '#bfefff', tilt: 0.3 } },
  { x: 104, y: 12, z: -8, r: 5, color: '#ffe14d', bands: [[0, '#ffa53a', 0.2]] },
  { x: 132, y: 22, z: 4, r: 9, color: '#b76ef0', bands: [[0.5, '#d7b8ff', 0.2], [-0.2, '#8f55d8', 0.2]], ring: { r0: 11.5, r1: 15, color: '#f2d59a', tilt: -0.35 } },
  { x: 158, y: 14, z: 0, r: 5.5, color: '#62d66b', bands: [[0.25, '#3fae4a', 0.15]] },
];
// A point on a planet's surface (dir is which way from its middle), and a ring of sparkles
// round it, a little above the ground.
const on = (i, dir, lift = 0) => { const p = PLANETS[i], l = Math.hypot(...dir); return dir.map((d, k) => [p.x, p.y, p.z][k] + d / l * (p.r + lift)); };
const sparkleRing = (i, n, tilt = 0) => Array.from({ length: n }, (_, k) => {
  const a = (k / n) * Math.PI * 2;
  return on(i, [Math.cos(a), Math.sin(a) * Math.cos(tilt), Math.sin(a) * Math.sin(tilt)], 1);
});
const star = (at, to, land) => ({ at, to, land });
PLANETS[0].stars = [star([0.6, 0.8, 0], 1, [-0.7, 0.7, -0.2])];
PLANETS[1].stars = [star([0.7, 0.7, -0.2], 2, [-0.6, 0.8, 0.3])];
PLANETS[2].stars = [star([0.6, 0.8, 0.2], 3, [-0.7, 0.7, 0])];
PLANETS[3].stars = [star([0.7, 0.7, 0], 4, [-0.6, 0.8, 0])];
PLANETS[4].stars = [star([0.6, 0.8, 0], [175, 0.1, 0])];
PLANETS[0].dress = [['crystal_cluster', [0, 1, 0.8], 0.8], ['moon_rock', [-0.5, 0.2, -1], 1.2], ['crystal_cluster', [0.2, -1, 0.5], 0.7]];
PLANETS[1].dress = [['moon_rock', [0.3, 1, 0.6], 1.4], ['crystal_cluster', [-0.2, 0.3, 1], 1], ['crystal_cluster', [0.1, -0.6, -1], 1]];
PLANETS[3].dress = [['crystal_cluster', [0, 1, -0.7], 1.2], ['moon_rock', [1, -0.4, 0.5], 1.5], ['crystal_cluster', [-1, -0.3, -0.3], 1.1]];
PLANETS[4].dress = [['moon_rock', [-0.3, 1, 0.8], 1], ['crystal_cluster', [0.4, -1, -0.4], 0.9]];

export default {
  id: 'saturn',
  tour: true,
  name: "Saturn's Rings",
  icon: '🪐',
  intro: 'Tiny planets you can run all the way around! Stars launch you between them.',
  theme: 'saturn',
  song: 'saturn',
  ambience: 'space',
  music: 'cosmic',
  seed: 1010,
  spawn: [-8, 0, 0],
  center: [100, 10, 0],
  span: 330,
  waterY: -40,
  autoScatter: false,
  space: true,
  planets: PLANETS,
  launchStars: [{ x: 30, y: 0, z: 0, to: 0, land: [-0.8, 0.6, 0] }],

  zones: [
    { b: [-14, -20, -8, 34, 30, 8], view: 'side', lane: 0, gate: false },
    { b: [34, -30, -40, 170, 60, 40], view: 'planet' },
    { b: [170, -30, -8, 240, 40, 8], view: 'chase' },
  ],

  platforms: [
    // The space station deck, with crates to float up onto in the low gravity.
    ground(-12, 34, -3, 3, 0, 'path'),
    block(6, 0, -1.4, 8.5, 1.8, 1.4, 'wood'), block(12, 0, -1.4, 15, 3.8, 1.4, 'wood'),
    ledge(18, 22, 6.2),
    // Saturn's rings: a slide down the ice, then the moon base.
    ground(170, 180, -4, 4, 0, 'path'),
    ramp(180, 214, -4, 4, 0, -8, 'stone'),
    block(190, -2.6, -3.5, 191.5, -1, -1.5, 'cloud'), block(197, -4.8, 1, 198.5, -3, 3, 'cloud'),
    block(204, -6.6, 1.2, 205.5, -5, 3.4, 'cloud'),
    ground(214, 240, -3.2, 3.2, -8, 'path'),
  ],

  fields: [
    // Low gravity on the station deck: floaty jumps.
    { b: [-12, 0, -3, 34, 12, 3], kind: 'antigrav' },
    { b: [180, -9, -4, 214, 1.5, 4], kind: 'slide', dir: 0, strength: 15 },
  ],

  crayons: [
    [20, 6.2, 0],
    on(0, [0, -1, 0]),
    on(1, [0.2, -1, 0.3]),
    on(2, [0, -0.3, -1]),
    on(3, [-0.3, -1, 0.2]),
    [226, -8, 1.5],
  ],

  sparkles: [
    { line: [[-8, 0.6, 0], [4, 0.6, 0], 5] },
    { line: [[8, 3, 0], [12, 5, 0], 3], arc: 1 },
    ...sparkleRing(0, 12, 0), ...sparkleRing(1, 14, 1.2), ...sparkleRing(2, 10, 0.6), ...sparkleRing(3, 16, -1), ...sparkleRing(4, 10, 1.5),
    { line: [[182, 0.6, 0], [212, -6.8, 0], 12] },
    { line: [[216, -7.4, 0], [224, -7.4, 0], 4] },
  ],

  hearts: [[14, 3.8, 0], on(3, [0, 1, 0.3]), [220, -8, -3]],
  checkpoints: [[-6, 0, -1.8], [28, 0, -1.8], [174, 0, -2]],

  enemies: [
    ['blob', 2, 0, 0, { range: 1.5 }],
    ['moth', 16, 4, 0],
    ['crystal', 26, 0, 0, { range: 1.5 }],
    ['shard', 196, -2, 0],
    ['blob', 220, -8, 2, { range: 2 }],
  ],

  signs: [
    { x: 30, y: 0, z: -3.6, w: 6.5, h: 2.6, lift: 1.4, text: 'LAUNCH STAR', sub: 'step on it to fly!', bg: ['#3b2f8a', '#1a1450'] },
  ],

  props: [
    ['planet', 90, -30, -120, 14, 0.4], ['telescope', -9, 0, -2.4, 1], ['moonRock', 24, 0, -2.4, 1.1],
    ['crystals', 218, -8, -2.8, 1.2], ['telescope', 236, -8, -2.6, 1.1], ['planet', 210, 10, -80, 5, 1.2],
  ],

  exit: [232, -8, 0, Math.PI],
};
