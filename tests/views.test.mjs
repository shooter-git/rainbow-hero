import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VIEWS, cameraYaw, stickToWorld, ControlLatch } from '../src/core/views.js';
import { forwardOf, rightOf } from '../src/core/math.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);
const dot = (m, v) => m.x * v.x + m.z * v.z;

// Screen directions of a camera looking along yaw: screen-right is rightOf(yaw), and screen-up
// (for the tilted 3D cameras) or "away from the camera" is forwardOf(yaw).
for (const zoneYaw of [0, Math.PI / 2, -2.3]) {
  for (const id of ['chase', 'shoulder', 'top', 'iso']) {
    test(`${id} view (course yaw ${zoneYaw.toFixed(2)}): stick directions match the screen`, () => {
      const cy = cameraYaw(id, zoneYaw, 0);
      const right = stickToWorld(id, { x: 1, y: 0 }, cy);
      near(dot(right, rightOf(cy)), 1, 'stick right moves screen-right');
      near(dot(right, forwardOf(cy)), 0, 'stick right has no forward part');
      const up = stickToWorld(id, { x: 0, y: 1 }, cy);
      near(dot(up, forwardOf(cy)), 1, 'stick up moves away from the camera / screen-up');
      const down = stickToWorld(id, { x: 0, y: -1 }, cy);
      near(dot(down, forwardOf(cy)), -1, 'stick down comes toward the camera');
    });
  }

  test(`side view (course yaw ${zoneYaw.toFixed(2)}): left/right run along the course, up does not move sideways`, () => {
    const cy = cameraYaw('side', zoneYaw, 0);
    const r = stickToWorld('side', { x: 1, y: 0 }, cy);
    near(dot(r, forwardOf(zoneYaw)), 1, 'stick right runs forward along the course');
    near(dot(r, rightOf(cy)), 1, 'which is screen-right for the side camera');
    const u = stickToWorld('side', { x: 0, y: 1 }, cy);
    near(Math.hypot(u.x, u.z), 0, 'stick up never walks into the screen');
  });
}

test('first person: up walks where you look, right turns right', () => {
  const heading = 0.7;
  const cy = cameraYaw('first', 0, heading);
  assert.equal(cy, heading);
  const m = stickToWorld('first', { x: 0, y: 1 }, cy);
  near(dot(m, forwardOf(heading)), 1, 'walks forward');
  const t = stickToWorld('first', { x: 1, y: 0 }, cy);
  assert.ok(t.turn < 0, 'stick right turns clockwise (yaw goes down)');
  near(Math.hypot(t.x, t.z), 0, 'turning does not strafe');
});

test('sky ride: stick up rises and stick right moves screen-right', () => {
  const cy = cameraYaw('rail', 0, 0);
  const u = stickToWorld('rail', { x: 0, y: 1 }, cy);
  assert.equal(u.rise, 1);
  const r = stickToWorld('rail', { x: 1, y: 0 }, cy);
  near(dot(r, rightOf(cy)), 1, 'right');
});

test('diagonal stick input never moves faster than full speed', () => {
  for (const id of Object.keys(VIEWS)) {
    const m = stickToWorld(id, { x: 1, y: 1 }, 0.4);
    assert.ok(Math.hypot(m.x, m.z) <= 1 + 1e-9, id);
  }
});

test('holding right through a side -> chase change keeps running forward until the stick moves', () => {
  const latch = new ControlLatch();
  const stick = { x: 1, y: 0 };
  const sideMove = stickToWorld('side', stick, cameraYaw('side', 0, 0));
  latch.capture(stick, sideMove);
  const held = latch.apply(stick);
  near(held.x, 1, 'still heading down the course (+x)');
  near(held.z, 0, 'not strafing');
  assert.equal(latch.apply({ x: 0, y: 0 }), null, 'letting go releases the latch');
  assert.equal(latch.apply(stick), null, 'and it stays released');
});

test('pushing a clearly different direction releases the latch right away', () => {
  const latch = new ControlLatch();
  latch.capture({ x: 1, y: 0 }, { x: 1, z: 0 });
  assert.equal(latch.apply({ x: 0, y: 1 }), null);
});

test('a sideways hold from a 3D view does not carry into a side scroller', async () => {
  // Mirrors the rule in Game.step: in a lane view, a latched move mostly across the lane is dropped.
  const latch = new ControlLatch();
  const shoulderYaw = cameraYaw('shoulder', 0, 0);
  const held = { x: 1, y: 0 };
  latch.capture(held, stickToWorld('shoulder', held, shoulderYaw)); // "right" meant +z here
  const mv = latch.apply(held);
  const f = forwardOf(0);
  const along = Math.abs(mv.x * f.x + mv.z * f.z);
  assert.ok(along < 0.5 * Math.hypot(mv.x, mv.z), 'latched move is sideways to the lane, so the game must release it');
  const fresh = stickToWorld('side', held, cameraYaw('side', 0, 0));
  near(fresh.x, 1, 'and the side view then runs right along the course');
});

test('turning in first person does not freeze the hero when the view changes', () => {
  const latch = new ControlLatch();
  const held = { x: 1, y: 0 }; // turning right
  latch.capture(held, stickToWorld('first', held, 0));
  assert.equal(latch.apply(held), null, 'nothing latched, so the new view maps the stick normally');
});
