import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { World } from '../js/world.js';
import { mapOf } from '../js/maps.js';
import { TUNE, TOYS } from '../js/globus.js';
import { stickerFor } from '../js/album.js';

const DT = 1 / 120;
/** Spiel kurz vor dem ersten Ding dieser Art. */
const at = (kind, seed = 1) => {
  const g = new Game({ seed, map: 'globus', gang: false }), w = g.world, find = () => w.toys.find(o => o.kind === kind); for (let x = 10000; !find(); x += 8000) w.ensure(x); const o = find(), x = (o.x ?? o.x0) - 320, r = g.rider;
  w.trim(x - 2500); Object.assign(r, { x, y: w.groundAt(x), vx: 520, speed: 520, state: 'ground' }); g.avalanche.x = x - 900; return { g, o, r };
};
const run = (g, time, act) => { const ev = []; for (let t = 0; t < time && !g.over; t += DT) { act?.(g); g.step(DT); ev.push(...g.drainEvents()); } return ev; };

test('Schachtelteufel: wirft durch das ganze Glockenspiel, und die Töne ergeben das Lied', () => {
  for (let seed = 1; seed <= 6; seed++) { const { g } = at('box', seed), ev = run(g, 5), notes = ev.filter(e => e.type === 'glocke').map(e => e.note); assert.ok(ev.some(e => e.type === 'teufel')); assert.deepEqual(notes, TUNE, `Lauf ${seed}`); assert.ok(ev.some(e => e.type === 'glockenAlle')); assert.equal(g.stats.crashes, 0); }
});
test('Zuckerringe: alle drei liegen auf der Bahn, ein Trick im Ring zählt doppelt', () => {
  for (let seed = 1; seed <= 6; seed++) { const { g } = at('ramp', seed), ev = run(g, 4); assert.equal(ev.filter(e => e.type === 'ring').length, 3, `Lauf ${seed}`); assert.equal(g.stats.crashes, 0); }
  const { g } = at('ramp'); g.tricks = ['grab', 'dreher']; let first = true; const ev = run(g, 4, x => { if (first && x.rider.state === 'air' && x.rider.airTime > 0.25) { first = false; x.stunt('right', true); } }); assert.ok(ev.some(e => e.type === 'ring' && e.trick && e.coins === 6));
});
test('Trommeln: eine federt zur nächsten, mit und ohne Tipp; im Takt getippt bringt mehr', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { g } = at('drum', seed), ev = run(g, 8); assert.equal(ev.filter(e => e.type === 'trommel').length, 4, `Lauf ${seed}`); assert.ok(ev.some(e => e.type === 'trick' && e.name === 'Trommelwirbel')); assert.equal(g.stats.crashes, 0);
    const b = at('drum', seed), good = run(b.g, 10, x => { const r = x.rider, o = x.world.toys.find(q => q.kind === 'drum' && !q.hit && Math.abs(q.x - r.x) < 70); x.release(); if (o && (r.state === 'ground' || r.vy > 0) && r.y > o.y - TOYS.drum.top - 60) x.press(); }); assert.ok(good.filter(e => e.type === 'trommel' && e.good).length >= 3, `Lauf ${seed}`); assert.ok(b.g.stats.coins > g.stats.coins); assert.equal(b.g.stats.crashes, 0);
  }
});
test('Riesenkatze: erst schauen, dann rütteln; alles schwebt, Tippen stößt hoch, und man landet heil', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const { g, r } = at('katze', seed); let top = 0, n = 0; const ev = run(g, 14, x => { if (x.toys.floating) { top = Math.max(top, x.line(r.x).y - r.y); if (n++ % 50 === 0) x.press(); else x.release(); } });
    const types = ev.map(e => e.type); assert.ok(types.indexOf('katze') >= 0 && types.indexOf('schuetteln') > types.indexOf('katze') && types.indexOf('landen') > types.indexOf('schuetteln')); assert.ok(top > 250 && top < 900, `${top}`); assert.ok(!g.over && g.stats.crashes === 0 && g.stats.shakes === 1); assert.ok(g.stats.coins > 10);
  }
  assert.equal(stickerFor({ type: 'landen' }, 'globus'), 'katze');
});
test('Alles davon kommt früh und regelmäßig, und im Weg steht nichts', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const w = new World(seed, mapOf('globus').course, 'eis', true); w.ensure(150000); for (const k of ['box', 'drum', 'ramp']) assert.ok(w.toys.find(o => o.kind === k)?.x < 30000, `${seed} ${k}`); assert.ok(w.toys.find(o => o.kind === 'katze').x0 < 40000, `${seed}`);
    for (const o of w.toys) { const a = (o.x0 ?? o.x) - 100, b = o.x1 ?? o.x + 900; for (const k of ['rocks', 'gaps', 'rails', 'mounts', 'decks', 'shows']) assert.ok(!w[k].some(q => (q.x1 ?? q.x) > a && (q.x0 ?? q.x) < b), `${seed} ${o.kind}: ${k}`); }
  }
  assert.equal(new World(1, mapOf('berg').course, 'eis', true).toys.length, 0);
});
