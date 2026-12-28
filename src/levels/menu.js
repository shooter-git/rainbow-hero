// The little island behind the title screen.
import { ground, block } from './kit.js';

export default {
  id: 'menu',
  name: 'Home',
  theme: 'meadow',
  seed: 5,
  spawn: [0, 0.2, 0],
  center: [0, 0, 0],
  span: 160,
  waterY: -3,
  zones: [{ b: [-20, -20, -20, 20, 40, 20], view: 'iso', gate: false }],
  platforms: [ground(-8, 8, -7, 7), block(-7, 0, -6.5, -4, 0.8, -3.5, 'wood')],
  autoScatter: false,
  crayons: [[-5.5, 0.8, -5]],
  sparkles: [{ line: [[-4, 0.3, 4], [4, 0.3, 4], 5], arc: 1.2 }],
  enemies: [['blob', 5, 0, 4, { range: 1.5 }]],
  props: [
    ['tree', -6, 0, 3, 1.2], ['tree', 6.5, 0, 5.5, 1.0], ['flower', 1, 0, 5.8, 1.2], ['flower', 2, 0, 6, 1],
    ['tulip', -1.5, 0, 6, 1.1], ['mushroom', 5, 0, -5.5, 1.3], ['mailbox', 2.5, 0, -2.5, 1, 0], ['fence', -2, 0, 6.6, 1, 0],
  ],
  exit: [4.5, 0, -3.5, Math.PI * 0.75],
};
