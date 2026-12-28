import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WEAPONS, GEAR, POWERS, unlockedGear, unlockedPowers, startingWeapons } from '../src/game/catalog.js';

test('everything from the classic game is here', () => {
  // The classic game's 29 toys, 21 gear and 16 suits (+ 'none'), plus six new toys, one new gear
  // and six new suits (the Buc-ee's elf, its Beaver Nuggets and its Beaver Tail Bounce among them).
  assert.equal(WEAPONS.length, 35);
  assert.equal(GEAR.length, 22);
  assert.equal(POWERS.length, 23);
  for (const list of [WEAPONS, GEAR, POWERS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length, 'unique ids');
});

test('only Ninja, Mech, Chicken Pal and Knight cover the head (while active)', () => {
  assert.deepEqual(POWERS.filter((p) => p.covers).map((p) => p.id).sort(), ['flock', 'knight', 'mech', 'ninja']);
});

test('unlocks follow the classic order and cheat mode opens everything', () => {
  // (the Buc-ee's elf, its toy and its gear are open from the start)
  assert.deepEqual(unlockedGear(0), ['trampoline', 'beavertail']);
  assert.ok(unlockedGear(1).includes('jetpack'));
  assert.equal(unlockedGear(14).length, 22);
  assert.deepEqual(unlockedPowers(0), ['none', 'bucees']);
  assert.ok(unlockedPowers(3).includes('ninja'));
  assert.equal(unlockedPowers(14).length, 22);
  assert.equal(unlockedPowers(19).length, 23);
  assert.equal(unlockedGear(0, true).length, 22);
  assert.equal(unlockedPowers(0, true).length, 23);
  assert.ok(startingWeapons(16).includes('jackbox'));
  assert.deepEqual(startingWeapons(0), ['rainbow', 'nuggets']);
  assert.ok(startingWeapons(15).includes('pizza'));
});

test('gear is either held (with a fuel rate) or tapped (with a cost)', () => {
  for (const g of GEAR) assert.ok(g.use === 'hold' ? g.rate > 0 : g.cost > 0, g.id);
});
