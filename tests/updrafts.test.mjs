// Nothing in a world may trap the hero. Bubbles, steam and other updrafts hold him up, so he's never
// on the ground, and Jump has to work anyway; and he has to be able to leap out of the water, onto
// a bank or back aboard his boat. This runs the game's own movement code, without the drawing, in
// every updraft and every pool of every world.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { box, hitsAny } from '../src/core/physics.js';
import { cameraYaw } from '../src/core/views.js';
import { Game } from '../src/game/game.js';
import { WorldFeatures } from '../src/game/world.js';
import { LEVELS } from '../src/levels/index.js';
import { rampSlices } from '../src/levels/kit.js';

const STEP = 1 / 120, toBox = (b, extra) => box(...b, extra);
const nothing = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : nothing()), apply: () => undefined });

function play(level, x, y, z, { rides = true } = {}) {
  const solids = [];
  for (const p of level.platforms) {
    if (p.b) solids.push(toBox(p.b, { oneWay: !!p.oneWay, bouncy: p.bouncy || 0 }));
    else if (p.ramp) for (const s of rampSlices(p.ramp)) solids.push(toBox(s));
  }
  // (the jellyfish, at the bottom of their bobbing, where they're most in the way)
  for (const r of rides ? level.rides || [] : []) if (r.bouncy) {
    const [px, py, pz] = r.path[0], [w, d] = r.size;
    solids.push(box(px - w / 2, py - 0.4, pz - d / 2, px + w / 2, py, pz + d / 2, { style: 'ride', bouncy: r.bouncy, oneWay: !!r.through }));
  }
  const fields = level.fields.map((f) => ({ ...f, box: toBox(f.b), look: {} }));
  const zones = level.zones.map((q) => ({ ...q, yaw: q.yaw || 0, box: toBox(q.b) }));
  const zone = zones.find((q) => x >= q.box.min[0] && x < q.box.max[0]);
  const input = {
    stick: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held: {}, taps: new Set(), keyUpEdge: false,
    consume(a) { return this.taps.delete(a); }, pressed: () => false,
  };
  const hero = { x, y, z, hw: 0.34, hd: 0.34, h: 1.7, vx: 0, vy: 0, vz: 0, yaw: 0, heading: 0, facing: 1, onGround: false, coyote: 0, jumpBuffer: 0, ground: null, health: 3, hurt: 0, fireCooldown: 0, firing: 0, zone, stepT: 0, stun: 0, time: 0, speed: 0 };
  const game = Object.assign(Object.create(Game.prototype), {
    hero, input, gravity: 32 * (level.gravity || 1), levelData: level, level: { solids, killY: -100, update() {} },
    rig: { view: zone.view, yaw: cameraYaw(zone.view, zone.yaw, 0), orbit: 0, watchK: 0 }, latch: { apply: () => null },
    planets: { step: () => false }, world: { effects: (h) => WorldFeatures.prototype.effects.call({ fields, gustK: () => 0 }, h), update() {} },
    gear: { step() {}, speedMul: () => 1, gravityMul: () => 1, active: false, launchT: 0 },
    powers: { step() {}, speedMul: () => 1, gravityMul: () => 1, jumpMul: () => 1, activate() {} },
    extras: nothing(), audio: nothing(), particles: nothing(), heroModel: nothing(), enemies: nothing(), mech: nothing(), arsenal: nothing(), suits: nothing(),
    contacts() {}, checkZone() {}, fall() { hero.y = -99; hero.vy = 0; },
  });
  const run = (seconds, { x: sx = 0, jump = false, until } = {}) => {
    input.stick.x = sx;
    if (jump) input.taps.add('jump');
    input.held.jump = jump;
    for (let t = 0; t < seconds; t += STEP) { game.step(STEP); if (until?.()) return true; }
    return false;
  };
  return { hero, run, solids, inWall: hitsAny(hero, solids) };
}

const updrafts = LEVELS.flatMap((l) => (l.fields || []).filter((f) => f.kind === 'updraft').map((f) => ({ l, b: f.b })));

test('Jump works in every updraft, whenever it is pressed', () => {
  assert.ok(updrafts.length > 10);
  for (const { l, b } of updrafts) {
    let tried = 0;
    for (let i = 1; i < 6; i++) for (let k = 0; k < 10; k++) {
      const x = b[0] + (b[3] - b[0]) * i / 6, z = (b[2] + b[5]) / 2, { hero, run, solids, inWall } = play(l, x, b[1] + 0.2, z, { rides: false });
      if (inWall) continue;
      run(3 + k * 0.09); // bobbing by now
      if (hitsAny({ ...hero, h: 4 }, solids)) continue; // (right under something, or beside it)
      tried++;
      // (faster than the updraft itself ever lifts him; a swim stroke is gentler than a jump)
      assert.ok(run(0.2, { jump: true, until: () => hero.vy > (hero.swimming ? 6 : 10) }), `${l.id}: the updraft at ${b[0]}, from ${x.toFixed(1)} (moment ${k}, y ${hero.y.toFixed(1)}, going ${hero.vy.toFixed(1)})`);
    }
    assert.ok(tried > 4, `${l.id}: the updraft at ${b[0]} was tried ${tried} times`);
  }
});

