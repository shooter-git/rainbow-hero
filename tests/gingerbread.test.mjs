// The Gingerbread Grump: his world is open from the start, his pictures ship with the game, and
// every song (his carol included) only uses notes and instruments the player knows.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LEVELS } from '../src/levels/index.js';
import { ART } from '../src/game/gingerbread-art.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const lv = LEVELS.find((l) => l.id === 'gingerbread');

test('his world is there, open from the start, with his gate shut until he is beaten', () => {
  assert.ok(lv.bonus, 'marked as the new boss (always open)');
  assert.equal(lv.boss.type, 'gingerbread');
  const gate = lv.gates.find((g) => g.id === lv.boss.opens);
  assert.ok(gate, 'beating him opens a gate that exists');
  assert.ok(gate.b[0] > lv.boss.x && lv.exit[0] > gate.b[3], 'the gate stands between him and home');
  const garden = lv.zones.find((z) => z.b[0] <= lv.boss.x && z.b[3] >= lv.boss.x);
  for (const s of [-1, 1]) assert.ok(garden.b[2] < s * lv.boss.radius && s * lv.boss.radius < garden.b[5], 'the whole fight fits in his garden');
  assert.ok(lv.checkpoints.some(([x]) => x > garden.b[0] && x < lv.boss.x - lv.boss.radius + 1), 'a flag at the garden gate, so a retry starts right there');
});

test('every piece of the drawing is in the picture, and the pictures are stored for offline play', () => {
  const [W, H] = ART.size, sw = read('sw.js');
  for (const name of [...Object.keys(ART.shapes), ...Object.keys(ART.windows)]) {
    const [, , , , x, y, w, h] = ART.uv[name];
    assert.ok(x >= 0 && y >= 0 && x + w <= W && y + h <= H, `${name} is inside the picture`);
  }
  assert.equal(ART.gumdrops.length, 8, 'eight gumdrops on his crown');
  for (const f of ['assets/gingerbread.webp', lv.art]) {
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), `${f} exists`);
    assert.ok(sw.includes(`'./${f}'`), `${f} is stored for offline play`);
  }
});

test('songs only use known instruments, and their parts line up', () => {
  const src = read('src/engine/songs.js');
  const kit = src.slice(src.indexOf('const INST = {'), src.indexOf('\n};', src.indexOf('const INST = {')));
  const instruments = new Set([...kit.matchAll(/^  (\w+)\(ctx/gm)].map((m) => m[1]));
  const used = [...src.matchAll(/inst: '(\w+)'/g)].map((m) => m[1]);
  assert.ok(used.length > 50);
  for (const i of used) assert.ok(instruments.has(i), `instrument ${i}`);
  const carol = src.slice(src.indexOf('  gingerbread: { bpm'), src.indexOf("drums:", src.indexOf('  gingerbread: { bpm')));
  const parts = [...carol.matchAll(/seq: "([^"]+)"/g)].map((m) => m[1].trim().split(/\s+/));
  assert.equal(parts.length, 4);
  for (const p of parts) {
    assert.equal(p.length, parts[0].length, 'all parts are the same length');
    assert.equal(p.length % 12, 0, 'whole bars');
    for (const n of p) assert.match(n, /^(-|\.|[1-7][',]*|\[[1-7]+\][',]*)$/);
  }
});
