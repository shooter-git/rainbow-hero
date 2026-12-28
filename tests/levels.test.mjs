import assert from 'node:assert/strict';
import { test } from 'node:test';
import { box, floorHeight, pointInBox } from '../src/core/physics.js';
import { VIEWS } from '../src/core/views.js';
import { LEVELS } from '../src/levels/index.js';
import { rampSlices } from '../src/levels/kit.js';
import { THEMES } from '../src/game/themes.js';
import { ENEMY_DEFS } from '../src/game/enemies-data.js';

function world(lv) {
  const solids = lv.platforms.flatMap((p) => (p.ramp ? rampSlices(p.ramp).map((b) => box(...b)) : [box(...p.b)]));
  for (const [x, y, z] of lv.springs || []) solids.push(box(x - 0.8, y, z - 0.8, x + 0.8, y + 0.88, z + 0.8));
  const zones = lv.zones.map((z) => ({ ...z, box: box(...z.b) }));
  const zoneAt = (x, y, z) => zones.find((zn) => pointInBox(x, y, z, zn.box));
  return { solids, zones, zoneAt };
}

for (const lv of LEVELS) {
  test(`${lv.name}: basic shape`, () => {
    assert.equal(lv.crayons.length, 6, 'six crayons');
    assert.ok(THEMES[lv.theme], `theme ${lv.theme} exists`);
    for (const [type] of lv.enemies) assert.ok(ENEMY_DEFS[type], `enemy type ${type} exists`);
    for (const z of lv.zones) assert.ok(VIEWS[z.view], `known view ${z.view}`);
    assert.ok(lv.exit, 'has a house to reach');
  });

  test(`${lv.name}: spawn, flags and house stand on ground inside a camera zone`, () => {
    const w = world(lv);
    const [sx, sy, sz] = lv.spawn;
    assert.ok(w.zoneAt(sx, sy + 0.8, sz), 'spawn is in a zone');
    assert.ok(Math.abs(floorHeight(sx, sz, sy + 0.5, w.solids) - sy) < 0.5, 'ground under spawn');
    for (const [x, y, z] of lv.checkpoints) {
      assert.ok(Math.abs(floorHeight(x, z, y + 0.5, w.solids) - y) < 0.3, `ground under checkpoint at ${x}`);
      assert.ok(w.zoneAt(x, y + 0.8, z), `checkpoint ${x} in a zone`);
    }
    const [ex, ey, ez] = lv.exit;
    assert.ok(Math.abs(floorHeight(ex, ez, ey + 0.5, w.solids) - ey) < 0.3, 'ground under the house');
  });

  test(`${lv.name}: crayons sit on something (or float in a sky ride)`, () => {
    const w = world(lv);
    for (const [x, y, z] of lv.crayons) {
      const zone = w.zoneAt(x, y + 0.8, z);
      assert.ok(zone, `crayon at ${x},${y},${z} is inside a zone`);
      if (zone.view === 'rail') continue;
      // (or lies on a tiny planet's surface)
      if ((lv.planets || []).some((p) => Math.abs(Math.hypot(x - p.x, y - p.y, z - p.z) - p.r) < 0.5)) continue;
      const f = floorHeight(x, z, y + 0.3, w.solids);
      // (or hangs just under a ceiling, for walking upside down in the Sky Kingdom)
      const hangs = w.solids.some((s) => !s.oneWay && x >= s.min[0] && x <= s.max[0] && z >= s.min[2] && z <= s.max[2] && s.min[1] >= y + 0.8 && s.min[1] <= y + 2);
      // (or floats a jump above something you ride: a vine swing, a log on the flume)
      const overRide = (lv.rides || []).some((r) => {
        if (r.swing) { const [px, py, pz] = r.swing.pivot; return Math.hypot(x - px, z - pz) < r.swing.len && py - y < r.swing.len + 0.5 && y < py; }
        return r.path.some((p, i) => i > 0 && Math.min(p[0], r.path[i - 1][0]) - 1 <= x && x <= Math.max(p[0], r.path[i - 1][0]) + 1
          && Math.abs(z - p[2]) < 2 && y - Math.max(p[1], r.path[i - 1][1]) > -0.5 && y - Math.min(p[1], r.path[i - 1][1]) < 3);
      });
      assert.ok(Math.abs(f - y) < 0.3 || (lv.flipGravity && hangs) || overRide, `crayon at ${x},${y},${z} rests on ground (found ${f})`);
    }
  });

  test(`${lv.name}: camera zones cover the whole route from start to house`, () => {
    const w = world(lv);
    const [sx] = lv.spawn;
    const [ex] = lv.exit;
    for (let x = sx; x <= ex; x += 0.5) {
      const covered = w.zones.some((zn) => x >= zn.box.min[0] && x <= zn.box.max[0]);
      assert.ok(covered, `x=${x} has a camera zone`);
    }
  });

  test(`${lv.name}: enemies start inside the level`, () => {
    const w = world(lv);
    for (const [type, x, y, z] of lv.enemies) assert.ok(w.zoneAt(x, y + 0.5, z), `${type} at ${x} is in a zone`);
  });
}
