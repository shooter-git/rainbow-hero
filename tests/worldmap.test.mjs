// The world map, best times and medals, and worlds that begin in different ways.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LEVELS } from '../src/levels/index.js';
import { LANDS, ROADS, START, isOpen, roadsTo, landOf, newlyOpen, nextWorld, openedBefore, finishedCount } from '../src/game/worldmap.js';
import { MEDALS, PAR, targets, medalFor, medalOf, medalPay, record, nudge, clock } from '../src/game/medals.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fresh = () => ({ best: {}, opened: [], last: null });
const world = (id) => LEVELS.find((l) => l.id === id);

test('every world has one place on the map, apart from the others', () => {
  const on = LANDS.flatMap((l) => Object.keys(l.worlds));
  assert.deepEqual([...on].sort(), LEVELS.map((l) => l.id).sort());
  for (const land of LANDS) {
    const spots = Object.values(land.worlds);
    for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) assert.ok(Math.hypot((a[0] - b[0]) * 3.3, (a[1] - b[1]) * 2.4) > 72, `${land.id}: ${a} and ${b} are too close to tap`);
  }
  for (const r of ROADS) for (const id of r) assert.ok(landOf(id), id);
});

test('a new game: the first world and the boss are open, and everything can be reached', () => {
  const save = fresh();
  assert.deepEqual(LEVELS.filter((l) => isOpen(l, save)).map((l) => l.id), [START, 'gingerbread']);
  let more = true;
  while (more) { more = false; for (const l of LEVELS) if (!save.best[l.id] && isOpen(l, save)) { save.best[l.id] = {}; more = true; } }
  assert.equal(finishedCount(save, LEVELS), LEVELS.length);
});

test('there is nearly always a choice of where to go', () => {
  const choices = LEVELS.filter((l) => ROADS.filter((r) => r[0] === l.id).length > 1);
  assert.ok(choices.length >= 6, `${choices.length} forks`);
  // Any order you like never runs out before the end.
  for (let run = 0; run < 40; run++) {
    const save = fresh(); let seed = run * 7919 + 1;
    for (let n = 0; n < LEVELS.length; n++) {
      const open = LEVELS.filter((l) => !save.best[l.id] && isOpen(l, save));
      assert.ok(open.length, `stuck after ${n} worlds`);
      seed = (seed * 48271) % 2147483647;
      save.best[open[seed % open.length].id] = {};
    }
  }
});

test('"Next" goes through every world in the classic order, and never to a locked one', () => {
  const save = fresh(), order = [];
  let l = nextWorld(LEVELS, save);
  while (l) { assert.ok(isOpen(l, save)); order.push(l.id); save.best[l.id] = {}; save.last = l.id; l = nextWorld(LEVELS, save, l.id); }
  assert.deepEqual(order, LEVELS.map((x) => x.id));
  // Someone who took the short way: on to the castle, not back to the ones they passed.
  const short = { ...fresh(), best: { backyard: {}, canyon: {}, storm: {} } };
  assert.equal(nextWorld(LEVELS, short, 'storm').id, 'castle');
  // Someone who left halfway: back to that world. After the bonus boss: the first one still to do.
  assert.equal(nextWorld(LEVELS, { ...short, last: 'moon' }).id, 'moon');
  assert.equal(nextWorld(LEVELS, { ...fresh(), best: { gingerbread: {} } }, 'gingerbread').id, START);
});

test('finishing a world says what it opened', () => {
  const before = fresh(), after = { ...fresh(), best: { backyard: {} } };
  assert.deepEqual(newlyOpen(LEVELS, before, after).map((l) => l.id), ['canyon', 'moon']);
  assert.deepEqual(newlyOpen(LEVELS, after, { ...after, best: { backyard: {}, canyon: {} } }).map((l) => l.id), ['storm']);
});

