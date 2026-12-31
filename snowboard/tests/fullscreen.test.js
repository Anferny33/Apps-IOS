import test from 'node:test';
import assert from 'node:assert/strict';
import { fullscreenMode as mode } from '../js/fullscreen.js';

test('Vollbild-Knopf: umschalten, anleiten oder weglassen', () => {
  assert.equal(mode({ app: false, able: true, framed: false }), 'toggle');
  assert.equal(mode({ app: false, able: false, framed: false }), 'guide', 'iPhone im Browser');
  assert.equal(mode({ app: true, able: true, framed: false }), 'none', 'schon vom Home-Bildschirm gestartet');
  assert.equal(mode({ app: false, able: false, framed: true }), 'none', 'eingebettet: Anleitung würde die falsche Seite ablegen');
});
