// Falling, coming back to the flag, and getting home.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { THREE } from '../src/engine/gfx.js';
import { CameraRig } from '../src/engine/cameraRig.js';
import { Game } from '../src/game/game.js';
import { LEVELS } from '../src/levels/index.js';
import { rampSlices } from '../src/levels/kit.js';

const pinball = LEVELS.find((l) => l.id === 'pinball');

test('after a fall the camera cuts straight to the flag instead of rising through the ground', () => {
  for (const view of ['side', 'top', 'iso', 'shoulder', 'chase', 'rail', 'first']) {
    const rig = new CameraRig(new THREE.PerspectiveCamera(45, 1.6, 0.1, 400));
    const hero = { x: 120, y: -8, z: 6, heading: 0, facing: 1, vy: -20, onGround: false };
    rig.setView(view, 0);
    for (let i = 0; i < 60; i++) rig.update(1 / 60, hero, []); // down in the pit with him
    const zone = { view, yaw: 0 };
    const h = Object.assign(hero, { respawn: { x: 100, y: 8, z: -2 } });
    Game.prototype.respawnHero.call({ hero: h, rig, level: { zoneAt: () => zone }, events: {}, latch: {}, flipGravity() {} });
    rig.update(1 / 60, h, []);
    const first = rig.camera.position.clone();
    assert.ok(first.y > 8, `${view}: above the ground from the very first picture (${first.y.toFixed(1)})`);
    for (let i = 0; i < 60; i++) rig.update(1 / 60, h, []);
    assert.ok(first.distanceTo(rig.camera.position) < 0.5, `${view}: and already where it stays`);
  }
});

test('no flag is buried in a wall', () => {
  for (const l of LEVELS) for (const [x, y, z] of l.checkpoints) for (const p of l.platforms) {
    if (!p.b || p.oneWay || p.invisible) continue;
    const [x0, y0, z0, x1, y1, z1] = p.b;
    assert.ok(!(x > x0 && x < x1 && z > z0 && z < z1 && y + 0.4 < y1 && y + 1.6 > y0), `${l.id}: the flag at ${x},${y},${z}`);
  }
});

test('Canyon: the flag by the river is properly inside the over-the-shoulder part', () => {
  const l = LEVELS.find((q) => q.id === 'canyon'), z = l.zones.find((q) => q.view === 'shoulder');
  assert.ok(l.checkpoints[2][0] > z.b[0] + 1 && l.checkpoints[2][0] < z.b[0] + 3);
});

test('Pinball Palace: you cannot fall off the slide home', () => {
  const walls = pinball.platforms.filter((p) => p.invisible).map((p) => p.b);
  const rails = pinball.platforms.filter((p) => p.style === 'rail').flatMap((p) => p.b ? [p.b] : rampSlices(p.ramp));
  for (let x = 98.6; x < 152; x += 0.5) for (const side of [-3.85, 3.85]) {
    const here = (b) => x >= b[0] && x <= b[3] && side >= b[2] && side <= b[5];
    assert.ok(walls.some((b) => here(b) && b[4] >= 14), `a wall at ${x},${side}`);
    assert.ok(rails.some(here), `a rail to see at ${x},${side}`);
  }
});

test('in a chase, running past beside the door is getting home; anywhere else you go to the door', () => {
  const [ex, ey, ez] = pinball.exit, e = { x: ex - 2.3, y: ey, z: ez, r: 1.6 };
  const at = (x, y, z, view) => Game.prototype.atDoor({ x, y, z, zone: { view, yaw: 0 } }, e);
  for (const z of [-3.4, -2, 0, 2, 3.4]) assert.ok(at(e.x, ey, z, 'chase'), `chase at ${z}`);
  assert.ok(at(e.x, ey + 4, 0, 'chase'), 'bouncing over the doorstep');
  assert.ok(!at(e.x - 6, ey, 0, 'chase'), 'not before he gets there');
  assert.ok(!at(e.x, ey - 5, 0, 'chase'), 'not while falling');
  for (const view of ['side', 'iso', 'shoulder']) { assert.ok(at(e.x, ey, 0, view)); assert.ok(!at(e.x, ey, 3.4, view), view); }
});
