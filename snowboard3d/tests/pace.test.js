// Automatische Entlastung: senkt den Aufwand, bis es flüssig läuft, und stellt scharf, wenn es nichts bringt
import test from 'node:test';
import assert from 'node:assert/strict';
import { Pace } from '../js/pace.js';

/** Fährt eine Minute; `fps(stufe, sekunde)` beschreibt das Gerät. Liefert die Stufe am Ende und den Verlauf. */
function ride(fps, last = 5, seconds = 60) {
  const p = new Pace(last), seen = [0];
  for (let t = 0; t < seconds; t += 0.5) { const n = p.sample(fps(p.level, t)); if (n != null) { assert.equal(n, p.level); seen.push(n); } }
  return { level: p.level, seen, p };
}

test('Ein schnelles Gerät bleibt bei voller Schärfe', () => assert.deepEqual(ride(() => 60).seen, [0]));

test('Kurze Ruckler ändern nichts', () => assert.deepEqual(ride((l, t) => (t % 5 < 1 ? 30 : 60)).seen, [0]));

test('Bringt erst eine spätere Stufe etwas, geht es bis dorthin weiter', () => {
  assert.equal(ride(l => [43, 46, 53, 56, 59, 60][l]).level, 2);
  assert.equal(ride(l => [30, 30, 60, 60, 60, 60][l]).level, 2, 'Anzeige springt zwischen 30 und 60');
  assert.equal(ride(l => [30, 30, 30, 30, 30, 60][l]).level, 5, 'erst ohne Schatten flüssig');
});

test('Wird es nach einem Schritt kurz schwerer, wird der Schritt nicht zurückgenommen', () => {
  const { level } = ride((l, t) => (t > 3 && t < 6 ? [30, 40, 50, 60, 60, 60][l] : [40, 49, 60, 60, 60, 60][l]));
  assert.ok(level >= 2 && level <= 3, String(level));
});

test('Im Stromsparmodus wird am Ende wieder scharf gestellt, und dabei bleibt es', () => {
  const { level, seen } = ride(() => 30);
  assert.equal(level, 0); assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 0]);
});

test('Ein langsames Gerät, dem die niedrigste Stufe hilft, bleibt dort', () => assert.equal(ride(l => 20 + l * 4).level, 5));

test('Pausen zählen nicht als Ruckeln', () => {
  const p = new Pace(5);
  for (let i = 0; i < 20; i++) { p.sample(30); p.sample(30); p.rest(); }
  assert.equal(p.level, 0);
});
