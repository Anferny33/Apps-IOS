import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { SFX, LOOPS, MUSIC, CHASE, sampleFor } from '../js/samples.js';
import { MAPS } from '../js/maps.js';
import { POWERS } from '../js/game.js';
import { loadSave } from '../js/progress.js';

test('Zu jedem Klang gibt es genau eine Datei', () => {
  const want = [...Object.keys(SFX), ...LOOPS, ...Object.keys(MUSIC).map(n => `musik-${n}`)].map(n => `${n}.mp3`);
  assert.deepEqual(readdirSync(new URL('../sounds/', import.meta.url)).sort(), want.sort());
  for (const v of Object.values(SFX)) assert.ok(v > 0 && v <= 1);
});

test('Jede Map hat Musik, jede Superkraft, jedes Reittier und jedes Ende einen Klang', () => {
  for (const { id } of MAPS) { assert.ok(MUSIC[id] > 30, id); assert.ok(LOOPS.includes(CHASE[id] ?? 'lawine')); }
  for (const kind of Object.keys(POWERS)) assert.ok(sampleFor({ type: 'power', kind }) in SFX, kind);
  for (const kind of ['duck', 'yeti', 'snowmobile', 'glider']) assert.ok(sampleFor({ type: 'mount', kind }) in SFX, kind);
  for (const reason of ['avalanche', 'gap']) assert.ok(sampleFor({ type: 'over', reason }) in SFX, reason);
  assert.equal(sampleFor({ type: 'dismount', kind: 'duck' }), 'abwurf');
  for (const type of ['coin', 'ui', 'win', 'trick', 'charged']) assert.equal(sampleFor({ type }), null); // bleiben künstlich
});

test('Musik und Geräusche haben eigene Schalter; wer früher stumm war, bleibt es', () => {
  const box = raw => ({ getItem: () => JSON.stringify(raw) });
  assert.deepEqual([loadSave(box({})).music, loadSave(box({})).muted], [true, false]);
  assert.equal(loadSave(box({ muted: true })).music, false);
  assert.equal(loadSave(box({ muted: true, music: true })).music, true);
  assert.equal(loadSave(box({ music: false })).muted, false);
});
