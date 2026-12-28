// New ways in. Most worlds used to begin with the same side-scrolling view; these give many of them
// an arrival of their own, seen through a different camera: a rocket ride down to the Moon, a run
// down the canyon trail, a hedge garden in front of the castle.
//
// Each one is a short stretch added in front of a world (at x < 0, ending where the world used to
// begin), so the worlds themselves stay as they were built. `change` adjusts the old beginning
// instead, for the two worlds whose own first stretch simply looks better from another angle.
import { ground, block, pillar, pen, ramp } from './kit.js';

// Low rails along both edges of a road, with invisible walls above so a hop can't tip you out.
const edges = (x0, x1, half, top = 0, style = 'rail') => [-half, half - 0.3].flatMap((z) => [
  block(x0, top, z, x1, top + 0.7, z + 0.3, style),
  { b: [x0, top, z, x1, top + 9, z + 0.3], invisible: true },
]);
const plain = (p) => ({ ...p, noScatter: true });
const line = (x0, y0, z0, x1, y1, z1, n, arc) => ({ line: [[x0, y0, z0], [x1, y1, z1], n], ...(arc ? { arc } : {}) });
// A star at the middle of every ring, and a few on the way to the next.
const through = (hoops, end) => hoops.flatMap((h, i) => {
  const n = hoops[i + 1] || end;
  return [[h.x, h.y - 0.8, h.z], line(h.x + 2.5, h.y - 0.8, h.z, n.x - 2.5, n.y - 0.8, n.z, 3)];
});
const RING = ['#ffe14d', '#ff8fc8', '#7fe3f5', '#62d66b', '#ffa53a', '#b76ef0'];
const rings = (...at) => at.map(([x, y, z], i) => ({ x, y, z, color: RING[i % RING.length] }));
const ride = (x0, x1) => ({ b: [x0, -4, -12, x1, 30, 12], view: 'rail', gate: false });

const moonRings = rings([-67, 4, 0], [-55, 7, -3], [-43, 9, 0], [-31, 7, 3], [-21, 4, 0]);
const cometRings = rings([-65, 4, 0], [-54, 6, 3], [-43, 4, 0], [-32, 6.5, -3], [-21, 4, 0]);
const starRings = rings([-69, 4.5, 0], [-57, 7.5, 3], [-45, 6, 0], [-33, 8, -3], [-22, 4.5, 0]);
const cloudRings = rings([-65, 5, 0], [-54, 8.5, -3], [-43, 11, 0], [-31, 8, 3], [-20, 4, 0]);

