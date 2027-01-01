import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { FLUG, MANEUVERS } from '../js/flug.js';
import { MAPS } from '../js/maps.js';

const DT = 1 / 120;
const wing = (map = 'berg', seed = 1) => { const g = new Game({ seed, map, power: 'flug', gang: false }); for (let i = 0; i < 480; i++) { if (g.rider.state === 'crash') { g.press(); g.release(); } g.step(DT); } g.avalanche.x = g.rider.x - 900; g.charge = 1; g.drainEvents(); g.usePower(); return g; };
const high = g => g.line(g.rider.x).y - g.rider.y;

test('Ikarus fliegt die ganze Zeit, auf jeder Map, und kommt heil wieder herunter', () => {
  for (const { id } of MAPS) for (const seed of [1, 2]) { const g = wing(id, seed), x = g.rider.x; let n = 0, t = 0; while (g.active) { g.step(DT); t++; n += g.rider.state === 'air'; assert.ok(high(g) > 10, id); } assert.ok(n / t > 0.95, id); assert.ok(g.rider.x - x > 5500, `${id} ${g.rider.x - x}`);
    for (let i = 0; i < 400 && g.rider.state === 'air'; i++) g.step(DT); assert.ok(!g.over && g.rider.state !== 'crash', id); }
});
test('Halten steigt bis über die Sonnengrenze, Loslassen gleitet bis knapp über den Schnee', () => {
  const up = wing(); up.press(); let top = 0; for (let i = 0; i < 600 && up.active; i++) { up.step(DT); top = Math.max(top, high(up)); } assert.ok(top > FLUG.sun && top > 3000, `${top}`);
  const low = wing(); for (let i = 0; i < 500; i++) low.step(DT); assert.ok(high(low) < FLUG.skim && high(low) > 15, `${high(low)}`); assert.ok(low.rider.vx > 880, 'im Tiefflug am schnellsten');
});
test('Zu lange an der Sonne: erst die Warnung, dann schmelzen die Flügel; wer rechtzeitig sinkt, fliegt weiter', () => {
  const g = wing(), log = []; g.press(); while (g.active) { g.step(DT); log.push(...g.drainEvents().map(e => e.type)); } assert.ok(log.indexOf('sunWarn') >= 0 && log.indexOf('molten') > log.indexOf('sunWarn')); for (let i = 0; i < 600 && g.rider.state === 'air'; i++) g.step(DT); assert.ok(!g.over);
  const s = wing(); s.press(); let warned = false, melted = false; while (s.active) { s.step(DT); for (const e of s.drainEvents()) { if (e.type === 'sunWarn') { warned = true; s.release(); } if (e.type === 'molten') melted = true; } } assert.ok(warned && !melted);
});
test('Flugmanöver: jede Wischrichtung zählt wie ein Trick, Abwechslung verlängert den Flug', () => {
  const g = wing(), names = []; let t = 0; for (const dir of Object.keys(MANEUVERS)) { assert.ok(g.stunt(dir, true), dir); assert.equal(g.stunt(dir, true), false, 'nicht zwei zugleich'); while (g.active?.man) { g.step(DT); t += DT; } for (let i = 0; i < 20; i++) { g.step(DT); t += DT; } } for (const e of g.drainEvents()) if (e.type === 'trick') names.push(e.name);
  assert.deepEqual(names, Object.values(MANEUVERS).map(m => m.name)); assert.equal(g.stats.stunts, 4); assert.ok(g.mult >= 4); assert.ok(g.active.left > g.active.time - t + 2, 'länger in der Luft');
  const p = g.trickPoints; g.mult = 1; g.stunt('left', true); while (g.active?.man) g.step(DT); assert.ok(g.trickPoints - p < MANEUVERS.left.points / 2, 'Wiederholung zählt weniger');
});
test('Auch von ganz oben kommt er auf jeder Map heil herunter', () => {
  for (const { id } of MAPS) for (const seed of [1, 2, 3]) { const g = wing(id, seed), c = g.stats.crashes; let top = 0; while (g.active) { g[high(g) > FLUG.sun + 200 ? 'release' : 'press'](); g.step(DT); top = Math.max(top, high(g)); } g.release();
    assert.ok(top > 2500, `${id} ${top}`); let n = 0; while (g.rider.state === 'air' && n++ < 2400) g.step(DT); for (let i = 0; i < 60; i++) g.step(DT); assert.ok(!g.over && g.stats.crashes === c, `${id} ${seed} ${g.overReason}`); }
});
