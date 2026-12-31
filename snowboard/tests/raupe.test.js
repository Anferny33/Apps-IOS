import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { RAUPE, RAUPE_NAMES } from '../js/raupe.js';
import { MAPS } from '../js/maps.js';

const DT = 1 / 120;
/** tap: 'gut' drückt den Knopf im richtigen Moment, 'nie' gar nicht, 'wild' tippt dauernd. */
export function ride({ seed = 1, map = 'berg', dodge = true, tap = 'gut', time = 80, power = null } = {}) {
  const g = new Game({ seed, map, gang: 'raupe', power }), seen = {}, log = [];
  while (g.time < time && !g.over) {
    const r = g.rider, w = g.world, near = (o, d) => (o.x0 ?? o.x) > r.x && (o.x0 ?? o.x) < r.x + d;
    const heap = dodge && g.raupe.heaps.some(o => !o.done && o.x > r.x && o.x - r.x < 130);
    if (r.state === 'ground' && (heap || w.gaps.some(o => near(o, 70)) || w.rocks.some(o => !o.hit && near(o, 110)))) { g.press(); g.release(); }
    if (r.state === 'crash') { g.press(); g.release(); }
    if (r.state === 'roof' && (tap === 'wild' || (tap === 'gut' && g.raupe.now))) { g.press(); g.release(); }
    if (power && !g.active && g.raupe.prey?.lead < 700) { g.charge = 1; g.usePower(); }
    g.step(DT); for (const e of g.drainEvents()) { seen[e.type] = (seen[e.type] ?? 0) + 1; if (e.type.startsWith('raupe')) log.push({ ...e, time: g.time }); }
    assert.ok(Number.isFinite(r.x + r.y + r.vx + r.vy)); g.avalanche.x = Math.min(g.avalanche.x, r.x - 500);
  }
  return { g, seen, log };
}

test('Pistenraupe: über die Haufen, aufs Dach, Knopf gedrückt', () => {
  for (const { id } of MAPS) {
    let wins = 0; for (let seed = 1; seed <= 6; seed++) { const { g, seen } = ride({ seed, map: id }); wins += g.stats.raupen > 0; assert.equal(g.stats.raupen, seen.raupeBust ?? 0); assert.equal(seen.raupeShake, undefined); }
    assert.ok(wins >= 5, `${id}: ${wins} von 6`); assert.ok(RAUPE_NAMES[id]);
  }
});

test('Wer den Knopf verpasst, wird abgeschüttelt und bekommt eine neue Chance', () => {
  const { g, seen, log } = ride({ seed: 2, tap: 'nie', time: 60 });
  assert.ok(seen.raupeShake >= 1 && seen.raupeRamp >= 1 && !g.stats.raupen, JSON.stringify(seen)); assert.ok(seen.raupeFlee >= 1); assert.equal(g.stats.crashes, 0);
  assert.ok(log.filter(e => e.type === 'raupeRamp').length >= 2, 'zweiter Versuch');
});

test('Wer in die Haufen fährt, wird gebremst, und die Rampe bleibt oben', () => {
  const { g, seen } = ride({ seed: 2, dodge: false, time: 60 });
  assert.ok(seen.raupeHeap >= 3); assert.equal(seen.raupeRamp, undefined); assert.equal(g.stats.crashes, 0);
});

test('Zwei Raketen des Sprengmeisters genügen auch', () => {
  const { g, seen } = ride({ seed: 3, dodge: false, power: 'werfer', tap: 'nie', time: 50 });
  assert.equal(g.stats.raupen, 1, JSON.stringify(seen)); assert.equal(seen.raupeHit, RAUPE.rockets - 1);
});

test('Der Fahrer landet nach dem Knopf heil und mit Schwung', () => {
  const { g, seen } = ride({ seed: 1, time: 80 }); assert.ok(seen.raupeBust); assert.equal(g.stats.crashes, 0); assert.ok(g.raupe.here === null);
});
