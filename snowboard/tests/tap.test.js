import test from 'node:test';
import assert from 'node:assert/strict';
import { isTap } from '../js/tap.js';
const t = o => isTap({ dx: 0, dy: 0, out: 0, scrolled: 0, list: false, ...o });

test('Ein verrutschter Finger zählt als Tipp', () => {
  assert.ok(t({}));
  assert.ok(t({ dx: 18, dy: 3, list: true }));
  assert.ok(t({ dx: 3, dy: 24, list: true }));
  assert.ok(t({ dx: 60 }), 'auf einem breiten Knopf außerhalb einer Reihe');
});
test('Wischen und Wegziehen lösen nichts aus', () => {
  assert.ok(!t({ dx: 40, list: true }));
  assert.ok(!t({ dx: 18, scrolled: 12, list: true }));
  assert.ok(!t({ dx: 60, out: 30 }));
});
