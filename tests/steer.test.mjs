import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('..', import.meta.url);
const game = readFileSync(new URL('game.js', root), 'utf8');
const html = readFileSync(new URL('classic.html', root), 'utf8');
const css = readFileSync(new URL('styles.css', root), 'utf8');

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `missing ${name}`);
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`unterminated ${name}`);
}

const steer = new Function(`${['composeHeld', 'reverseVelocity', 'steerDirection', 'steerFromPoint'].map((name) => extractFunction(game, name)).join('\n')}\nreturn { composeHeld, reverseVelocity, steerDirection, steerFromPoint };`)();

const stick = { left: 20, top: 400, width: 100, height: 100 };
const centerX = stick.left + stick.width / 2;
const centerY = stick.top + stick.height / 2;

test('dragging the ball left or right moves that way', () => {
  assert.equal(steer.steerFromPoint(centerX - 24, centerY, stick, 0).dir, -1);
  assert.equal(steer.steerFromPoint(centerX + 24, centerY, stick, 0).dir, 1);
});

test('the ball at rest does not pick a direction', () => {
  assert.equal(steer.steerFromPoint(centerX, centerY, stick, 0).dir, 0);
});

test('crossing the middle of the ball switches direction immediately', () => {
  assert.equal(steer.steerFromPoint(centerX + 8, centerY, stick, -1).dir, 1);
  assert.equal(steer.steerFromPoint(centerX - 8, centerY, stick, 1).dir, -1);
});

test('a full run reverses the moment direction changes', () => {
  assert.equal(steer.reverseVelocity(7.3, -1, 7.3), -7.3);
  assert.equal(steer.reverseVelocity(-4, 1, 10), 4);
  assert.equal(steer.reverseVelocity(3, 1, 10), 3);
});

test('direction, jump sources, and fire can all be held together', () => {
  const held = steer.composeHeld(
    { left: true, right: false, jet: false, fire: true },
    { left: false, right: false, jet: true, fire: false },
    { left: false, right: false, jet: false, fire: false },
  );
  assert.deepEqual(held, { left: true, right: false, jet: true, fire: true });
});

test('releasing one source does not drop the others', () => {
  const held = steer.composeHeld(
    { left: true, right: false, jet: false, fire: false },
    { left: false, right: false, jet: false, fire: false },
    { left: false, right: false, jet: false, fire: true },
  );
  assert.equal(held.left, true);
  assert.equal(held.fire, true);
});

test('a thumb past the ball keeps that direction and the ball stays inside the ring', () => {
  const slidOff = steer.steerFromPoint(centerX + 180, centerY - 40, stick, -1);
  assert.equal(slidOff.dir, 1);
  assert.equal(slidOff.latched, true);
  assert.ok(slidOff.nubX < stick.width);
  assert.ok(slidOff.nubX > stick.width / 2);
  assert.ok(slidOff.nubY > 0 && slidOff.nubY < stick.height);
});

test('the action pad reads power, fly, fire, jump', () => {
  const start = html.indexOf('<div class="action-pad">');
  const pad = html.slice(start, html.indexOf('</div>', start));
  const labels = [...pad.matchAll(/aria-label="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(labels, ['Use special power', 'Mobility action', 'Fire weapon', 'Jump']);
});

test('movement is a small floating ball, not a wide pad', () => {
  assert.match(html, /id="moveNub"/);
  assert.doesNotMatch(html, /move-lane|data-hold="left"|data-hold="right"/);
  assert.match(css, /\.move-zone\{[^}]*width:108px/s);
  assert.doesNotMatch(css, /width:min\(300px/);
  assert.doesNotMatch(game, /pointerleave/);
  assert.match(game, /bindMoveZone/);
});
