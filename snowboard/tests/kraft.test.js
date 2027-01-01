import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, POWERS } from '../js/game.js';
import { MAPS } from '../js/maps.js';
import { HEROES } from '../js/progress.js';

const DT = 1 / 120, NEW = ['kugel', 'glut', 'griff', 'duese', 'feder'];
/** Fährt ohne einen einzigen Sprung und zündet die Kraft, sobald sie bereit ist; hold: Finger bleibt währenddessen liegen. */
function use(power, { map = 'berg', seed = 1, hold = false, from = 8 } = {}) {
  const g = new Game({ seed, map, power, gang: false }), log = []; let low = 1e9, high = 0;
  while (g.time < from && !g.over) { const r = g.rider; if (r.state === 'crash' || (r.state === 'ground' && g.world.gaps.concat(g.world.rocks).some(o => (o.x0 ?? o.x) > r.x && (o.x0 ?? o.x) < r.x + 95))) { g.press(); g.release(); } g.step(DT); g.avalanche.x = Math.min(g.avalanche.x, r.x - 500); }
  g.charge = 1; g.drainEvents(); const x = g.rider.x, ok = g.usePower(); if (hold) g.press();
  for (let t = 0; g.active && t < 20; t += DT) { g.step(DT); log.push(...g.drainEvents()); if (power === 'duese' && g.active && g.active.left < g.active.time - 1.5 && g.active.left > 0.3) { const h = g.line(g.rider.x).y - g.rider.y; low = Math.min(low, h); high = Math.max(high, h); } }
  if (hold) g.release();
  return { g, log, ok, far: g.rider.x - x, low, high };
}

test('Jede geheime Figur hat ihre eigene, neue Kraft', () => { assert.deepEqual(HEROES.filter(h => h.secret).map(h => h.power).sort(), [...NEW].sort()); for (const k of NEW) assert.ok(POWERS[k].time >= 5); });

test('Mit Schneeball, Bandagen, Rucksack und Federn stürzt man auf keiner Map, auch ohne zu springen', () => {
  for (const { id } of MAPS) for (const k of ['kugel', 'griff', 'duese', 'feder']) for (let seed = 1; seed <= 3; seed++) { const { g, ok, log, far } = use(k, { map: id, seed }); if (!ok) continue; assert.ok(!g.over, `${id} ${k} ${seed}: ${g.overReason}`); assert.ok(!log.some(e => e.type === 'crash'), `${id} ${k}`); assert.ok(far > 2000, `${id} ${k} ${far}`); }
});

test('Riesenschneeball: zertrümmert Felsen und wirft am Ende die Lawine zurück', () => {
  const { g, log } = use('kugel'); assert.ok(log.some(e => e.type === 'burst')); assert.ok(g.rider.x - g.avalanche.x >= 1400);
});

test('Goldglut: aus Felsen werden Münzen', () => {
  const g = new Game({ seed: 2, power: 'glut' }); g.charge = 1; g.world.ensure(3000); g.world.rocks = [{ x: g.rider.x + 500, y: g.world.groundAt(g.rider.x + 500), size: 1, hit: false }]; const n = g.world.coins.length; g.usePower();
  for (let i = 0; i < 60; i++) g.step(DT); assert.ok(g.world.rocks.every(k => k.hit)); assert.ok(g.world.coins.length + g.stats.coins >= n + 4); assert.equal(g.stats.smashed, 1);
});

test('Bandagen-Griff: fängt Münzen, an die man sonst nicht kommt', () => {
  const far = power => { const g = new Game({ seed: 2, power }); g.charge = 1; g.usePower(); const x = g.rider.x + 300, c = { x, y: g.world.groundAt(x) - 330, taken: false }; g.world.coins = [c]; for (let i = 0; i < 160; i++) g.step(DT); return c.taken; };
  assert.equal(far('griff'), true); assert.equal(far('glut'), false);
});

test('Raketenrucksack: Halten steigt, Loslassen sinkt, beides in Grenzen', () => {
  const up = use('duese', { hold: true }), down = use('duese'); assert.ok(up.high > 300 && up.high < 560, `${up.high}`); assert.ok(down.low > 20 && down.high < 260, `${down.low} ${down.high}`); assert.equal(up.g.stats.flips, 0);
});

test('Sprungfedern: immer wieder hoch, mit Zeit für Saltos', () => {
  const { log } = use('feder'); const n = log.filter(e => e.type === 'boing').length; assert.ok(n >= 3 && n <= 12, `${n}`);
});
