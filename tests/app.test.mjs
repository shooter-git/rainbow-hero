// The published game: installable, offline, up to date, and with nothing private in the repo.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('sw.js matches the files (python3 tools/update_sw.py)', () => {
  execFileSync('python3', ['tools/update_sw.py', '--check'], { cwd: root });
});

test('everything stored for offline play exists', () => {
  const files = [...read('sw.js').matchAll(/^ {2}'\.\/([^']+)',$/gm)].map((m) => m[1]);
  assert.ok(files.length > 300);
  assert.deepEqual(files.filter((f) => !existsSync(new URL(f, root))), []);
});

test("offline storage never touches the other games' at the same address", () => {
  const sw = read('sw.js');
  assert.match(sw, /const CACHE = 'rainbow-hero-/);
  assert.match(sw, /k\.startsWith\(OURS\) && k !== CACHE/);
  assert.doesNotMatch(sw, /caches\.match\(/);
});

test('the web app manifest has its icons and pictures, and opens full screen', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.display, 'fullscreen');
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const { src } of [...m.icons, ...m.screenshots]) assert.ok(existsSync(new URL(src, root)), src);
});

test('no email addresses or home folders in the repo', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  const found = [];
  for (const f of files.filter((x) => /\.(m?js|css|html|md|json|webmanifest|py|sh|txt|svg|yml)$|^\./.test(x))) {
    for (const [hit] of read(f).matchAll(/[\w.+-]+@[\w-]+\.(?:com|net|org|io|dev|me)\b|\/(?:home|Users)\/\w+/g)) found.push(`${f}: ${hit}`);
  }
  assert.deepEqual(found, []);
});