test('Jellyfish Lagoon: out of the bubbles in every gap, by jumping or just by walking', () => {
  const l = LEVELS.find((q) => q.id === 'lagoon');
  const gaps = l.fields.filter((f) => f.kind === 'updraft' && f.b[4] < 1).map((f) => f.b);
  assert.equal(gaps.length, 5);
  const landed = (h) => h.onGround && h.ground?.style !== 'ride';
  for (const b of gaps) for (let x = b[0]; x < b[3]; x += 0.5) {
    if (play(l, x, -1, 0).inWall) continue; // (the bubbles go on a little way under the docks)
    const jumping = [-1, 1].some((dir) => {
      const { hero, run } = play(l, x, -1, 0);
      run(2);
      for (let i = 0; i < 12; i++) if (run(0.15, { x: dir, jump: true, until: () => landed(hero) }) || run(0.35, { x: dir, until: () => landed(hero) })) return true;
      return false;
    });
    assert.ok(jumping, `jumping out of the gap at ${b[0]}, from ${x.toFixed(1)}`);
    const walking = [-1, 1].some((dir) => { const { hero, run } = play(l, x, -1, 0); run(2); return run(6, { x: dir, until: () => landed(hero) }); });
    assert.ok(walking, `walking out of the gap at ${b[0]}, from ${x.toFixed(1)}`);
  }
});

test('a leap out of the water clears every bank and every boat, in every pool', () => {
  const pools = LEVELS.flatMap((l) => (l.fields || []).filter((f) => f.kind === 'water').map((f) => ({ l, b: f.b })));
  assert.ok(pools.length > 15);
  let leaps = 0;
  for (const { l, b } of pools) {
    const surface = b[4], boats = (l.rides || []).filter((r) => !r.swing && r.path.some(([x, y, z]) => x > b[0] - 3 && x < b[3] + 3 && z > b[2] && z < b[5] && Math.abs(y - surface) < 1.2));
    for (const hold of [0.05, 0.3]) for (let i = 1; i < 8; i++) {
      const x = b[0] + (b[3] - b[0]) * i / 8, { hero, run, solids, inWall } = play(l, x, surface - 1.3, (b[2] + b[5]) / 2, { rides: false });
      if (inWall || b[4] - b[1] < 1.4 || hitsAny({ ...hero, h: 4 }, solids)) continue; // (too shallow to swim, or something overhead)
      run(1.5);
      if (!hero.swimming) continue; // (standing in the shallows)
      let top = -Infinity;
      for (let n = 0; n < 6; n++) { run(hold, { jump: true, until: () => void (top = Math.max(top, hero.y)) }); run(0.4, { until: () => void (top = Math.max(top, hero.y)) }); }
      leaps++;
      assert.ok(top > surface + 0.9, `${l.id}: only ${(top - surface).toFixed(2)} over the water at ${x.toFixed(0)} (Jump held ${hold} s)`);
      for (const r of boats) assert.ok(top > Math.min(...r.path.map((q) => q[1])) + 0.2, `${l.id}: back aboard the ${r.model}`);
    }
  }
  assert.ok(leaps > 60, `${leaps} leaps`);
});

test('gaps too deep to jump out of have a spring that reaches the top', () => {
  const find = (id) => LEVELS.find((q) => q.id === id), up = (l, [, y, , power]) => y + 0.88 + power ** 2 / (2 * 32 * (l.gravity || 1));
  const springIn = (l, x0, x1) => (l.springs || []).find(([x, y, z]) => x > x0 && x < x1 && z === 0 && y < 1);
  // Popsicle Peaks: between each two of the giant pops in the first valley.
  const pops = find('popsicle'), row = pops.pops.filter((q) => q.x < 40).sort((a, b) => a.x - b.x);
  assert.equal(row.length, 5);
  row.slice(1).forEach((q, i) => { const s = springIn(pops, row[i].x + 1.2, q.x - 1.2); assert.ok(s && up(pops, s) > Math.max(q.top, row[i].top) + 0.5, `popsicle: the gap before ${q.x}`); });
  // Crystal Cavern: before, between and after the two mushrooms in the pit (its edges are at 0).
  const cave = find('crystal'), [a, b] = cave.launchers.filter((q) => q.y < 0);
  for (const [x0, x1] of [[18, a.x - 1.4], [a.x + 1.4, b.x - 1.4], [b.x + 1.4, 32]]) { const s = springIn(cave, x0, x1); assert.ok(s && up(cave, s) > 1, `crystal: the pit at ${x0}`); }
  // Doodle City: from the street up to the high fire escape.
  const city = find('city'), s = springIn(city, 36.4, 38);
  assert.ok(s && up(city, s) > 6.8 + 0.5, 'city: the street under the lift');
});
