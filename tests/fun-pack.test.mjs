import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const game = readFileSync(new URL('../game.js', import.meta.url), 'utf8');

function extractAssigned(source, name, open, close) {
  const token = `const ${name} = ${open}`;
  const start = source.indexOf(token);
  assert.notEqual(start, -1, `missing ${name}`);
  let depth = 0;
  for (let i = start + `const ${name} = `.length; i < source.length; i++) {
    if (source[i] === open) depth += 1;
    else if (source[i] === close) {
      depth -= 1;
      if (depth === 0) return Function(`return ${source.slice(start + `const ${name} = `.length, i + 1)}`)();
    }
  }
  throw new Error(`unterminated ${name}`);
}

const WEAPONS = extractAssigned(game, 'WEAPONS', '[', ']');
const MOBILITIES = extractAssigned(game, 'MOBILITIES', '[', ']');
const POWERS = extractAssigned(game, 'POWERS', '[', ']');
const LEVELS = extractAssigned(game, 'LEVELS', '[', ']');
const MUSIC = extractAssigned(game, 'MUSIC_THEMES', '[', ']');
const SCENES = extractAssigned(game, 'SCENES', '{', '}');

const NEW_WEAPONS = ['sneaker', 'plane', 'pop', 'horseshoe', 'pizza', 'glitter', 'feather', 'lollipop'];
const NEW_SHOES = ['springs', 'moonboots', 'hover', 'bunny', 'dash'];
const NEW_WINGS = ['butterfly', 'angel', 'batwings', 'fairy', 'dragonfly'];
const NEW_POWERS = ['knight', 'chef', 'snow', 'bee', 'phoenix', 'boxer'];
const NEW_LEVELS = ['Shoe Box Skyway', 'Butterfly Glasshouse', 'Popsicle Peaks', 'Parade of Pages'];

test('the fun pack adds weapons, shoes, wings, powers, and worlds', () => {
  assert.equal(WEAPONS.length, 29);
  assert.ok(MOBILITIES.length >= 21);
  assert.ok(POWERS.length >= 17);
  assert.equal(LEVELS.length, 19);
  assert.equal(MUSIC.length, LEVELS.length);
  for (const id of [...NEW_WEAPONS, ...NEW_SHOES, ...NEW_WINGS, ...NEW_POWERS]) {
    assert.equal(game.split(id).length > 2, true, id);
  }
});

test('every new weapon is fired and drawn as that object', () => {
  for (const id of NEW_WEAPONS) {
    assert.ok(WEAPONS.some((w) => w.id === id && w.name && w.icon));
    assert.match(game, new RegExp(`weapon\\.id==='${id}'`));
    assert.match(game, new RegExp(`kind:'${id}'`));
    assert.match(game, new RegExp(`p\\.kind==='${id}'`));
  }
});

test('every new shoe and wing has its own move and a drawing', () => {
  for (const id of [...NEW_SHOES, ...NEW_WINGS]) {
    assert.ok(MOBILITIES.some((m) => m.id === id && m.short && m.icon));
    assert.match(game, new RegExp(`mobility==='${id}'`));
  }
  assert.match(game, /function drawShoePair/);
  assert.match(game, /function drawSideSneaker/);
  assert.match(game, /function drawWingSet/);
  assert.match(game, /function drawButterflyWings/);
  assert.match(game, /function drawAngelWings/);
  assert.match(game, /function drawBatWings/);
  assert.match(game, /function drawFairyWings/);
  assert.match(game, /function drawDragonflyWings/);
  assert.match(game, /drawSideSneaker\(0, 0, 1, cloaked/);
});

test('every new power can be worn and changes the fire button', () => {
  for (const id of NEW_POWERS) {
    assert.ok(POWERS.some((p) => p.id === id));
    assert.match(game, new RegExp(`player\\.power==='${id}'`));
    assert.match(game, new RegExp(`player\\.activePower==='${id}'`));
    assert.match(game, new RegExp(`${id}:'`));
  }
});

test('new worlds are reachable pages with six crayons and their own scenery', () => {
  for (const name of NEW_LEVELS) {
    const level = LEVELS.find((l) => l.name === name);
    assert.ok(level, name);
    assert.equal(level.crayons.length, 6);
    assert.ok(level.exit && level.platforms.length > 4);
    assert.ok(SCENES[level.bg], level.bg);
    assert.ok(level.intro);
  }
  assert.equal(LEVELS.find((l) => l.name === 'Parade of Pages').boss[0], 'wyrm');
  assert.match(game, /boss\.type==='wyrm'/);
});
