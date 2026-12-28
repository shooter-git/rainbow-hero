// Points, combos, the star shop, and the older bosses' three rounds.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SHOP, shopItem, shopAction, perksFor } from '../src/game/shop.js';
import { LEVELS } from '../src/levels/index.js';
import { gateBetween } from '../src/core/physics.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
// (arcade.js and boss.js draw things, so their rules are read out of the file rather than run.)
const arcade = read('src/game/arcade.js'), boss = read('src/game/boss.js'), game = read('src/game/game.js'), main = read('src/main.js');
const grab = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)) + to.length);
const { LADDER, rungFor, timeBonus } = new Function(`${grab(arcade, 'const LADDER', '];').replace('export ', '')}
  ${grab(arcade, 'const rungFor', ';')} ${grab(arcade, 'const timeBonus', ';')} return { LADDER, rungFor, timeBonus };`)();
const BOSS_TYPES = new Function(`return ${grab(boss, '{\n  king:', '\n};').slice(0, -1)}`)();

test('a longer combo is never worth less, and tops out at x8', () => {
  let last = 0;
  for (let c = 0; c < 60; c++) { const { x } = rungFor(c); assert.ok(x >= last, `combo ${c}`); last = x; }
  assert.equal(rungFor(0).x, 1);
  assert.equal(last, 8);
  for (const r of LADDER.slice(1)) assert.ok(r.word && r.color);
});

test('the time bonus never goes below nothing', () => {
  assert.ok(timeBonus(30) > timeBonus(100));
  assert.equal(timeBonus(5000), 0);
});

test('the star shop: buy once, wear it, take it off, and never go into debt', () => {
  const save = { jar: 60, owned: [], trail: null }, ribbon = shopItem('rainbow');
  assert.equal(shopAction(ribbon, save), 'buy');
  assert.equal(shopAction(ribbon, { ...save, jar: ribbon.cost - 1 }), 'poor');
  assert.equal(shopAction(ribbon, { ...save, owned: ['rainbow'] }), 'wear');
  assert.equal(shopAction(ribbon, { ...save, owned: ['rainbow'], trail: 'rainbow' }), 'takeoff');
  const second = shopItem('heart2');
  assert.equal(shopAction(second, { jar: 9999, owned: [], trail: null }), 'locked');
  assert.equal(shopAction(second, { jar: 9999, owned: ['heart'], trail: null }), 'buy');
  assert.equal(shopAction(second, { jar: 0, owned: ['heart', 'heart2'], trail: null }), 'have');
  assert.equal(perksFor(['heart', 'heart2', 'magnet']).hearts, 2);
  assert.equal(new Set(SHOP.map((s) => s.id)).size, SHOP.length);
  for (const s of SHOP) assert.ok(s.cost > 0 && s.name && s.icon && s.tip, s.id);
});

test('every trail for sale can be drawn, and every helper does something', () => {
  const trails = read('src/game/trails.js');
  for (const s of SHOP.filter((x) => x.kind === 'trail')) assert.ok(s.id === 'rainbow' ? trails.includes("id === 'rainbow'") : new RegExp(`^  ${s.id}: \\{ size`, 'm').test(trails), s.id);
  for (const p of ['magnet', 'lucky']) assert.ok(game.includes(`perks?.${p}`), p);
  assert.ok(arcade.includes('perks?.clock'));
  assert.ok(main.includes('perksFor(save.owned).hearts'));
});

test('older bosses: three rounds each, made of attacks that exist, and always a chance to hit back', () => {
  const old = ['king', 'moon', 'wyrm', 'prism', 'scarecrow'], makesDizzy = ['leap', 'dive', 'whirl', 'roll', 'burrow'];
  for (const id of old) {
    const T = BOSS_TYPES[id];
    assert.equal(T.rounds.length, 3, id);
    assert.equal(T.words.length, 3, id);
    assert.ok(T.hp >= 40, `${id} puts up a fight`);
    for (const round of T.rounds) {
      for (const act of round) assert.ok(boss.includes(`case '${act}':`), `${id}: ${act}`);
      assert.ok(round.some((a) => makesDizzy.includes(a)), `${id} gets dizzy in every round`);
    }
    assert.ok(new Set(T.rounds[2]).size >= new Set(T.rounds[0]).size, `${id} gets trickier`);
  }
  for (const act of makesDizzy) { const at = boss.indexOf(`case '${act}':`); assert.ok(boss.slice(at, boss.indexOf("\n      case '", at + 9)).includes('getDizzy()'), act); }
});

test('every boss arena uses the boss camera, has room for the fight and a flag to come back to', () => {
  const fights = LEVELS.filter((l) => l.boss);
  assert.equal(fights.length, 6);
  for (const l of fights) {
    const { x, z, radius } = l.boss, zone = l.zones.find((q) => q.b[0] <= x && q.b[3] >= x);
    assert.equal(zone.view, 'iso', l.id);
    assert.ok(zone.b[2] + 1 < z - radius && zone.b[5] - 1 > z + radius && zone.b[0] < x - radius && zone.b[3] > x + radius, l.id);
    assert.ok(l.checkpoints.some(([c]) => c >= zone.b[0] && c < x - radius + 7), l.id);
    assert.ok(l.gates.some((g) => g.id === l.boss.opens), l.id);
    assert.equal(l.boss.hp, undefined, `${l.id}: how tough he is lives with the bosses`);
  }
});

test('a flag beyond a shut gate stays out of reach until the gate opens', () => {
  assert.ok(game.includes('!g.open && gateBetween(g.solid'));
  let checked = 0;
  for (const l of LEVELS) for (const g of l.gates || []) {
    const [x0, y0, z0, x1, y1, z1] = g.b, box = { min: [x0, y0, z0], max: [x1, y1, z1] };
    for (const [cx, , cz] of l.checkpoints) {
      if (cx < x1 || cx - x1 > 4 || x1 - x0 > z1 - z0) continue;
      assert.ok(gateBetween(box, x0 - 0.5, 0, cx, cz), `${l.id}: not from in front of the gate`);
      assert.ok(!gateBetween(box, x1 + 0.5, 0, cx, cz), `${l.id}: once through, yes`);
      checked++;
    }
  }
  assert.ok(checked >= 6, 'the boss gates at least');
});
