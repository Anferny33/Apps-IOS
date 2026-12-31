import test from 'node:test';
import assert from 'node:assert/strict';
import { Pace } from '../js/pace.js';

const wobble = i => { const v = Math.sin(i * 12.9898) * 43758.5453; return (v - Math.floor(v)) * 0.6 - 0.3; };
/** Bildfolge eines Geräts; `drop` lässt einzelne Bilder aus. */
function drive(hz, { drop = () => false, count = 3600, whole = true } = {}) {
  const p = new Pace(), out = []; let last = 0;
  for (let i = 1; i < count; i++) { if (drop(i)) continue; let t = i * 1000 / hz + wobble(i); if (whole) t = Math.floor(t); out.push({ ...p.next(t - last), real: t - last }); last = t; }
  return { p, out, end: last / 1000 };
}

for (const hz of [60, 59.94, 60.02, 90, 120]) test(`${hz} Bilder je Sekunde: jedes Bild rückt gleich weit vor`, () => {
  const { out, end } = drive(hz), late = out.slice(60), d = late.map(o => o.dt), mid = 1 / hz;
  assert.equal(new Set(late.map(o => o.n)).size, 1, 'immer gleich viele Schritte');
  assert.ok(Math.max(...d) - Math.min(...d) < mid * 0.04, `${Math.min(...d)}–${Math.max(...d)}`);
  assert.ok(Math.abs(out.reduce((a, o) => a + o.dt, 0) - end) < 0.1, 'das Spiel läuft gleich schnell wie die Uhr');
});

test('Ausgelassene Bilder werden aufgeholt, und dauerndes Auslassen fällt auf', () => {
  const some = drive(60, { drop: i => i % 40 === 0 });
  assert.ok(Math.abs(some.out.reduce((a, o) => a + o.dt, 0) - some.end) < 0.15);
  assert.equal(some.p.struggles(), false);
  assert.equal(drive(60, { drop: i => i % 3 === 0 }).p.struggles(), true);
});

test('Aus dem Hintergrund zurück: kein Sprung', () => {
  const p = new Pace(); for (let i = 0; i < 30; i++) p.next(17);
  const o = p.next(60000); assert.ok(o.dt <= 0.05 && o.h <= 1 / 100);
  assert.ok(p.next(17).dt < 0.02); assert.equal(p.next(0).n, 0);
});
