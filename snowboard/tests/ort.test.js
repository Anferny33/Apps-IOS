import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, POWERS } from '../js/game.js';
import { ORT, PLACES, SOLVE, ridge } from '../js/ort.js';
import { World } from '../js/world.js';
import { MAPS, mapOf } from '../js/maps.js';
import { HEROES, loadSave } from '../js/progress.js';
import { countOf, partOf, solveOrt, PAGES, reward } from '../js/album.js';

const DT = 1 / 120, KINDS = Object.keys(POWERS);
/** Spiel, das kurz vor dem gewünschten Kraftort steht. */
const at = (place, power, map = 'berg', seed = 1) => {
  const g = new Game({ seed, map, power, gang: true }), w = g.world; for (let x = 20000; !w.shows.some(s => s.ort === place); x += 10000) w.ensure(x);
  const s = w.shows.find(s => s.ort === place), r = g.rider; w.trim(s.x - 3000); Object.assign(r, { x: s.x - 200, y: w.groundAt(s.x - 200), vx: 500, speed: 500, state: 'ground' }); g.avalanche.x = r.x - 900; g.charge = 0.2; return { g, s, r };
};
/** Spielt den Ort; `skill`: löst jede Aufgabe. */
const play = (place, power, { skill = true, map, seed, early = false } = {}) => {
  const { g, s, r } = at(place, power, map, seed), ev = [], low = []; let n = 0;
  while (r.x < s.x1 + 900 && !g.over && n++ < 2400) {
    const o = g.ort, h = o.here, x = o.next;
    if (!h && o.near && g.charge >= 1) { if (skill !== null) assert.ok(g.usePower()); }
    if (h && skill) {
      const act = h.how.act;
      if (act === 'tipp') { g.release(); if (x && x.wait < 0.05) g.press(); }
      if (act === 'halt') { if (x && x.wait < 0.1) { if (!g.holding) g.press(); } else g.release(); }
      if (act === 'wisch' && x && x.wait < 0.1) g.stunt(x.b.dir, true);
      if (act === 'flug') { const want = x ? x.b.star : 60; if (h.lift + h.vel * 0.12 < want) { if (!g.holding) g.press(); } else g.release(); }
      if (act === 'mal') g.aim = o.top(h.u) - (x ? x.b.star : 60) - 20;
    }
    g.step(DT); ev.push(...g.drainEvents()); if (h && g.ort.here) low.push(g.world.groundAt(r.x) - r.y);
  }
  return { g, s, r, ev, low, done: ev.find(e => e.type === 'ortDone') };
};

test('Jede Superkraft löst jeden Kraftort auf ihre eigene Art', () => {
  for (const place of Object.keys(PLACES)) {
    assert.deepEqual(Object.keys(SOLVE[place]).sort(), [...KINDS].sort(), place);
    assert.equal(new Set(Object.values(SOLVE[place]).map(s => s.name)).size, KINDS.length, place);
    for (const power of KINDS) { const { done, g, low } = play(place, power); assert.ok(done, `${place} ${power}`); assert.equal(done.good, 3, `${place} ${power}: ${done.good}`); assert.ok(done.solved && g.stats.orte === 1); assert.ok(!g.over && g.stats.crashes === 0, `${place} ${power}`); assert.ok(Math.min(...low) > -3, `${place} ${power}: im Boden ${Math.min(...low)}`); }
  }
});
test('Wer nichts tut, kommt trotzdem heil hindurch, bekommt aber weniger und keinen Sticker', () => {
  for (const place of Object.keys(PLACES)) for (const power of KINDS) { const { done, g } = play(place, power, { skill: false }); assert.ok(done && !done.solved, `${place} ${power} ${done?.good}`); assert.ok(!g.over && g.stats.crashes === 0 && g.stats.orte === 0); }
});
test('Ohne Superkraft führt auf jeder Map ein einfacher Weg vorbei', () => {
  for (const { id } of MAPS) for (const place of Object.keys(PLACES)) { const { ev, g, s, r } = play(place, 'rakete', { skill: null, map: id }); assert.ok(r.x > s.x1 && !g.over, `${id} ${place} ${g.overReason}`); assert.ok(!ev.some(e => ['ortStart', 'crash'].includes(e.type)), `${id} ${place}`); assert.ok(ev.some(e => e.type === 'ortPast')); }
});
test('Kraftorte kommen auf jeder Map, der erste früh, zwei von drei Abschnitten, und nichts steht im Weg', () => {
  for (const { id, course } of MAPS) for (let seed = 1; seed <= 4; seed++) {
    const w = new World(seed, course, 'eis', true); w.ensure(260000); const list = w.shows.map(s => !!s.ort); assert.ok(list.length > 2, `${id} ${list.length}`); assert.ok(w.shows[0].x < 42000, `${id} ${seed} ${w.shows[0].x}`); list.forEach((o, i) => assert.equal(o, i % 3 < 2, id));
    const orte = w.shows.filter(s => s.ort); if (orte.length > 1) assert.notEqual(orte[0].ort, orte[1].ort);
    for (const s of orte) { for (const k of ['rocks', 'gaps', 'mounts', 'rails', 'decks', 'towers', 'hangs', 'leaps', 'vents']) assert.ok(!w[k].some(o => (o.x1 ?? o.x) > s.x - 60 && (o.x0 ?? o.x) < s.x1 + 300), `${id} ${seed} ${s.ort}: ${k}`); assert.ok(s.x1 - s.x0 >= PLACES[s.ort].long - 60); }
  }
  assert.ok(!new World(1, mapOf('berg').course, 'eis').shows.some(s => s.ort)); // ohne Überraschungen auch keine Kraftorte
});
test('Läuft die Kraft schon, geht es von selbst hinein; der Riese hat einen glatten Rücken', () => {
  const { g, s, r } = at('bruecke', 'rakete'); g.charge = 1; r.x = s.x0 - 1200; r.y = g.line(r.x).y; g.usePower(); assert.ok(!g.ort.here); let n = 0; while (!g.ort.here && n++ < 600) g.step(DT); assert.ok(g.ort.here && g.active.ort);
  for (let x = -400; x < 1560; x += 10) assert.ok(Math.abs(ridge(x + 10) - ridge(x)) < 16, `${x} ${ridge(x + 10) - ridge(x)}`);
});
test('Ein Kraftort-Sticker braucht vier verschiedene Figuren und übersteht das Speichern', () => {
  let save = loadSave({ getItem: () => null }); for (const [i, h] of HEROES.slice(0, 4).entries()) { assert.equal(countOf(save, 'kraft-tor'), 0); save = solveOrt(solveOrt(save, 'tor', h.id), 'tor', h.id); assert.equal(partOf(save, 'tor').have, i + 1); } assert.equal(countOf(save, 'kraft-tor'), 1);
  const again = loadSave({ getItem: () => JSON.stringify(save) }); assert.deepEqual(again.kraft, save.kraft);
  for (const p of ['bruecke', 'riese']) for (const h of HEROES.slice(0, 4)) save = solveOrt(save, p, h.id); const full = reward(save); assert.ok(full.full.some(p => p.id === 'kraft')); assert.equal(PAGES.find(p => p.id === 'kraft').items.length, 3);
});
