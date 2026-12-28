import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('..', import.meta.url);
const game = readFileSync(new URL('game.js', root), 'utf8');
const html = readFileSync(new URL('classic.html', root), 'utf8');
const css = readFileSync(new URL('styles.css', root), 'utf8');
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const sources = JSON.parse(readFileSync(new URL('assets/audio/audio-sources.json', root), 'utf8'));

const cues = ['splash.ogg', 'confirm.ogg', 'tap.ogg', 'back.ogg', 'select.ogg'];

test('splash is the first screen and the menu bed is not preloaded', () => {
  assert.match(html, /id="splashScreen" class="screen active"/);
  assert.match(html, /id="titleScreen" class="screen"/);
  assert.doesNotMatch(html, /id="titleScreen" class="screen active"/);
  assert.match(html, /id="splashStart"[^>]*disabled/);
  assert.match(html, /data-audio-launch/);
  for (const file of cues) {
    assert.match(html, new RegExp(`rel="preload" href="assets/audio/${file}" as="audio"`));
    assert.match(sw, new RegExp(`assets/audio/${file}`));
  }
  assert.doesNotMatch(html, /preload" href="assets\/audio\/menu-bed\.ogg"/);
  assert.match(sw, /assets\/audio\/menu-bed\.ogg/);
  assert.match(css, /\.splash-hero/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});

test('menu music follows the title and level select, and cues are wired to real buttons', () => {
  assert.match(game, /titleScreen', 'levelSelectScreen'/);
  assert.match(game, /function startMenuMusic\(/);
  assert.match(game, /function stopMenuMusic\(/);
  assert.match(game, /function launchFromSplash\(/);
  assert.match(game, /primeMenuBed\(/);
  assert.match(game, /playMenuCue\('splash'/);
  assert.match(game, /MENU_MUSIC_SCREENS\.has\(id\)\) startMenuMusic\(\)/);
  assert.match(game, /stopMenuMusic\(\);\s*startMusic\(currentLevel\)/);
  assert.doesNotMatch(game, /showScreen\('titleScreen'\);\s*raf=/);
  assert.match(game, /assets\/audio\/menu-bed\.ogg/);
});

test('selected audio files are CC0 oggs with provenance', () => {
  assert.match(sources.checked, /^2026-\d\d-\d\d$/);
  const names = sources.files.map((entry) => entry.file);
  // The classic game's cues are still listed first.
  assert.deepEqual(names.slice(0, cues.length + 1), ['menu-bed.ogg', ...cues]);
  for (const entry of sources.files) {
    assert.equal(entry.license, 'CC0', entry.file);
    assert.match(entry.source, /^https:\/\//, entry.file);
    assert.ok(entry.title && entry.provider, entry.file);
    // Classic cues are single .ogg files; new ones ship as .ogg (most browsers) and .mp3 (Safari).
    const files = /\.ogg$/.test(entry.file) ? [entry.file] : [`${entry.file}.ogg`, `${entry.file}.mp3`];
    for (const f of files) {
      const bytes = readFileSync(new URL(`assets/audio/${f}`, root));
      if (f.endsWith('.ogg')) assert.equal(bytes.subarray(0, 4).toString(), 'OggS', f);
      assert.ok(bytes.length > 1000, f);
    }
  }
  const bed = readFileSync(new URL('assets/audio/menu-bed.ogg', root));
  assert.ok(bed.length > 80_000 && bed.length < 200_000);
});
