import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fingerprint } from '../tools/stamp.js';

const root = new URL('../', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const files = JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));

test('Jede Datei des Spiels steht in der Offline-Liste und existiert', () => {
  for (const f of files) assert.ok(f === './' || existsSync(new URL(f, root)), `${f} fehlt`);
  const need = ['./', 'index.html', 'style.css', 'manifest.webmanifest',
    ...readdirSync(new URL('js/', root)).map(f => `js/${f}`), ...readdirSync(new URL('icons/', root)).map(f => `icons/${f}`)];
  assert.deepEqual([...files].sort(), need.sort());
});

test('Die Cache-Version passt zum Inhalt (sonst: npm run stamp)', () => {
  assert.equal(sw.match(/const VERSION = '([^']+)'/)[1], fingerprint(files));
});
