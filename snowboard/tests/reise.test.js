import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { MAPS, mapOf } from '../js/maps.js';
import { World, Beyond } from '../js/world.js';
import { SURF } from '../js/surf.js';
import { PIZZA } from '../js/pizza.js';
import { REISE_ATLAS } from '../js/reise-atlas.js';
import { botControl } from './bot.js';

const DT = 1 / 120;
/** Fährt bis `until`; play(g) darf eingreifen und gibt true zurück, wenn der Bot pausieren soll. */
function ride(g, seconds, play = () => false, until = () => false) {
  const seen = {}; for (const end = g.time + seconds; g.time < end && !g.over && !until(g);) { g.avalanche.x = g.surfer?.here ? g.avalanche.x : Math.min(g.avalanche.x, g.rider.x - 700); if (!play(g)) botControl(g); g.step(DT); for (const e of g.drainEvents()) seen[e.type] = (seen[e.type] ?? 0) + 1; } return seen;
}
const hop = g => { const p = g.portal.here, r = g.rider; if (!p) return false; if (p.x > r.x && p.x - r.x < r.vx * 0.3 && r.state === 'ground') { g.press(); g.release(); } return true; };
const near = (o = {}) => { const g = new Game({ seed: 2, gang: true, ...o }); for (let i = 0; i < 360; i++) { g.avalanche.x = g.rider.x - 900; g.step(DT); } g.world.gaps = []; if (g.rider.state !== 'ground') for (let i = 0; i < 400 && g.rider.state !== 'ground'; i++) g.step(DT); g.avalanche.x = g.rider.x - 180; g.drainEvents(); return g; };

test('Lawinen-Surfen: Ein Sprung dicht vor ihr führt auf den Kamm, am Ende liegt sie weit zurück', () => {
  for (const { id } of MAPS) {
    const g = near({ map: id }); assert.ok(g.surfer.open, id); g.press(); g.release(); assert.equal(g.rider.state, 'roof'); let flips = 0;
    for (let i = 0; i < 1500 && g.surfer.here; i++) { if (g.surfer.now) { g.press(); g.release(); flips++; } g.step(DT); const r = g.rider; if (g.surfer.here?.phase === 'ride') { const h = g.line(r.x).y - r.y; assert.ok(h > 120 && h < 380, `${id} ${h}`); } }
    assert.ok(!g.over && g.stats.surfs === 1 && flips >= 4, `${id} ${flips}`); assert.ok(g.rider.x - g.avalanche.x > 1100); assert.ok(!g.surfer.open && g.surfer.wait > g.time + 40, 'danach ist Pause');
  }
});
test('Lawinen-Surfen: genug Zeit zum Tippen, auch in der Luft und nach einem Sturz', () => {
  for (const state of ['air', 'crash']) for (const wait of [0.1, 1, 2.5]) { const g = near(); if (state === 'crash') { g.avalanche.x = g.rider.x - 400; g.bail(); } else { g.avalanche.x = g.rider.x - 600; g.press(); g.release(); g.step(DT); g.avalanche.x = g.rider.x - 400; }
    g.step(DT); assert.ok(g.drainEvents().some(e => e.type === 'surfNear'), state); for (let i = 0; i < wait * 120; i++) g.step(DT); assert.ok(g.surfer.open, `${state} ${wait}`); g.press(); g.release(); assert.equal(g.rider.state, 'roof'); }
});
test('Lawinen-Surfen: nur dicht genug und nicht im Freeride; wer nicht springt, wird erwischt', () => {
  const g = near(); g.avalanche.x = g.rider.x - SURF.near - 50; assert.ok(!g.surfer.open); g.press(); g.release(); assert.equal(g.rider.state, 'air');
  assert.equal(new Game({ seed: 1, gang: true, free: { time: 60 } }).surfer, null);
  const h = near(); for (let i = 0; i < 2400 && !h.over; i++) { h.avalanche.x += 2; h.step(DT); } assert.equal(h.overReason, 'avalanche');
});
test('Lawinen-Surfen: Schneekanone und falsches Tippen werfen nicht ab', () => {
  const g = near(); g.press(); g.release(); for (let i = 0; i < 200; i++) g.step(DT); const x = g.rider.x; g.avalanche.x -= 1900; g.press(); g.release(); g.step(DT); assert.ok(Math.abs(g.rider.x - x) < 20); assert.equal(g.rider.state, 'roof');
});

