// The Upside-Down Sky Kingdom — rainbow curtains turn gravity over.
// Side scroller over the clouds, bouncing on cloud trampolines, then through the first rainbow
// curtain: gravity turns upside down, you fall UP onto the underside of the clouds and walk
// along upside down over a hole in the sky (and the music plays backwards!) → over the shoulder
// in the cloud castle's courtyard, bouncing from trampoline to trampoline up to the battlements
// → the flip corridor: floor, ceiling, floor, ceiling, flipping through curtain after curtain
// past the gaps → trampolines up to the house on the highest cloud.
import { ground, block, ledge } from '../kit.js';

const C = 8; // the underside of the ceiling clouds in the flip corridors
const cloudFloor = (x0, x1) => ground(x0, x1, -3, 3, 0, 'cloud');
const cloudCeil = (x0, x1) => block(x0, C, -3, x1, C + 1.2, 3, 'cloud');
const curtain = (x) => ({ b: [x - 0.3, -2, -3, x + 0.3, C, 3], kind: 'flipgate' });
const tramp = (x, y, z = 0, w = 2.4, power = 16) => ({ ...block(x - w / 2, y - 0.8, z - w / 2, x + w / 2, y, z + w / 2, 'candy'), bouncy: power });

export default {
  id: 'sky',
  tour: true,
  name: 'Upside-Down Sky Kingdom',
  icon: '☁️',
  intro: 'Rainbow curtains turn gravity upside down. Walk on the clouds from underneath!',
  theme: 'skyworld',
  song: 'sky',
  ambience: 'wind',
  music: 'sky',
  seed: 909,
  spawn: [-8, 0, 0],
  center: [100, 4, 0],
  span: 320,
  waterY: -30,
  skyKill: 34,
  flipGravity: true,
  autoScatter: false,

  zones: [
    { b: [-14, -20, -8, 62, 34, 8], view: 'side', lane: 0, gate: false },
    { b: [62, -20, -16, 108, 34, 16], view: 'shoulder' },
    { b: [108, -20, -8, 172, 34, 8], view: 'side', lane: 0 },
    { b: [172, -20, -8, 206, 40, 8], view: 'side', lane: 0 },
  ],

  platforms: [
    // Cloud trampolines up to a high cloud.
    cloudFloor(-12, 20),
    tramp(4, 0.8), ledge(8, 14, 5.5),
    // The first flip: the curtain at 25, then a hole in the sky below. Walk the underside of the
    // clouds over it (mind the bits hanging down), and flip back at 50.
    cloudFloor(20, 30),
    cloudCeil(20, 60),
    block(35, C - 1.4, -1.5, 37, C, 1.5, 'cloud'),
    block(42, C - 1.4, -1.5, 44, C, 1.5, 'cloud'),
    cloudFloor(46, 62),
    // The cloud castle courtyard.
    { ...ground(62, 108, -14, 14, 0, 'cloud'), noScatter: true },
    tramp(70, 0.8, 4, 3, 17), block(74, 0, -2, 80, 5, 4, 'stone'),
    tramp(84, 0.8, -6, 3, 20), block(88, 0, -12, 96, 8, -4, 'stone'),
    tramp(92, 8.8, 0, 2.4, 16), block(96, 0, 2, 104, 11, 10, 'stone'),
    ledge(97, 103, 6, -8, -3),
    block(104, 0, -3, 108, 2, 3, 'stone'), block(106, 0, -14, 108, 11, 14, 'stone'),
    // The flip corridor: floor, ceiling, floor, ceiling, floor.
    cloudFloor(108, 122),
    cloudCeil(117, 134),
    cloudFloor(129, 141),
    cloudCeil(137, 154),
    cloudFloor(150, 172),
    { ...block(125, C - 0.9, -3, 127, C, 3, 'cloud'), noScatter: true },
    // Trampolines up to the house on the highest cloud.
    cloudFloor(172, 206),
    tramp(180, 0.8, 0, 2.4, 20),
    block(184, 5, -3, 206, 6, 3, 'cloud'),
  ],

  fields: [
    curtain(25), curtain(51),
    curtain(119), curtain(132), curtain(139), curtain(152),
  ],

  hazards: [
    // Spiky thistles on the corridor floors and ceilings.
    { b: [134, 0, -3, 136, 0.5, 3], kind: 'spikes' },
    { b: [144, C - 0.5, -3, 146, C, 3], kind: 'spikes' },
  ],

  crayons: [
    [11, 5.5, 0],
    [39.5, C - 1.7, 0],
    [100, 11, 6],
    [124, C - 1.7, 0],
    [146, C - 1.7, -2],
    [195, 6, 0],
  ],

  sparkles: [
    { line: [[-8, 0.6, 0], [2, 0.6, 0], 5] },
    { line: [[4, 3, 0], [8, 6.5, 0], 3], arc: 1 },
    { line: [[27, C - 1, 0], [34, C - 1, 0], 4] },
    { line: [[38, C - 1, 0], [41, C - 1, 0], 2] },
    { line: [[45, C - 1, 0], [50, C - 1, 0], 3] },
    { line: [[66, 0.6, 0], [80, 5.6, 2], 6] },
    { line: [[110, 0.6, 0], [118, 0.6, 0], 4] },
    { line: [[120, C - 1, 0], [131, C - 1, 0], 5] },
    { line: [[133, 0.6, 0], [138, 0.6, 0], 3], arc: 1 },
    { line: [[140, C - 1, 0], [151, C - 1, 0], 5] },
    { line: [[154, 0.6, 0], [170, 0.6, 0], 6] },
    { line: [[186, 6.6, 0], [202, 6.6, 0], 6] },
  ],

  hearts: [[13, 5.5, 0], [98, 6, -6], [165, 0, 0]],
  checkpoints: [[-6, 0, -1.8], [47, 0, -1.8], [64, 0, 0], [110, 0, -1.8], [155, 0, -1.8], [174, 0, -1.8]],

  enemies: [
    ['blob', 16, 0, 0, { range: 2 }],
    ['bee', 38, 4, 0],
    ['bat', 56, 4, 0],
    ['blob', 72, 0, -6, { range: 3 }],
    ['bee', 86, 6, 2],
    ['bat', 100, 13, 6],
    ['blob', 114, 0, 0, { range: 1.5 }],
    ['bee', 128, 4, 0],
    ['bat', 146, 4, 0],
    ['blob', 162, 0, 0, { range: 3 }],
    ['bee', 194, 9, 0],
  ],

  critters: [
    { model: 'gull', x: 30, y: 16, z: -8, anim: 'circle', radius: 14, speed: 0.4 },
    { model: 'gull', x: 140, y: 18, z: -10, anim: 'circle', radius: 18, speed: -0.3 },
  ],

  signs: [
    { x: 21, y: 0, z: -3.6, w: 7, h: 2.8, lift: 1.4, text: 'UPSIDE DOWN!', sub: 'rainbow curtains flip you over', bg: ['#b76ef0', '#6a2a9a'] },
  ],

  props: [
    ['cloudCastle', 85, 0, -22, 3, 0], ['cloudCastle', 30, -6, -18, 2.2, 0.3], ['cloudCastle', 190, 6, -12, 1.8, 0],
    ['balloon', -10, 0, -2.4, 1.2], ['balloon', 60, 0, -2.4, 1.1], ['balloon', 66, 0, 12, 1.3], ['balloon', 170, 0, -2.4, 1.1],
  ],

  exit: [200, 6, 0, Math.PI],
};