export const OPENINGS = {
  // ---- Chase runs ---------------------------------------------------------------------------
  // Down the canyon trail, with a dry creek to hop over.
  canyon: {
    spawn: [-74, 0.2, 0],
    zone: { b: [-80, -14, -7, -14, 40, 7], view: 'chase', gate: false },
    platforms: [
      ground(-80, -51, -4.5, 4.5, 0, 'path'), ground(-47.5, -14, -4.5, 4.5, 0, 'path'),
      ...edges(-80, -51, 4.5), ...edges(-47.5, -14, 4.5),
      block(-63, 0, -4.2, -61.4, 1, -0.6, 'stone'), block(-39, 0, 0.6, -37.4, 1, 4.2, 'stone'), block(-28, 0, -4.2, -26.4, 1, 0.4, 'stone'),
    ],
    rollers: [{ from: [-16, 0.5, 2.6], to: [-78, 0, 2.6], every: 4.5, speed: 5 }, { from: [-16, 0.5, -2.6], to: [-78, 0, -2.6], every: 4.5, speed: 5, offset: 2.2 }],
    enemies: [['crab', -56, 0, 1.5, { range: 2 }], ['crab', -33, 0, -1.5, { range: 2 }], ['bee', -22, 1.6, 0]],
    sparkles: [line(-70, 0.3, 0, -58, 0.3, 2, 6), line(-52, 0.6, 0, -46.5, 0.6, 0, 4, 1.6), line(-44, 0.3, 0, -36, 0.3, -2.4, 5), line(-31, 0.3, 0, -25, 0.3, 2.4, 4), line(-22, 0.3, 0, -16, 0.3, 0, 4)],
    props: [['mesa', -66, -12, -20, 4.4], ['mesa', -50, -12, 21, 5], ['mesa', -36, -12, -21, 5], ['mesa', -20, -12, 20, 4.2], ['cactus', -76, 0, -3.4, 1], ['cactus', -76, 0, 3.4, 1.1]],
  },
  // The road up to the volcano, over two streams of lava.
  volcano: {
    spawn: [-74, 0.2, 0],
    zone: { b: [-80, -20, -7, -12, 40, 7], view: 'chase', gate: false },
    platforms: [
      ground(-80, -57, -4.5, 4.5, 0, 'path'), ground(-53.5, -33, -4.5, 4.5, 0, 'path'), ground(-29.5, -8, -4.5, 4.5, 0, 'path'),
      ...edges(-80, -57, 4.5, 0, 'stone'), ...edges(-53.5, -33, 4.5, 0, 'stone'), ...edges(-29.5, -12, 4.5, 0, 'stone'),
      block(-67, 0, 0.6, -65.4, 1, 4.2, 'stone'), block(-44, 0, -4.2, -42.4, 1, -0.6, 'stone'),
    ],
    hazards: [{ b: [-57, -3, -4.5, -53.5, -0.35, 4.5], kind: 'lava' }, { b: [-33, -3, -4.5, -29.5, -0.35, 4.5], kind: 'lava' }],
    traps: [{ kind: 'eruption', x: -48, y: 0, z: 2.2, r: 1.2, h: 6, period: 3.6, offset: 0 }, { kind: 'eruption', x: -38, y: 0, z: -2.2, r: 1.2, h: 6, period: 3.6, offset: 1.2 }, { kind: 'eruption', x: -22, y: 0, z: 2.2, r: 1.2, h: 6, period: 3.6, offset: 2.4 }],
    enemies: [['ember', -61, 0, -1.5, { range: 2 }], ['ember', -40, 0, 1.5, { range: 2 }], ['bat', -20, 2, -1]],
    sparkles: [line(-70, 0.3, 0, -62, 0.3, -2.2, 5), line(-58, 0.6, 0, -52.5, 0.6, 0, 4, 1.6), line(-50, 0.3, -1.6, -40, 0.3, 1.8, 6), line(-34, 0.6, 0, -28.5, 0.6, 0, 4, 1.6), line(-26, 0.3, -1.8, -15, 0.3, 0, 6)],
    props: [['volcanoRock', -76, 0, -3.4, 1], ['volcanoRock', -76, 0, 3.4, 1.1], ['volcanoRock', -66, -16, -20, 12], ['volcanoRock', -50, -16, 21, 14], ['volcanoRock', -34, -16, -21, 13], ['volcanoRock', -20, -16, 20, 11]],
  },
  // Whee! A belly slide down the snowy hill above the lolly pools.
  popsicle: {
    spawn: [-76, 15.6, 0],
    zone: { b: [-82, -20, -8, -12, 40, 8], view: 'chase', gate: false },
    platforms: [
      plain(ground(-82, -70, -4.5, 4.5, 15.4, 'grass')), ramp(-70, -52, -4.5, 4.5, 15.4, 10, 'grass'), plain(ground(-52, -44, -4.5, 4.5, 10, 'grass')),
      ramp(-44, -24, -4.5, 4.5, 10, 3.6, 'grass'), plain(ground(-24, -8, -4.5, 4.5, 3.6, 'grass')),
      ...edges(-82, -70, 4.5, 15.4), ...edges(-52, -44, 4.5, 10), ...edges(-24, -12, 4.5, 3.6),
      ...[-4.5, 4.2].flatMap((z) => [ramp(-70, -52, z, z + 0.3, 16.1, 10.7, 'rail'), ramp(-44, -24, z, z + 0.3, 10.7, 4.3, 'rail'), { b: [-82, 3, z, -12, 28, z + 0.3], invisible: true }]),
    ],
    fields: [{ b: [-70, 8, -4.5, -52, 18, 4.5], kind: 'slide', dir: 0, strength: 13 }, { b: [-44, 2, -4.5, -24, 13, 4.5], kind: 'slide', dir: 0, strength: 13 }],
    enemies: [['blob', -48, 10, 2, { range: 1.5 }], ['bat', -34, 9, -1.5], ['blob', -19, 3.6, -1.5, { range: 2 }]],
    sparkles: [line(-68, 15.3, 0, -54, 11, 2.4, 7), line(-50, 10.3, 0, -45, 10.3, -1.5, 3), line(-42, 9.8, -2, -26, 4.7, 2, 8), line(-22, 3.9, 0, -14, 3.9, 0, 4)],
    props: [['snowyPine', -74, 15.4, -3.4, 1.1], ['snowyPine', -74, 15.4, 3.4, 1], ['snowman', -80, 15.4, 2, 1]],
    center: [130, 0, 0],
  },
  // The dunes were always for sledging: the same slope, seen from behind the sledge.
  egypt: {
    change: (l) => {
      l.zones[0] = { b: l.zones[0].b, view: 'chase', gate: false };
      l.enemies = l.enemies.map((e) => (e[1] === 26 ? ['blob', 26, e[2], -1.4, { range: 1 }] : e)); // (no stopping on a sledge: leave a way past)
      l.rollers = l.rollers.map((r) => (r.from[0] === 46 ? { ...r, from: [46, r.from[1], 1.4], to: [22, 1, 1.4] } : r));
      l.platforms.push(...[-3, 2.7].flatMap((z) => [
        block(-12, 8, z, 0, 8.6, z + 0.3, 'rail'), ramp(0, 16, z, z + 0.3, 8.6, 1.6, 'rail'), block(16, 1, z, 21, 1.6, z + 0.3, 'rail'), ramp(21, 30, z, z + 0.3, 1.6, 5.6, 'rail'),
        block(30, 5, z, 33, 5.6, z + 0.3, 'rail'), ramp(33, 43, z, z + 0.3, 5.6, 2.6, 'rail'), block(43, 2, z, 46, 2.6, z + 0.3, 'rail'),
        { b: [-12, 0, z, 46, 22, z + 0.3], invisible: true },
      ]));
    },
  },

  // ---- Sky rides ----------------------------------------------------------------------------
  // Blast off! Through the stars and down onto the Moon.
  moon: {
    spawn: [-78, 0.2, 0],
    zone: ride(-86, -14),
    platforms: [plain(ground(-86, -73, -3, 3, 0, 'path'))],
    hoops: moonRings,
    enemies: [['jelly', -52, 8, 3], ['bat', -40, 11, -3], ['jelly', -28, 7, -2]],
    sparkles: [...through(moonRings, { x: -14, y: 2.5, z: 0 })],
    props: [['planet', -62, 12, -20, 3.2], ['planet', -30, 6, 19, 2.4], ['moonRock', -57, 3, 4, 1.6], ['moonRock', -40, 6, 7, 1.4], ['moonRock', -30, 4, -7, 1.8], ['crystals', -80, 0, -2.4, 1], ['crystals', -80, 0, 2.4, 1]],
  },
  // Ride along with the Candy Comet.
  candy: {
    spawn: [-76, 0.2, 0],
    zone: ride(-84, -12),
    platforms: [plain(ground(-84, -71, -3, 3, 0, 'candy')), ground(-16, -8, -3, 3, 0, 'grass')],
    hoops: cometRings,
    enemies: [['bee', -50, 6, 2], ['bee', -39, 5, -3], ['bat', -28, 8, 0]],
    sparkles: [...through(cometRings, { x: -14, y: 2, z: 0 })],
    props: [['balloon', -62, 2, -8, 1.5], ['balloon', -52, 9, 9, 1.6], ['balloon', -40, 1, 8, 1.4], ['balloon', -30, 10, -9, 1.6], ['lollipopTree', -80, 0, -2.2, 0.9], ['lollipopTree', -80, 0, 2.2, 0.9]],
    checkpoints: [[-6, 0, -1.8]],
  },
  // In between the planets to the observatory.
  observatory: {
    spawn: [-80, 0.2, 0],
    zone: ride(-88, -12),
    platforms: [plain(ground(-88, -75, -3, 3, 0, 'stone')), ground(-16, -8, -3, 3, 0, 'grass')],
    hoops: starRings,
    enemies: [['jelly', -55, 6, -3], ['shard', -43, 9, 2], ['jelly', -32, 7, 3]],
    sparkles: [...through(starRings, { x: -14, y: 2, z: 0 })],
    props: [['planet', -66, 4, 19, 3], ['planet', -44, 13, -20, 3.6], ['planet', -24, 3, 17, 2.2], ['telescope', -84, 0, -1.8, 1], ['moonRock', -52, 3, 7, 1.6], ['moonRock', -34, 4, -8, 1.8]],
  },
  // Up, up through the clouds to the kingdom.
  sky: {
    spawn: [-76, 0, 0],
    zone: ride(-84, -14),
    platforms: [ground(-84, -71, -3, 3, 0, 'cloud'), ground(-18, -12, -3, 3, 0, 'cloud')],
    hoops: cloudRings,
    enemies: [['bee', -49, 11, 2], ['bat', -37, 12, -3], ['bee', -26, 7, 0]],
    sparkles: [...through(cloudRings, { x: -14, y: 2, z: 0 })],
    props: [['balloon', -70, 5, 8, 1.8], ['balloon', -58, 3, -8, 1.6], ['balloon', -46, 6, 9, 1.8], ['balloon', -36, 14, -10, 1.8], ['cloudCastle', -48, 4, -26, 2]],
  },

  // ---- Over the shoulder --------------------------------------------------------------------
  // The Scribble King's front garden: hedges to weave between, and guards among the flowers.
  castle: {
    spawn: [-56, 0.2, 0],
    zone: { b: [-62, -20, -14, -12, 40, 14], view: 'shoulder', gate: false },
    platforms: [
      ground(-62, -12, -12, 12, 0, 'grass'), ...pen(-62, -12, -12, 12, 1.4, 'hedge', [['e', -3, 3]]),
      block(-46, 0, -11.7, -44.4, 2.2, 2, 'hedge'), block(-34, 0, -2, -32.4, 2.2, 11.7, 'hedge'), block(-22, 0, -11.7, -20.4, 2.2, 1.5, 'hedge'),
      pillar(-39, 6, 1.2, 1.1, 'stone', -5), pillar(-27, -7, 1.2, 1.1, 'stone', -5), pillar(-27, -7, 0.5, 2, 'stone', 1.1),
    ],
    enemies: [['crab', -40, 0, 6.5, { range: 2 }], ['eraser', -28, 0, -6, { range: 3 }], ['bat', -17, 3, 4]],
    sparkles: [line(-52, 0.3, 0, -47, 0.3, 6, 4), line(-44, 0.3, 7, -38, 0.3, 0, 4), line(-37, 0.3, -5, -31, 0.3, -6, 4), line(-29, 0.3, -2, -23, 0.3, 6, 4), line(-19, 0.3, 5, -13, 0.3, 0, 4)],
    hearts: [[-39, 1.1, 6]],
    props: [['banner', -12.8, 0, -4, 1.2, 0], ['banner', -12.8, 0, 4, 1.2, 0], ['torch', -45.2, 2.2, 1.4, 0.9], ['torch', -33.2, 2.2, -1.4, 0.9], ['torch', -21.2, 2.2, 0.9, 0.9]],
    checkpoints: [],
  },
  // A jungle trail between old stone heads.
  jungle: {
    spawn: [-56, 0.2, 0],
    zone: { b: [-62, -20, -12, -12, 40, 12], view: 'shoulder', gate: false },
    platforms: [
      ground(-62, -10, -9, 9, 0, 'grass'),
      { b: [-62, 0, -9.3, -10, 8, -9], invisible: true }, { b: [-62, 0, 9, -10, 8, 9.3], invisible: true }, { b: [-62.3, 0, -9, -62, 8, 9], invisible: true },
      block(-47, 0, -8.7, -45.5, 1, 2.5, 'temple'), block(-37, 0, -2.5, -35.5, 1, 8.7, 'temple'), block(-27, 0, -3, -23, 1.2, 3, 'temple'), block(-26, 1.2, -2, -24, 2.4, 2, 'temple'),
    ],
    enemies: [['hopper', -41, 0, 0, { range: 3 }], ['vine', -31, 0, -5], ['vine', -31, 0, 5], ['bee', -19, 2, 3]],
    sparkles: [line(-52, 0.3, 0, -47.5, 0.3, 5, 4), line(-44, 0.3, 4, -38, 0.3, -5, 5), line(-34, 0.3, -5, -29, 0.3, 0, 4), line(-25.6, 2.7, 0, -24.4, 2.7, 0, 2), line(-20, 0.3, 0, -13, 0.3, 0, 5)],
    hearts: [[-25, 2.4, 0]],
    props: [['stoneHead', -50, 0, -7, 1.2, 0], ['stoneHead', -34, 0, 7.2, 1.2, 0], ['stoneHead', -17, 0, -7, 1.3, 0], ['bigLeaf', -54, 0, 7, 1.2], ['bigLeaf', -40, 0, -7.6, 1.2], ['fern', -29, 0, 7.6, 1.2], ['bigLeaf', -21, 0, 7.6, 1.3], ['fern', -58, 0, -6, 1.3]],
  },
  // The lane to the county fair, between the haystacks.
  farm: {
    spawn: [-54, 0, 0],
    zone: { b: [-60, -10, -12, -14, 30, 12], view: 'shoulder', gate: false },
    platforms: [
      ground(-60, -12, -10, 10, 0, 'path'), ...pen(-60, -10, -14, 10, 0.9, 'rail', [['e', -10, 10]]),
      { b: [-60, 0.9, -10, -12, 5, -9.7], invisible: true }, { b: [-60, 0.9, 9.7, -12, 5, 10], invisible: true },
      block(-46, 0, -6, -43.6, 1.1, -3.6, 'cardboard'), block(-43.6, 0, -6, -41.2, 2.2, -3.6, 'cardboard'), block(-36, 0, 3, -33.6, 1.1, 8, 'cardboard'), block(-27, 0, -7, -24.6, 1.1, 0, 'cardboard'), block(-24.6, 0, -7, -22.2, 2.2, -4, 'cardboard'),
    ],
    enemies: [['hopper', -39, 0, 1, { range: 3 }], ['crow', -31, 4, 0], ['blob', -20, 0, 3, { range: 3 }]],
    sparkles: [line(-50, 0.3, 0, -44, 0.3, 2, 4), line(-43, 2.5, -4.8, -41.8, 2.5, -4.8, 2), line(-39, 0.3, 0, -32, 0.3, -2, 5), line(-30, 0.3, 3, -23, 0.3, 3, 4), line(-20, 0.3, 0, -14, 0.3, 0, 4)],
    hearts: [[-23.4, 2.2, -5.5]],
    critters: [{ model: 'cow', x: -50, y: 0, z: -14, anim: 'graze', yaw: 0.4 }, { model: 'cow', x: -34, y: 0, z: 14, anim: 'graze', yaw: 2.4 }, { model: 'pig', x: -47, y: 0, z: 5, anim: 'waddle', scale: 0.9 }, { model: 'pig', x: -29, y: 0, z: -6, anim: 'graze', scale: 0.8, yaw: 1 }],
    props: [['barn', -30, 0, -20, 1.2, 0], ['sunflower', -56, 0, -8.4, 1.2], ['sunflower', -38, 0, -8.6, 1.2], ['sunflower', -18, 0, -8.4, 1.2], ['sunflower', -52, 0, 8.6, 1.2], ['sunflower', -26, 0, 8.6, 1.2], ['haybale', -57, 0, 6, 1.1], ['haybale', -18, 0, 7.6, 1.1]],
  },

  // ---- Top down -----------------------------------------------------------------------------
  // Hop from sandbank to sandbank out across the lagoon.
  lagoon: {
    spawn: [-54, 0.2, 0],
    zone: { b: [-62, -20, -14, -12, 40, 14], view: 'top', gate: false },
    platforms: [
      ground(-60, -48, -5, 5, 0, 'grass'), ground(-46.2, -39.6, -8, -1, 0, 'grass'), ground(-45.6, -38.6, 0.8, 7.6, 0, 'path'), ground(-37, -31, -5, 5, 0, 'grass'),
      ground(-29.6, -24.4, -5, 3, 0, 'path'), ground(-23.2, -12, -5, 5, 0, 'grass'),
    ],
    springs: [[-42, 0, 5, 13]],
    enemies: [['crab', -43, 0, -5, { range: 1.5 }], ['crab', -34, 0, 2, { range: 2 }], ['jelly', -27, 1.4, -4.5]],
    sparkles: [line(-52, 0.3, 0, -48.5, 0.3, -2, 3), line(-45, 0.3, -3, -42, 0.3, -3, 3), line(-42, 2.4, 5, -42, 5, 5, 3), line(-36, 0.3, 0, -32, 0.3, 0, 3), line(-28.6, 0.3, 0, -26, 0.3, 0, 2), line(-22, 0.3, 0, -14, 0.3, 0, 5)],
    hearts: [[-33, 0, -4]],
    checkpoints: [[-35, 0, 3.6]],
  },
  // Which way through the boxes? A dark corner of the attic, from above.
  attic: {
    spawn: [-50, 0.2, 0],
    zone: { b: [-56, -20, -13, -12, 40, 13], view: 'top', gate: false },
    platforms: [
      plain(ground(-56, -8, -11, 11, 0, 'path')), ...pen(-56, -11, -12, 11, 2.2, 'cardboard', [['e', -3, 3]]),
      block(-46, 0, -10.7, -44.6, 1.8, 4, 'cardboard'), block(-38, 0, -4, -36.6, 1.8, 10.7, 'cardboard'), block(-36.6, 0, -4, -31, 1.8, -2.6, 'cardboard'),
      block(-29, 0, -10.7, -27.6, 1.8, -5.5, 'cardboard'), block(-29, 0, -2, -27.6, 1.8, 10.7, 'cardboard'), block(-20, 0, -10.7, -18.6, 1.8, 0.5, 'cardboard'), block(-20, 0, 4.5, -18.6, 1.8, 10.7, 'cardboard'),
    ],
    enemies: [['ghost', -41, 0.6, 0], ['ghost', -33, 0.6, -7], ['blob', -23, 0, 5, { range: 2.5 }]],
    sparkles: [line(-48.5, 0.3, 2, -47.5, 0.3, 7.5, 3), line(-42, 0.3, 6, -41, 0.3, -7, 5), line(-37, 0.3, -7.5, -31, 0.3, -7.5, 4), line(-34, 0.3, 2, -31.5, 0.3, 8, 4), line(-25, 0.3, -3, -22, 0.3, 2.5, 4), line(-17, 0.3, 2, -12, 0.3, 0, 3)],
    hearts: [[-34, 0, 8.6]],
    arrows: [[-47.8, 0, 6.5, 0], [-38.5, 0, -7.6, 0], [-28.3, 0, -3.8, 0], [-19.3, 0, 2.5, 0]],
    props: [['trunk', -53, 0, -8, 1.2, 0.4], ['atticLamp', -54, 0, 9, 1.2], ['rockingChair', -42, 0, 9, 1.1], ['atticLamp', -33, 0, -1.4, 1], ['trunk', -24, 0, -8.6, 1.2, 2], ['cobweb', -55.4, 1.4, -10.4, 1.2], ['atticLamp', -15, 0, 9, 1.2]],
    checkpoints: [[-6, 0, -1.8]],
  },
  // The shoe-box streets on the way to the skyway.
  shoebox: {
    spawn: [-54, 0.2, 0],
    zone: { b: [-60, -20, -14, -12, 40, 14], view: 'top', gate: false },
    platforms: [
      plain(ground(-60, -8, -12, 12, 0, 'path')), ...pen(-60, -12, -12, 12, 0.9, 'rail', [['e', -3, 3]]),
      block(-50, 0, -9, -44, 2.4, -3, 'cardboard'), block(-50, 0, 3, -44, 1.2, 9, 'cardboard'), block(-40, 0, -4, -35, 1.2, 4, 'cardboard'), block(-39, 1.2, -3, -36, 2.4, 3, 'cardboard'),
      block(-30, 0, -11.7, -25, 2.6, -2.2, 'cardboard'), block(-30, 0, 2.2, -25, 2.6, 11.7, 'cardboard'), block(-21, 0, -2, -17, 1.2, 2, 'cardboard'),
    ],
    enemies: [['lace', -42, 0, -7, { range: 3 }], ['lace', -42, 0, 7, { range: 3 }], ['bee', -32, 2, 0], ['lace', -21, 0, 7, { range: 3 }]],
    sparkles: [line(-52, 0.3, 0, -42, 0.3, 0, 6), line(-49, 1.5, 6, -45, 1.5, 6, 3), line(-38.4, 2.7, 0, -36.6, 2.7, 0, 2), line(-33, 0.3, 0, -23, 0.3, 0, 5), line(-22, 0.3, 5, -14, 0.3, 1, 5)],
    hearts: [[-37.5, 2.4, 0]],
    props: [['shoebox', -56, 0, -9, 1.4, 0.3], ['shoebox', -33, 0, 9.4, 1.4, 1.2], ['sneaker', -47, 2.4, -6, 1.2, 0.6], ['spool', -56, 0, 8.6, 1.4], ['spool', -21, 0, -9, 1.4], ['sneaker', -27.5, 2.6, 7, 1.2, 2.2], ['shoebox', -15, 0, 9, 1.4, 0.8]],
  },

  // ---- Dioramas -----------------------------------------------------------------------------
  // The space dock: stepping from asteroid to asteroid.
  cosmic: {
    spawn: [-54, 0.2, 0],
    zone: { b: [-60, -20, -14, -12, 40, 14], view: 'iso', gate: false },
    platforms: [
      ground(-60, -47, -6, 6, 0, 'stone'), ground(-44.5, -38, -10, -3, 0, 'path'), ground(-44, -38.5, 2.5, 8.5, 0.8, 'stone'), ground(-35.6, -27, -6, 6, 0, 'stone'), pillar(-31, 0, 1.4, 1.4, 'path', -5),
      ground(-24.6, -10, -7, 7, 0, 'stone'), ...pen(-60, -6, -47, 6, 0.6, 'rail', [['e', -6, 6]]),
    ],
    enemies: [['crab', -41, 0, -6.5, { range: 1.6 }], ['jelly', -36.5, 1.6, 5], ['crystal', -29, 0, 3, { range: 1.5 }], ['crab', -19, 0, -3, { range: 2.5 }]],
    sparkles: [line(-52, 0.4, 0, -48, 0.4, 0, 3), line(-43, 0.4, -6.5, -39, 0.4, -6.5, 3), line(-42, 1.2, 5.5, -40, 1.2, 5.5, 2), line(-34, 0.4, -3, -28, 0.4, -3, 3), line(-23, 0.4, 0, -14, 0.4, 0, 5)],
    hearts: [[-31, 1.4, 0]],
    props: [['crystals', -58, 0, -4.6, 1.3], ['crystals', -58, 0, 4.6, 1.2], ['moonRock', -33, 0, 5, 1.3], ['crystals', -22, 0, 5.6, 1.4], ['moonRock', -16, 0, -5.8, 1.4], ['planet', -44, 4, -24, 3]],
  },
  // The fairground square outside the clockwork carnival.
  clockwork: {
    spawn: [-52, 0.2, 0],
    zone: { b: [-58, -20, -14, -12, 40, 14], view: 'iso', gate: false },
    platforms: [
      plain(ground(-58, -8, -12, 12, 0, 'path')), ...pen(-58, -12, -12, 12, 0.9, 'rail', [['e', -3, 3]]),
      block(-44, 0, -8, -39, 1.1, -3, 'wood'), block(-43, 1.1, -7, -40, 2.2, -4, 'wood'), block(-30, 0, 2, -25, 1.1, 8, 'wood'), block(-22, 0, -9, -18, 1.1, -4, 'wood'),
    ],
    launchers: [{ x: -36, y: 0, z: 3, w: 2.4, d: 2.4, power: 15, color: '#e8453c', model: 'drum' }, { x: -24, y: 0, z: -1, w: 2.4, d: 2.4, power: 15, color: '#2f7fe0', model: 'drum' }],
    enemies: [['gear', -47, 0, 4, { range: 3 }], ['gear', -33, 0, -5, { range: 3 }], ['moth', -21, 3, 4]],
    sparkles: [line(-50, 0.3, 0, -44, 0.3, 1, 4), line(-42.4, 2.5, -5.5, -40.6, 2.5, -5.5, 2), line(-36, 2.5, 3, -36, 5.5, 3, 3), line(-29, 1.4, 5, -26, 1.4, 5, 2), line(-24, 2.5, -1, -24, 5.5, -1, 3), line(-20, 0.3, 0, -13, 0.3, 0, 4)],
    hearts: [[-41.5, 2.2, -5.5]],
    fireworks: [{ x: -34, y: 11, z: -8, every: 2.4, spread: 18 }],
    props: [['bigGear', -52, 0, -10, 1.4, 0], ['clockTower', -32, 0, -10, 1.2, 0], ['bigGear', -15, 0, -10, 1.3, 0], ['balloon', -48, 2, 10, 1.2], ['balloon', -20, 2, 10, 1.2], ['streetlamp', -55, 0, 9, 1.1]],
  },
  // A sunny Venetian square, full of pigeons.
  venice: {
    spawn: [-54, 0.4, 0],
    zone: { b: [-62, -10, -16, -14, 30, 16], view: 'iso', gate: false },
    platforms: [
      ground(-60, -12, -13, 13, 0.4, 'path'), ...pen(-60, -13, -14, 13, 1.1, 'stone', [['e', -3, 3]]),
      block(-47, 0.4, 3, -43, 1.5, 7, 'stone'), block(-46, 1.5, 4, -44, 2.6, 6, 'stone'), block(-36, 0.4, -9, -32, 1.5, -5, 'wood'), block(-26, 0.4, 3, -22, 1.5, 9, 'wood'),
      ...[-40, -34, -28, -22].map((x) => block(x - 0.35, 0.4, -12, x + 0.35, 4.4, -11.3, 'stone')), block(-41, 4.4, -12.4, -21, 5, -11, 'brick'),
    ],
    enemies: [['blob', -49, 0.4, -4, { range: 3 }], ['crab', -38, 0.4, 0, { range: 3 }], ['blob', -28, 0.4, -4, { range: 3 }], ['bat', -20, 4, 3]],
    sparkles: [line(-51, 0.7, 0, -45, 0.7, 0, 4), line(-45.6, 2.9, 5, -44.4, 2.9, 5, 2), line(-41, 0.7, 2, -35, 0.7, -2, 4), line(-35, 1.8, -7, -33, 1.8, -7, 2), line(-30, 0.7, 0, -23, 0.7, 0, 4), line(-20, 0.7, 0, -14, 0.7, 0, 4)],
    hearts: [[-24, 1.5, 6]],
    critters: [-52, -48, -41, -38, -30, -26, -19].map((x, i) => ({ model: 'pigeon', x, y: 0.4, z: [5, -8, 8, -4, 9, -7, -4][i], anim: 'hop', scale: 0.8, yaw: i })),
    props: [['veniceHouse', -50, 0.4, -17, 1.2, 0], ['veniceHouse', -18, 0.4, -17, 1.2, 0], ['lamp', -56, 0.4, 9, 1], ['lamp', -40, 0.4, 11, 1], ['lamp', -17, 0.4, 10, 1], ['pottedPlant', -58, 0.4, -9, 1.2], ['pottedPlant', -31, 0.4, 11, 1.2]],
  },
  // The village green under the mountain (the side view starts at the cable car).
  alps: {
    change: (l) => {
      const [first, ...rest] = l.zones;
      l.zones = [{ b: [-14, -10, -18, 14, 45, 8], view: 'iso', gate: false }, { ...first, b: [14, ...first.b.slice(1)], gate: true }, ...rest];
      l.platforms.push({ b: [-12, 0, 2.7, 14, 6, 3], invisible: true }, { b: [-12, 0, -9.3, 14, 6, -9], invisible: true }, { b: [-12.3, 0, -9, -12, 6, 3], invisible: true });
      l.enemies.push(['blob', 3, 0, -6, { range: 2 }]);
      l.sparkles.push(line(-5, 0.3, -6, 4, 0.3, -7, 5));
    },
  },

  // ---- First person ---------------------------------------------------------------------------
  // A walk down the garden path, between flowers taller than you are.
  glasshouse: {
    spawn: [-42, 0.2, 0],
    zone: { b: [-48, -20, -8, -12, 40, 8], view: 'first', gate: false },
    platforms: [
      plain(ground(-48, -8, -5, 5, 0, 'path')), block(-48, 0, -5, -12, 2.6, -4.2, 'hedge'), block(-48, 0, 4.2, -12, 2.6, 5, 'hedge'), block(-48.8, 0, -5, -48, 2.6, 5, 'hedge'),
      block(-34, 0, -4.2, -32.8, 2.6, 0.4, 'hedge'), block(-23, 0, -0.4, -21.8, 2.6, 4.2, 'hedge'),
    ],
    enemies: [['bee', -29, 1.2, 2], ['vine', -25, 0, 2.6], ['bee', -17, 1.4, -1]],
    sparkles: [line(-39, 0.3, 0.5, -34, 0.3, 2.4, 3), line(-31, 0.3, 1, -25, 0.3, -2, 4), line(-21, 0.3, -2, -13, 0.3, 0, 5)],
    props: [['bigFlower', -40, 0, -3.2, 1.1], ['bigFlower', -36, 0, 3.4, 1.2], ['bigFlower', -29, 0, -3.2, 1.3], ['bigFlower', -26, 0, 3.6, 1.1], ['bigFlower', -18, 0, 3.2, 1.3], ['bigFlower', -15, 0, -3.4, 1.1], ['wateringCan', -30.5, 0, 3.4, 1.1, 0.6]],
  },
  // Into the mountain, with crystals glowing in the dark.
  crystal: {
    spawn: [-42, 0.2, 0],
    zone: { b: [-48, -20, -8, -12, 40, 8], view: 'first', gate: false },
    platforms: [
      plain(ground(-48, -8, -5, 5, 0, 'grass')), block(-48, 0, -5.4, -13, 5, -4, 'stone'), block(-48, 0, 4, -13, 5, 5.4, 'stone'), block(-49, 0, -5.4, -48, 5, 5.4, 'stone'),
      plain({ ...block(-49, 5, -5.4, -13, 6.4, 5.4, 'grass'), noCamera: true }),
      block(-35, 0, -4, -33.6, 5, -0.4, 'stone'), block(-26, 0, 0.4, -24.6, 5, 4, 'stone'), block(-19, 0, -4, -17.6, 5, -0.6, 'stone'),
    ],
    enemies: [['moth', -31, 1.6, 0], ['shard', -22, 1.4, -1.5]],
    sparkles: [line(-39, 0.3, 0, -34, 0.3, 2, 4), line(-31, 0.3, 1.5, -26, 0.3, -2, 4), line(-23, 0.3, -1.5, -18, 0.3, 2, 4)],
    props: [['crystals', -40, 0, -3.3, 1.1], ['crystals', -37, 0, 3.3, 1.2], ['crystals', -30, 0, -3.2, 1.2], ['crystals', -28, 0, 3.4, 1], ['crystals', -22, 0, 3.2, 1.2], ['caveMushroom', -32.4, 0, 3.3, 1], ['caveMushroom', -23, 0, -3.4, 1.1], ['crystals', -15, 0, -3.2, 1.1], ['stalagmite', -45, 0, 3.2, 1]],
  },
  // The giant's worktop, at the height of a crumb.
  kitchen: {
    spawn: [-46, 0, 0],
    zone: { b: [-52, -12, -10, -14, 30, 10], view: 'first', gate: false },
    platforms: [
      ground(-52, -12, -7, 7, 0, 'grass'), { b: [-52, 0, -7.3, -12, 9, -7], invisible: true }, { b: [-52, 0, 7, -12, 9, 7.3], invisible: true }, { b: [-52.3, 0, -7, -52, 9, 7], invisible: true },
      { b: [-52, 0, -7, -12, 1, -6.6], style: 'rail' }, { b: [-52, 0, 6.6, -12, 1, 7], style: 'rail' },
      block(-38, 0, -6.6, -36, 3.2, -0.6, 'cardboard'), block(-27, 0, 0.4, -25, 3.2, 6.6, 'cardboard'), block(-20, 0, -6.6, -18.4, 1, -1, 'stone'),
    ],
    enemies: [['blob', -33, 0, 1, { range: 2.5 }], ['taffy', -23, 0, -3, { range: 2 }], ['bee', -16, 1.4, 2]],
    sparkles: [line(-43, 0.3, 0, -37, 0.3, 2.4, 4), line(-34, 0.3, 1, -27, 0.3, -2.6, 4), line(-24, 0.3, -1, -15, 0.3, 1.5, 5)],
    props: [['cerealBox', -41, 0, -4.8, 1.2, 0.2], ['milkCarton', -34, 0, 5, 1.2, 0.4], ['apple', -31, 0, -4.8, 1.2], ['mug', -23, 0, 4.8, 1.1], ['saltShaker', -29.5, 0, 4.6, 1.2], ['cupcake', -15.5, 0, -4.8, 1.2], ['apple', -47, 0, 4.8, 1.2]],
  },
};

const LISTS = ['platforms', 'sparkles', 'enemies', 'hearts', 'props', 'springs', 'fields', 'hazards', 'traps', 'rollers', 'launchers', 'hoops', 'critters', 'fireworks', 'arrows'];

// The same world with its new way in.
export function withOpening(level) {
  const o = OPENINGS[level.id];
  if (!o) return level;
  const l = { ...level, zones: [...level.zones] };
  for (const k of LISTS) if (level[k] || o[k]) l[k] = [...(level[k] || []), ...(o[k] || [])];
  if (o.change) { o.change(l); return l; }
  // The old beginning gets a rainbow arch of its own, now that you arrive at it from another view.
  const { gate, ...first } = level.zones[0];
  l.zones = [o.zone, first, ...level.zones.slice(1)];
  l.spawn = o.spawn;
  l.checkpoints = [...(o.checkpoints || []), ...level.checkpoints];
  if (o.center) l.center = o.center;
  return l;
}
