import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { GONDEL } from '../js/gondel.js';
import { UFO } from '../js/ufo.js';
import { MAPS } from '../js/maps.js';

const DT = 1 / 120;
/** play(g): was der Spieler zusätzlich tut; liefert true, wenn getippt wird. */
function ride(kind, { seed = 1, map = 'berg', time = 70, power = null, play = () => false } = {}) {
  const g = new Game({ seed, map, gang: kind, power }), seen = {}; let top = 0;
  while (g.time < time && !g.over) {
    const r = g.rider, w = g.world, near = (o, d) => (o.x0 ?? o.x) > r.x && (o.x0 ?? o.x) < r.x + d, tap = play(g, r);
    if (tap || r.state === 'crash' || (r.state === 'ground' && (w.gaps.some(o => near(o, 70)) || w.rocks.some(o => !o.hit && near(o, 110))))) { g.press(); g.release(); }
    if (r.saucer && r.y > g.line(r.x).y - 150) { g.press(); g.release(); }
    g.step(DT); for (const e of g.drainEvents()) seen[e.type] = (seen[e.type] ?? 0) + 1;
    assert.ok(Number.isFinite(r.x + r.y + r.vx + r.vy), kind); if (r.state === 'roof') top = Math.max(top, g.line(r.x).y - r.y); g.avalanche.x = Math.min(g.avalanche.x, r.x - 500);
  }
  return { g, seen, top };
}
const all = (kind, play, good) => { for (const { id } of MAPS) { let n = 0; for (let seed = 1; seed <= 5; seed++) { const o = ride(kind, { seed, map: id, play }); n += good(o) ? 1 : 0; } assert.ok(n >= 4, `${kind} ${id}: ${n} von 5`); } };

test('Wirbelsturm: hoch hinauf und mit dem richtigen Tipp heraus', () => all('storm', g => g.sturm.now, o => o.g.stats.storms > 0 && o.top > 100));
test('Wirbelsturm: Wer nicht tippt, wird ausgespuckt und stürzt nicht', () => { const { g, seen, top } = ride('storm', { seed: 2 }); assert.ok(seen.sturmSpit >= 1 && !g.stats.storms); assert.ok(top > 380); assert.equal(g.stats.crashes, 0); });

const hop = (g, r) => { const h = g.gondel.here; return h?.phase === 'wait' && r.state === 'ground' && h.x - r.x > 0 && (h.x - r.x) / r.vx < 0.42; };
test('Gondeln: hinspringen, von Schaukel zu Schaukel, weiter Abflug', () => all('swing', (g, r) => hop(g, r) || g.gondel.now, o => o.g.stats.swings > 0));
test('Gondeln: falsch losgelassen heißt nur hinunter, und wer nicht springt, fährt darunter durch', () => {
  const a = ride('swing', { seed: 1, play: (g, r) => hop(g, r) || (r.state === 'roof' && g.gondel.here.t > 0.6) }); assert.ok(a.seen.gondelGrab && a.seen.gondelDrop && !a.g.stats.swings); assert.equal(a.g.stats.crashes, 0);
  const b = ride('swing', { seed: 1 }); assert.ok(b.seen.gondelAhead && !b.seen.gondelGrab);
  assert.ok(GONDEL.cable - GONDEL.cabin - GONDEL.rope > 70, 'man fährt darunter durch, ohne anzustoßen');
});

const dodge = (g, r) => r.state === 'ground' && g.ufo.rings.some(o => !o.passed && !o.top && o.lead > 0 && o.lead / o.v < 0.27);
test('Ufo: grüne überspringen, bei violetten unten bleiben, dann selbst fliegen', () => {
  all('ufo', dodge, o => o.g.stats.ufos > 0 && o.g.stats.flights > 0);
});
test('Ufo: Wer nichts tut, wird von tiefen Ringen gefangen und verliert ein paar Münzen, mehr nicht', () => {
  const { g, seen } = ride('ufo', { seed: 1 }); assert.ok(seen.ufoCatch >= 1); assert.equal(g.stats.crashes, 0); assert.ok(g.stats.coins >= 0);
});
test('Ufo: Wer immer springt, läuft in die hohen Ringe', () => { const { seen } = ride('ufo', { seed: 1, play: (g, r) => r.state === 'ground' && g.ufo.rings.some(o => !o.passed && o.lead > 0 && o.lead / o.v < 0.27) }); assert.ok(seen.ufoCatch >= 1); });
test('Ufo: Eine Rakete des Sprengmeisters holt es herunter', () => { const { g } = ride('ufo', { seed: 1, power: 'werfer', play: g => { if (g.ufo.prey?.lead < 700 && !g.active) { g.charge = 1; g.usePower(); } return false; } }); assert.ok(g.stats.ufos >= 1); assert.equal(UFO.dodges, 3); });