test('saves from before the map keep every world, gear and power they had', () => {
  const wasOpen = (l, i, best) => i === 0 || !!l.bonus || !!best[l.id] || !!best[LEVELS[i - 1].id];
  const wasProgress = (best) => { let n = 0; while (n < LEVELS.length && best[LEVELS[n].id]) n++; return n; };
  for (let done = 0; done <= LEVELS.length; done++) for (const extra of [[], ['gingerbread'], ['venice', 'attic']]) {
    const best = Object.fromEntries([...LEVELS.slice(0, done).map((l) => l.id), ...extra].map((id) => [id, { stars: 1, sparkles: 5, score: 10 }]));
    const save = { ...fresh(), best, opened: openedBefore(LEVELS, best) };
    LEVELS.forEach((l, i) => { if (wasOpen(l, i, best)) assert.ok(isOpen(l, save), `${l.id} closed after ${done} worlds`); });
    assert.ok(finishedCount(save, LEVELS) >= wasProgress(best));
  }
  assert.match(read('src/main.js'), /old\.opened === undefined\) old\.opened = openedBefore/);
});

test('medals: getting home is always bronze, and quicker is always better', () => {
  for (const l of LEVELS) {
    assert.ok(PAR[l.id], `${l.id} has no time`);
    const t = targets(l.id);
    assert.ok(t.silver > t.gold && t.gold > t.rainbow && t.rainbow >= PAR[l.id], l.id);
    assert.equal(medalFor(l.id, 9999), 0);
    assert.equal(medalFor(l.id, t.silver), 1);
    assert.equal(medalFor(l.id, t.gold), 2);
    assert.equal(medalFor(l.id, t.gold + 1), 1);
    assert.equal(medalFor(l.id, t.rainbow), 3);
  }
  assert.match(nudge('backyard', targets('backyard').gold + 1), /^1 second faster wins gold!$/);
  assert.match(nudge('backyard', 10), /fastest/);
  assert.equal(clock(65), '1:05');
});

test('every medal pays its stars once, and a worse run never spoils a record', () => {
  const all = MEDALS.reduce((n, m) => n + m.pays, 0);
  assert.equal(medalPay(-1, 3), all);
  assert.equal(medalPay(-1, 1) + medalPay(1, 3), all);
  assert.equal(medalPay(2, 1), 0);
  assert.equal(medalOf(undefined), -1);
  assert.equal(medalOf({ stars: 2 }), 0);
  const good = record(null, { stars: 3, sparkles: 50, total: 900, seconds: 60, medal: 2, noHit: true });
  const after = record(good, { stars: 1, sparkles: 10, total: 100, seconds: 200, medal: 0, noHit: false });
  assert.deepEqual(after, good);
  const old = record({ stars: 2, sparkles: 5, score: 40 }, { stars: 1, sparkles: 9, total: 30, seconds: 88, medal: 1, noHit: false });
  assert.deepEqual(old, { stars: 2, sparkles: 9, score: 40, time: 88, medal: 1 });
});

test('worlds begin in many different ways', () => {
  const first = LEVELS.map((l) => l.zones[0].view), count = {};
  for (const v of first) count[v] = (count[v] || 0) + 1;
  assert.ok(Object.keys(count).length >= 7, JSON.stringify(count));
  assert.ok(count.side <= 11, `${count.side} worlds still open side-on`);
  // Never the same way four times running (in the classic order).
  for (let i = 3; i < first.length; i++) assert.ok(new Set(first.slice(i - 3, i + 1)).size > 1, `worlds ${i - 3} to ${i} all open in ${first[i]}`);
});

test('every world starts inside its first part, on solid ground', () => {
  for (const l of LEVELS) {
    const [x, y, z] = l.spawn, b = l.zones[0].b, over = (p) => x >= p[0] && x <= p[3] && z >= p[2] && z <= p[5];
    assert.ok(over(b) && y >= b[1] && y <= b[4], `${l.id} starts outside its first part`);
    assert.ok(l.platforms.some((p) => p.b && over(p.b) && p.b[4] <= y + 0.1 && p.b[4] > y - 3), `${l.id} starts in mid-air`);
  }
});
