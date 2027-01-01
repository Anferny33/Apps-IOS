import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;

test('Alle Skripte sind fehlerfrei geschrieben', () => {
  for (const f of readdirSync(root + 'js')) execFileSync(process.execPath, ['--check', root + 'js/' + f], { stdio: 'pipe' });
});

test('Alle eingebundenen Dateien und angesprochenen Elemente gibt es', () => {
  const html = readFileSync(root + 'index.html', 'utf8'), main = readFileSync(root + 'js/main.js', 'utf8');
  for (const [, f] of html.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(existsSync(root + f), f);
  for (const [, id] of main.matchAll(/(?:\$|text)\('([a-zA-Z]+)'/g)) assert.ok(html.includes(`id="${id}"`), id);
  for (const f of readdirSync(root + 'js')) for (const [, p] of readFileSync(root + 'js/' + f, 'utf8').matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) assert.ok(existsSync(new URL(p, `file://${root}js/`).pathname), `${f}: ${p}`);
});
