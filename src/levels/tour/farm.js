// County Fair & Farm.
// Side scroller through the farmyard: squelch through the pig pen's mud and bounce off the hay
// bales up the haystacks → a sideways-on (iso) ride on the back of a tractor across a muddy
// field, windmills turning behind → top-down corn maze (a real maze, with crayons hidden in the
// dead ends) → the Scarecrow King in the pumpkin patch, flapping his arms and sending his crows
// → the county fair and the house.
import { ground, block, ledge, pen, rails } from '../kit.js';

// ---- The corn maze: a proper maze, carved the same way every time ------------------------------
const COLS = 12, ROWS = 9, CELL = 4, MX = 100, MZ = -18;
const maze = (() => {
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  // walls[r][c] = { e, s } (true = standing); the west/north walls belong to the neighbour.
  const walls = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => ({ e: true, s: true })));
  const seen = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const stack = [[Math.floor(ROWS / 2), 0]];
  seen[stack[0][0]][0] = true;
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const next = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && a < ROWS && b >= 0 && b < COLS && !seen[a][b]);
    if (!next.length) { stack.pop(); continue; }
    const [a, b] = next[Math.floor(rnd() * next.length)];
    if (a === r) walls[r][Math.min(b, c)].e = false; else walls[Math.min(a, r)][c].s = false;
    seen[a][b] = true;
    stack.push([a, b]);
  }
  return walls;
})();
const open = (r, c, dr, dc) => {
  if (dr === 1) return r < ROWS - 1 && !maze[r][c].s;
  if (dr === -1) return r > 0 && !maze[r - 1][c].s;
  if (dc === 1) return c < COLS - 1 && !maze[r][c].e;
  return c > 0 && !maze[r][c - 1].e;
};
const mid = Math.floor(ROWS / 2);
const cellX = (c) => MX + (c + 0.5) * CELL, cellZ = (r) => MZ + (r + 0.5) * CELL;
// Dead ends, furthest from the way in first: that's where the crayons hide.
const deadEnds = (() => {
  const dist = Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
  const q = [[mid, 0]]; dist[mid][0] = 0;
  while (q.length) {
    const [r, c] = q.shift();
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (open(r, c, dr, dc) && dist[r + dr][c + dc] < 0) { dist[r + dr][c + dc] = dist[r][c] + 1; q.push([r + dr, c + dc]); }
  }
  const ends = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dr, dc]) => open(r, c, dr, dc)).length;
    if (n === 1 && !(r === mid && (c === 0 || c === COLS - 1))) ends.push([r, c, dist[r][c]]);
  }
  return ends.sort((a, b) => b[2] - a[2]);
})();
const H = 3.2, T = 0.4; // corn height, half a wall's thickness
const mazeWalls = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const x0 = MX + c * CELL, z0 = MZ + r * CELL;
  if (maze[r][c].e && c < COLS - 1) mazeWalls.push(block(x0 + CELL - T, 0, z0 - T, x0 + CELL + T, H, z0 + CELL + T, 'hedge'));
  if (maze[r][c].s && r < ROWS - 1) mazeWalls.push(block(x0 - T, 0, z0 + CELL - T, x0 + CELL + T, H, z0 + CELL + T, 'hedge'));
}
// The outside of the maze, with a way in on the west and out on the east.
const gapZ0 = MZ + mid * CELL, gapZ1 = gapZ0 + CELL;
mazeWalls.push(
  block(MX - T, 0, MZ - T, MX + COLS * CELL + T, H, MZ + T, 'hedge'),
  block(MX - T, 0, MZ + ROWS * CELL - T, MX + COLS * CELL + T, H, MZ + ROWS * CELL + T, 'hedge'),
  block(MX - T, 0, MZ, MX + T, H, gapZ0, 'hedge'), block(MX - T, 0, gapZ1, MX + T, H, MZ + ROWS * CELL, 'hedge'),
  block(MX + COLS * CELL - T, 0, MZ, MX + COLS * CELL + T, H, gapZ0, 'hedge'), block(MX + COLS * CELL - T, 0, gapZ1, MX + COLS * CELL + T, H, MZ + ROWS * CELL, 'hedge'),
);
const MAZE_END = MX + COLS * CELL; // 148
const hide = deadEnds.slice(0, 3).map(([r, c]) => [cellX(c), 0, cellZ(r)]);
// Corn poking up along the tops of the maze walls.
const cornTops = [];
for (const w of mazeWalls) {
  const [x0, , z0, x1, , z1] = w.b;
  const len = Math.max(x1 - x0, z1 - z0), alongX = x1 - x0 > z1 - z0;
  for (let i = 0.5; i < len; i += 1.6) cornTops.push(['corn', alongX ? x0 + i : (x0 + x1) / 2, H, alongX ? (z0 + z1) / 2 : z0 + i, 0.75, (i * 2.3) % 6.28]);
}