test('Portal: von jeder Map in jede andere und heil zurück', () => {
  for (const { id } of MAPS) for (const { id: to } of MAPS) { if (id === to) continue;
    const g = new Game({ seed: 5, map: id, gang: 'portal' }); g.portal.ready = to; const seen = ride(g, 60, hop, x => x.hidden); if (!g.hidden) continue; // verpasst
    assert.equal(g.map, to); assert.equal(g.portal.ready, null, 'für das nächste müssen erst Bilder geladen werden'); assert.ok(seen.portalIn === 1); const more = ride(g, 40, undefined, x => !x.hidden); assert.ok(!g.over && more.portalOut === 1, `${id} ${to}`); assert.equal(g.map, id); assert.deepEqual(g.feel, { air: 1, pace: 1, rail: 1, ...mapOf(id).course.feel }); assert.ok(g.rider.x - g.avalanche.x > 800); }
});
test('Hinter dem Portal gibt es keine Abgründe, Höhlen und Überraschungen', () => {
  for (const { id, course } of MAPS) for (let seed = 1; seed <= 12; seed++) { const w = new Beyond(40000, course, seed); for (const k of ['gaps', 'decks', 'towers', 'plunges', 'huts', 'hangs', 'loops', 'gangs', 'portals']) assert.equal(w[k].length, 0, `${id} ${seed} ${k}`); assert.ok(w.exit > 46000 && w.exit < 53000 && w.coins.length > 15, `${id} ${w.exit} ${w.coins.length}`); for (let x = 39000; x < w.exit + 2000; x += 40) assert.ok(Number.isFinite(w.groundAt(x))); }
});
test('Ohne geladene Bilder erscheint kein Portal, und wer vorbeispringt, bekommt noch Versuche', () => {
  const g = new Game({ seed: 5, gang: 'portal' }); assert.ok(g.portal.soon); assert.ok(!ride(g, 40).portalAhead);
  const h = new Game({ seed: 5, gang: 'portal' }); h.portal.ready = 'ski'; const seen = ride(h, 40, x => !!x.portal.here); assert.ok(seen.portalAhead && seen.portalMiss >= 1 && !seen.portalIn, JSON.stringify(seen));
});

test('Riesenwal: nur in der Gletscherwelt, verschluckt und pustet wieder hinaus', () => {
  for (const { id, course } of MAPS) { const w = new World(3, course, null, true); w.ensure(700000); assert.equal(w.whales.length > 0, id === 'gipfel', id); }
  let n = 0; for (let seed = 1; seed <= 6; seed++) { const g = new Game({ seed, map: 'gipfel', gang: 'whale' }), seen = ride(g, 60, undefined, x => x.stats.whales && !x.hidden); if (!seen.walIn) continue; n++; assert.equal(seen.walOut, 1); assert.equal(g.stats.secrets, 0, 'zählt nicht als geheimer Ort'); assert.ok(g.rider.vy < -400 && g.rider.state === 'air'); const c = g.stats.crashes; ride(g, 3); assert.equal(g.stats.crashes, c); } assert.ok(n >= 4, `${n}`);
});

test('Pizzabote: alle vier Hütten beliefert gibt Trinkgeld und Bonus', () => {
  for (const { id } of MAPS) { const g = new Game({ seed: 2, map: id, gang: 'pizza' }), seen = ride(g, 60, x => { const t = x.pizza.target; if (x.pizza.ready && t && t.x - x.rider.x < 300) x.pizza.throw(); return false; }); assert.equal(seen.pizzaFed, PIZZA.huts, `${id} ${JSON.stringify(seen)}`); assert.equal(g.stats.pizzas, 1); }
});
test('Pizzabote: genug Zeit bis zur ersten Hütte, und vor jeder Hütte rechtzeitig das Signal', () => {
  for (const { id } of MAPS) { const g = new Game({ seed: 2, map: id, gang: 'pizza' }); let bag, now = null; const waits = [];
    ride(g, 60, x => { const p = x.pizza, t = p.target; if (p.here?.on) { bag ??= x.time; if (t?.called && t !== now) { now = t; t.at = x.time; if (t === p.here.huts[0]) assert.ok(x.time - bag > 1.6, `${id}: ${x.time - bag}`); } if (t && t.x - x.rider.x < 40) { waits.push(x.time - t.at); p.throw(); } } return false; });
    assert.equal(waits.length, PIZZA.huts, id); assert.ok(Math.min(...waits) > 0.75, `${id} ${waits}`); }
});
test('Pizzabote: zu früh geworfen landet im Schnee, und nichts tun schadet nicht', () => {
  const g = new Game({ seed: 2, gang: 'pizza' }), seen = ride(g, 60, x => { if (x.pizza.ready && !x.pizza.target && x.pizza.ammo > 3) x.pizza.throw(); return false; }); assert.ok(seen.pizzaLost >= 2 && seen.pizzaMiss === PIZZA.huts && !g.stats.pizzas, JSON.stringify(seen)); assert.equal(g.pizza.ready, false);
});

test('Entwickler-Modus: die neuesten Überraschungen kommen zuerst', () => {
  const names = ['gangs', 'raupen', 'storms', 'swings', 'ufos', 'balloons', 'pizzas', 'portals', 'whales'];
  const at = id => { const w = new World(3, mapOf(id).course, null, 'neu'); w.ensure(260000); return names.flatMap(k => w[k].map(z => [z.x0, k])).sort((a, b) => a[0] - b[0]).slice(0, 3).map(z => z[1]); };
  assert.deepEqual(at('gipfel'), ['portals', 'pizzas', 'whales']); assert.deepEqual(at('berg').slice(0, 2), ['portals', 'pizzas']);
});
test('Bilder: eine Pizzahütte für jede Map', () => { for (const { id } of MAPS) assert.ok(REISE_ATLAS[`pizza-${id}`], id); for (const n of ['portal', 'ranzen', 'pizza', 'wal', 'walrueck']) assert.ok(REISE_ATLAS[n], n); });
