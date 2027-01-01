import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, POWERS, railAt } from '../js/game.js';
import { MAPS } from '../js/maps.js';
import { HEROES } from '../js/progress.js';

const DT = 1 / 120, NEW = ['kugel', 'glut', 'griff', 'duese', 'feder', 'bahn', 'glocke'];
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

test('Mit Schneeball, Bandagen, Rucksack, Federn und Polarlicht stürzt man auf keiner Map, auch ohne zu springen', () => {
  for (const { id } of MAPS) for (const k of ['kugel', 'griff', 'duese', 'feder', 'bahn']) for (let seed = 1; seed <= 3; seed++) { const { g, ok, log, far } = use(k, { map: id, seed }); if (!ok) continue; assert.ok(!g.over, `${id} ${k} ${seed}: ${g.overReason}`); assert.ok(!log.some(e => e.type === 'crash'), `${id} ${k}`); assert.ok(far > 2000, `${id} ${k} ${far}`); }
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

test('Polarlicht-Bahn: trägt durch die Luft und führt weich zur Piste zurück', () => {
  for (const { id } of MAPS) { const g = new Game({ seed: 3, map: id, power: 'bahn', gang: false }); g.charge = 1; g.usePower(); const { rail } = g.rider; assert.ok(rail.lights, id); let top = 0;
    for (let x = rail.x0; x < rail.x1; x += 15) { const h = g.line(x).y - railAt(rail, x).y; top = Math.max(top, h); assert.ok(h > -2, `${id} ${Math.round(x)}: ${h}`); } assert.ok(top > 180, `${id} ${top}`); assert.ok(g.line(rail.x1).y - railAt(rail, rail.x1).y < 90, id); }
});

test('Polarlicht-Bahn: abspringen, Salto drehen und wieder auf dem Band landen', () => {
  const g = new Game({ seed: 3, power: 'bahn', gang: false }); g.charge = 1; g.usePower(); const { rail } = g.rider; for (let i = 0; i < 120; i++) g.step(DT);
  g.press(); g.step(DT); g.release(); assert.equal(g.rider.state, 'air'); let back = false; for (let i = 0; i < 360 && !back; i++) { g.step(DT); back = g.rider.rail === rail; } assert.ok(back);
});

test('Kuhglocke: Felsen zerspringen, die Lawine weicht, der Multiplikator steigt', () => {
  const g = new Game({ seed: 2, power: 'glocke', gang: false }); g.charge = 1; g.world.ensure(3000); g.world.rocks = [300, 500].map(d => ({ x: g.rider.x + d, y: g.world.groundAt(g.rider.x + d), size: 1, hit: false })); g.avalanche.x = g.rider.x - 320; const a = g.avalanche.x; g.usePower(); for (let i = 0; i < 20; i++) g.step(DT);
  assert.equal(g.stats.smashed, 2); assert.ok(g.avalanche.x < a - 100); assert.equal(g.mult, 2); const log = []; for (let i = 0; i < 720; i++) { g.step(DT); log.push(...g.drainEvents()); } assert.ok(log.filter(e => e.type === 'chime').length >= 6);
});

test('Bandagen und Polarlicht halten die Lawine auf, am Ende der Bahn liegt sie weit zurück', () => {
  const start = power => { const g = new Game({ seed: 2, power, gang: false }); for (let i = 0; i < 480; i++) g.step(DT); g.charge = 1; g.avalanche.x = g.rider.x - 800; g.usePower(); return g; };
  const moved = power => { const g = start(power), x = g.avalanche.x; for (let i = 0; i < 24; i++) g.step(DT); return g.avalanche.x - x; };
  const plain = moved('mond'); for (const k of ['griff', 'bahn']) assert.ok(moved(k) < plain * 0.45, `${k} ${moved(k)} ${plain}`);
  const g = start('bahn'), log = []; while (g.active) { g.avalanche.x = Math.max(g.avalanche.x, g.rider.x - 400); g.step(DT); log.push(...g.drainEvents()); } assert.ok(log.some(e => e.type === 'dazzle')); assert.ok(g.rider.x - g.avalanche.x > 1400 && g.boost > 1 && !g.over);
});

test('Bandagen räumen Felsen weg, und Raketen auf die Lawine schieben an', () => {
  const g = new Game({ seed: 2, power: 'griff', gang: false }); g.charge = 1; g.world.ensure(3000); g.world.rocks = [500, 800].map(d => ({ x: g.rider.x + d, y: g.world.groundAt(g.rider.x + d), size: 1, hit: false })); const far = g.world.rocks[1].x; g.usePower(); while (g.rider.x < far) g.step(DT); assert.equal(g.stats.smashed, 2); assert.equal(g.stats.crashes, 0);
  const w = new Game({ seed: 2, power: 'werfer', gang: false }); for (let i = 0; i < 240; i++) w.step(DT); w.world.rocks = []; w.world.gaps = []; w.avalanche.x = w.rider.x - 500; w.charge = 1; w.usePower(); let push = 0; for (let i = 0; i < 300; i++) { w.world.rocks = []; w.step(DT); push = Math.max(push, w.boost); } assert.ok(push > 1);
});

/** Eisprinzessin auf einer ruhigen Strecke, mit gezündeter Kraft. */
const ice = (map = 'berg', seed = 1) => { const g = new Game({ seed, map, power: 'eis', gang: false }); for (let i = 0; i < 480; i++) { if (g.rider.state === 'crash') { g.press(); g.release(); } g.step(DT); } g.avalanche.x = g.rider.x - 900; g.charge = 1; g.usePower(); return g; };
test('Eiszauber: Nach jedem Absprung entsteht unter ihr genau eine Bahn, auf der sie weich landet und wieder abspringen kann', () => {
  for (const { id } of MAPS) { const g = ice(id), r = g.rider; let tracks = 0, slid = 0, last = null, wait = 0; g.world.hangs = [];
    while (g.active) { wait -= DT; if (wait < 0 && (r.state === 'ground' || r.rail?.frost && r.x > r.rail.x0 + 300)) { g.press(); g.step(DT); g.release(); wait = 0.3; } g.step(DT); if (r.rail?.frost && r.rail !== last) { last = r.rail; slid++; } for (const e of g.drainEvents()) { assert.notEqual(e.type, 'crash', id); if (e.type === 'iceTrack') tracks++; } }
    assert.ok(tracks >= 1 && tracks <= 9 && slid >= 1, `${id} ${tracks} ${slid}`); assert.ok(!g.over); }
});
test('Eiszauber: Die Bahn beginnt dicht unter ihr und endet kurz über der Piste; wer hält, dreht erst seinen Salto', () => {
  const g = ice(), r = g.rider; while (r.state !== 'ground') g.step(DT); g.press(); g.release(); let t = null; while (!t) { g.step(DT); t = g.active.track; } assert.ok(railAt(t, r.x).y - r.y >= 0 && railAt(t, r.x).y - r.y < 20); assert.ok(g.line(t.x1).y - railAt(t, t.x1).y < 40); for (let x = t.x0; x < t.x1; x += 20) assert.ok(g.line(x).y - railAt(t, x).y > 5, `${x}`);
  const h = ice(); while (h.rider.state !== 'ground') h.step(DT); h.press(); for (let i = 0; i < 70; i++) h.step(DT); assert.equal(h.active.track, undefined, 'beim Drehen entsteht keine');
  const before = g.stats.grind; while (r.state === 'air') g.step(DT); for (let i = 0; i < 40; i++) g.step(DT); assert.equal(g.stats.grind, before, 'zählt nicht als Schiene');
});
