import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { MAPS } from '../js/maps.js';
import { WERK, wound } from '../js/werk.js';
import { HEROES, deedDone } from '../js/progress.js';

const DT = 1 / 120;
const start = (map = 'globus', seed = 2) => { const g = new Game({ seed, map, power: 'werk' }); for (let i = 0; i < 360; i++) g.step(DT); g.charge = 1; g.usePower(); assert.equal(g.active?.kind, 'werk'); g.drainEvents(); return g; };
const until = (g, done, max = 20) => { const all = []; for (let t = 0; t < max && !done(all); t += DT) { g.step(DT); all.push(...g.drainEvents()); } return all; };
/** Spielt die ganze Kraft durch und lässt jedes Mal bei rel los. */
const play = (g, rel, max = 20) => { const all = []; let t = 0; for (; g.active && !g.over && t < max; t += DT) { const a = g.active; if (!a.dash && a.wind == null && !g.holding) g.press(); else if (wound(a) >= rel || a.wind == null) g.release(); g.step(DT); all.push(...g.drainEvents()); } return { all, t }; };

test('Aufziehwerk: im grünen Bereich losgelassen trägt es weiter als zu früh oder überdreht', () => {
  const shot = rel => { const g = start(); g.world.gaps.length = 0; g.press(); const x0 = g.rider.x; let t = 0; while (g.active.wind != null && wound(g.active) < rel && t < 3) { g.step(DT); t += DT; } g.release(); const x = g.rider.x; until(g, () => !g.active?.dash, 4); assert.ok(x0 < g.rider.x); return { way: g.rider.x - x, los: g.stats }; };
  const good = shot(0.85).way, early = shot(0.3).way, late = shot(9).way;
  assert.ok(good > early * 1.5, `${good} gegen ${early}`); assert.ok(good > late * 1.5, `${good} gegen ${late}`);
});

test('Volle Feder gibt Münzen und mehr Kombo, überdreht nicht', () => {
  for (const [rel, good] of [[0.85, true], [9, false]]) { const g = start(); g.world.gaps.length = 0; const mult = g.mult; g.press(); let e; for (let i = 0; i < 400 && !e; i++) { if (wound(g.active) >= rel) g.release(); g.step(DT); e = g.drainEvents().find(v => v.type === 'werkLos'); } assert.equal(e.good, good); assert.equal(e.slip, !good); assert.equal(e.coins, good ? WERK.coins : 0); if (good) assert.ok(g.mult > mult); }
});

test('wer nicht drückt, schnurrt von selbst los, und die Kraft endet immer', () => {
  const g = start(), all = until(g, () => !g.active); assert.ok(all.some(e => e.type === 'werkLos')); assert.equal(g.active, null);
  assert.ok(play(start(), 0.85).t < 12, 'auch wer immer weiter aufzieht, kommt ans Ende');
});

test('im Flug schon wieder gedrückt: es wird gleich weiter aufgezogen', () => {
  const g = start(); g.press(); until(g, () => wound(g.active) > 0.8); g.release(); assert.ok(g.active.dash); g.step(DT); g.press(); until(g, () => !g.active.dash, 4); g.step(DT); g.step(DT); assert.ok(g.active.wind != null);
});

test('auf allen Maps heil durch Felsen und über Abgründe, die Lawine holt ihn nicht ein', () => {
  for (const { id } of MAPS) for (const rel of [0.3, 0.85, 9]) { const g = start(id, 5); g.avalanche.x = g.rider.x - 700; const { all, t } = play(g, rel); assert.equal(g.over, false, `${id} ${rel}`); assert.ok(!all.some(e => e.type === 'crash'), `${id} ${rel}`); assert.ok(t < 13); assert.ok(g.rider.x - g.avalanche.x > 700, `${id} ${rel}`); }
});

test('Nussknacker Knox ist geheim und kommt nach zweimal Schütteln', () => {
  const h = HEROES.find(v => v.id === 'nuss'); assert.equal(h.power, 'werk'); assert.equal(h.price, Infinity); assert.deepEqual(h.secret, { map: 'globus', stat: 'shakes', goal: 2 }); assert.ok(h.riddle.includes('zweimal'));
  const save = { heroes: ['kai'] }; assert.equal(deedDone(save, 'globus', { shakes: 1 }), null); assert.equal(deedDone(save, 'globus', { shakes: 2 })?.id, 'nuss'); assert.equal(deedDone(save, 'berg', { shakes: 2 })?.id, undefined);
});