export default {
  id: 'farm',
  tour: true,
  name: 'County Fair & Farm',
  icon: '🚜',
  intro: 'Bounce the hay, ride the tractor, find your way through the corn maze!',
  theme: 'farm',
  song: 'farm',
  ambience: 'farm',
  music: 'meadow',
  seed: 505,
  spawn: [-8, 0, 0],
  center: [100, 0, 0],
  span: 320,
  waterY: -0.3, // (the backdrop is meadow, just below the fields)

  zones: [
    { b: [-14, -10, -8, 36, 30, 8], view: 'side', lane: 0, gate: false },
    { b: [36, -10, -16, 100, 30, 16], view: 'iso' },
    { b: [100, -10, -20, MAZE_END, 30, 20], view: 'top' },
    { b: [MAZE_END, -10, -17, 190, 30, 17], view: 'shoulder' },
    { b: [190, -10, -8, 214, 30, 8], view: 'side', lane: 0 },
  ],

  platforms: [
    // The farmyard, the pig pen, the haystacks.
    ground(-12, 36, -16, 3, 0, 'grass'), // the farmyard, with the barn and the cows behind
    { ...block(13, 0, -1.6, 15.4, 1.1, 1.6, 'cardboard'), bouncy: 15 },
    block(18, 0, -2, 24, 2.4, 2, 'cardboard'),
    block(20, 2.4, -2, 24, 4.8, 2, 'cardboard'),
    { ...block(27, 0, -1.6, 29.4, 1.1, 1.6, 'cardboard'), bouncy: 13 },
    ledge(29.5, 33, 3.4),
    // The field the tractor crosses.
    ground(36, 100, -22, 18, 0, 'grass'),
    ...rails(36, 100, -14, 14, 'rail', 0.9), // a fence round the field
    block(36, 0, -1.8, 40, 0.8, 1.8, 'wood'), // the loading ramp... a little red step
    // The maze.
    { ...ground(100, MAZE_END, -20, 20, 0, 'grass'), noScatter: true },
    ...mazeWalls,
    // The pumpkin patch arena, and the fair.
    ground(MAZE_END, 190, -16, 16, 0, 'grass'),
    ...pen(MAZE_END, -16, 190, 16, 1.2, 'rail', [['w', -2.5, 2.5], ['e', -3.2, 3.2]]),
    ground(190, 214, -3, 3, 0, 'path'),
  ],

  fields: [
    // Pig-pen mud: slow going.
    { b: [4, 0, -3, 10, 0.9, 3], kind: 'sticky', color: '#7a4a26' },
    // The ploughed field: deep mud all the way across, except on the tractor.
    { b: [42, 0, -14, 96, 0.8, 14], kind: 'sticky', color: '#7a4a26' },
  ],

  rides: [
    { path: [[40, 0.9, 0], [54, 0.9, -5], [70, 0.9, 5], [86, 0.9, -4], [97.5, 0.9, 0]], size: [3.4, 2.2], model: 'tractor', speed: 3.4, start: 'step', returns: 3 },
  ],

  gates: [{ id: 'arena', b: [189.4, 0, -3.2, 190.3, 3.2, 3.2] }],
  boss: { type: 'scarecrow', x: 172, y: 0, z: 0, radius: 13, hp: 12, opens: 'arena' },

  crayons: [
    [22, 4.8, 0],
    [31, 3.4, 0],
    ...hide,
    [205, 0, 0],
  ],

  sparkles: [
    { line: [[-8, 0.6, 0], [3, 0.6, 0], 5] },
    { line: [[5, 0.6, 0], [9, 0.6, 0], 3] },
    { line: [[14, 2.5, 0], [18.5, 3.6, 0], 3], arc: 1 },
    { line: [[44, 2.6, 0], [96, 2.6, 0], 16] },
    { line: [[101, 0.6, 0], [108, 0.6, 0], 3] },
    { line: [[152, 0.6, 0], [160, 0.6, 0], 4] },
    { line: [[192, 0.6, 0], [200, 0.6, 0], 4] },
  ],

  hearts: [[31.5, 3.4, 0], [150, 0, 12], [150, 0, -12]],
  checkpoints: [[-6, 0, -1.8], [38, 0.8, -1], [102, 0, 0], [152, 0, -3], [192, 0, -1.8]],

  enemies: [
    ['blob', 1, 0, 0, { range: 2 }],
    ['crow', 16, 5, 0],
    ['hopper', 33, 0, 0, { range: 1.5 }],
    ['crow', 58, 3.5, 0],
    ['crow', 80, 3.5, 2],
    ['hopper', 66, 0, 10, { range: 3 }],
    ['hopper', cellX(5), 0, cellZ(2), { range: 1 }],
    ['hopper', cellX(8), 0, cellZ(6), { range: 1 }],
    ['crow', 124, 5, -6],
    ['crow', 136, 5, 8],
  ],

  critters: [
    { model: 'pig', x: 6, y: 0, z: -1.8, anim: 'waddle', scale: 0.9, yaw: 0.4 },
    { model: 'pig', x: 8.5, y: 0, z: -2.2, anim: 'graze', scale: 0.8, yaw: 2.6 },
    { model: 'cow', x: -4, y: 0, z: -5.5, anim: 'graze', scale: 1, yaw: 0.2 },
    { model: 'cow', x: 12, y: 0, z: -6, anim: 'graze', scale: 1, yaw: 2.9 },
    { model: 'windmill', x: 30, y: 0, z: -9, scale: 1, yaw: 0, speed: 1 },
    { model: 'windmill', x: 56, y: 0, z: -18, scale: 1.3, yaw: 0.3, speed: 0.8 },
    { model: 'windmill', x: 84, y: 0, z: -19, scale: 1.2, yaw: -0.3, speed: 1.2 },
    { model: 'cow', x: 64, y: 0, z: 16, anim: 'graze', scale: 1, yaw: -1.2 },
    { model: 'pig', x: 90, y: 0, z: 15, anim: 'waddle', scale: 0.9, yaw: 3 },
    { model: 'crow', x: 124, y: 7, z: 0, anim: 'circle', radius: 12, speed: 0.5 },
  ],

  signs: [
    { x: 97, y: 0, z: -6, w: 7, h: 3, lift: 1.6, text: 'CORN MAZE', sub: 'crayons hide in the dead ends!', bg: ['#f2c94c', '#c9954a'], fg: '#3a2a1a' },
    { x: 198, y: 0, z: -4, w: 8, h: 3, lift: 2.2, text: 'COUNTY FAIR', sub: 'blue ribbon hero!', bg: ['#3b6fd0', '#1f3f8a'], lights: true },
  ],

  props: [
    ['barn', 2, 0, -12, 1.1, 0.1], ['haybale', 16, 0, -4, 1], ['haybale', 25, 0, -4.2, 1.1, 1],
    ['fence', 4, 0, 2.6, 1], ['fence', 10, 0, 2.6, 1], ['sunflower', -10, 0, 2.5, 1.1], ['sunflower', -8, 0, 2.6, 1],
    ...[44, 50, 56, 62, 68, 74, 80, 86, 92].flatMap((x) => [['corn', x, 0, -12, 1.1], ['corn', x + 2, 0, -12.5, 1], ['sunflower', x + 1, 0, 12.5, 1.1]]),
    ...cornTops,
    ...[[156, -10], [160, 9], [166, -12], [176, 11], [182, -9], [184, 6], [158, 3], [178, -4]].map(([x, z], i) => ['pumpkin', x, 0, z, 1.2 + (i % 3) * 0.3, i]),
    ['balloon', 196, 0, -3, 1.2], ['balloon', 200, 0, 3, 1.1], ['flagPole', 210, 0, -2.6, 1], ['haybale', 212, 0, 2.4, 1],
  ],

  exit: [208, 0, 0, Math.PI],
};
