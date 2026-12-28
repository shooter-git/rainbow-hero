import assert from 'node:assert/strict';
import { test } from 'node:test';
import { box, moveBody, groundBelow, floorHeight } from '../src/core/physics.js';

const hero = (x = 0, y = 0, z = 0) => ({ x, y, z, hw: 0.35, hd: 0.35, h: 1.6 });
const floor = box(-10, -1, -3, 10, 0, 3);

test('falling onto the floor lands exactly on top', () => {
  const b = hero(0, 2, 0);
  const r = moveBody(b, 0, -3, 0, [floor]);
  assert.equal(b.y, 0);
  assert.equal(r.ground, floor);
});

test('walls stop horizontal movement', () => {
  const wall = box(2, 0, -3, 3, 4, 3);
  const b = hero(0, 0, 0);
  const r = moveBody(b, 5, 0, 0, [floor, wall]);
  assert.ok(b.x <= 2 - 0.35 + 1e-3 && b.x > 1.5, `x=${b.x}`);
  assert.equal(r.hitX, wall);
});

test('small ledges are stepped onto instead of blocking', () => {
  const step = box(1, 0, -3, 4, 0.3, 3);
  const b = hero(0, 0, 0);
  const r = moveBody(b, 2, 0, 0, [floor, step]);
  assert.ok(r.stepped);
  assert.ok(Math.abs(b.y - 0.3) < 1e-3);
  assert.ok(b.x > 1.9);
});

test('one-way platforms can be jumped through from below and stood on from above', () => {
  const ledge = box(-2, 2, -2, 2, 2.3, 2, { oneWay: true });
  const b = hero(0, 0, 0);
  moveBody(b, 0, 3, 0, [floor, ledge]);
  assert.ok(b.y > 2.3, 'passed through going up');
  const r = moveBody(b, 0, -2, 0, [floor, ledge]);
  assert.equal(r.ground, ledge);
  assert.ok(Math.abs(b.y - 2.3) < 1e-6);
});

test('fast falls do not tunnel through thin platforms', () => {
  const thin = box(-2, 5, -2, 2, 5.2, 2);
  const b = hero(0, 9, 0);
  moveBody(b, 0, -8, 0, [thin]);
  assert.ok(Math.abs(b.y - 5.2) < 1e-6);
});

test('ground probe and floor height find the surface under the hero', () => {
  const b = hero(0, 0, 0);
  assert.equal(groundBelow(b, [floor]), floor);
  assert.equal(groundBelow(hero(0, 1, 0), [floor]), null);
  assert.equal(floorHeight(0, 0, 5, [floor]), 0);
  assert.equal(floorHeight(50, 0, 5, [floor]), -Infinity);
});

test('camera rays stop at the first wall', async () => {
  const { rayCast } = await import('../src/core/physics.js');
  const wall = box(4, -5, -5, 5, 5, 5);
  assert.equal(rayCast(0, 0, 0, 1, 0, 0, 10, [wall]), 4);
  assert.equal(rayCast(0, 0, 0, -1, 0, 0, 10, [wall]), 10);
  assert.equal(rayCast(0, 0, 0, 1, 0, 0, 10, [box(4, -5, -5, 5, 5, 5, { oneWay: true })]), 10);
});
