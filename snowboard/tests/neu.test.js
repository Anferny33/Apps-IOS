import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { BALLON } from '../js/ballon.js';
import { TAXI } from '../js/taxi.js';
import { MAPS } from '../js/maps.js';
import { loadSave, HEROES, deedDone, freeHero, buyHero, unlockAll } from '../js/progress.js';

const DT = 1 / 120, types = l => l.map(e => e.type);
const calmAhead = g => { g.avalanche.x = Math.min(g.avalanche.x, g.rider.x - 500); };
/** Fährt bis zum ersten Ballon und springt; flip: so lange wird zwischen den Ballons gehalten. */
function hop(map, seed, { jump = true, flip = 0 } = {}) {
  const g = new Game({ seed, map, gang: 'balloon' }), log = []; let held = 0;
  while (g.time < 70 && !g.over) {
    const r = g.rider, w = g.world, near = (o, d) => (o.x0 ?? o.x) > r.x && (o.x0 ?? o.x) < r.x + d, h = g.ballons.here;
    if (r.state === 'crash') { g.press(); g.release(); }
    if (r.state === 'ground' && (w.gaps.some(o => near(o, 75)) || w.rocks.some(o => !o.hit && near(o, 110)) || (jump && h?.phase === 'wait' && h.x - r.x < 75 && h.x > r.x))) { g.press(); g.release(); }
    if (flip && h?.phase === 'fly') { if (!held && h.t > 0.05 && h.t < 0.1) { held = 1; g.press(); } else if (held && h.t > 0.05 + flip) { held = 0; g.release(); } } else if (held) { held = 0; g.release(); }
    g.step(DT); calmAhead(g); log.push(...g.drainEvents());
    if (log.some(e => e.type === 'ballonDone' || e.type === 'ballonSlip')) break;
  }
  return { g, log };
}

test('Ballons: auf jeder Map hüpft man über alle fünf und landet heil', () => {
  for (const { id } of MAPS) {
    let done = 0; for (let seed = 1; seed <= 4; seed++) { const { g, log } = hop(id, seed); if (types(log).includes('ballonDone')) { done++; assert.equal(log.filter(e => e.type === 'ballonHop').length, BALLON.count); assert.equal(g.stats.balloons, 1); for (let i = 0; i < 500; i++) { g.step(DT); calmAhead(g); } assert.notEqual(g.overReason, 'gap', id); } }
    assert.ok(done >= 3, `${id}: ${done}`);
  }
});

test('Ballons: Saltos dazwischen zählen, schief angekommen rutscht man ohne Sturz ab', () => {
  const a = hop('berg', 1, { flip: 0.85 }); assert.ok(a.g.stats.flips >= 2, `${a.g.stats.flips}`);
  const b = hop('berg', 1, { flip: 1.1 }); if (types(b.log).includes('ballonSlip')) { assert.equal(b.g.stats.balloons, 0); assert.notEqual(b.g.rider.state, 'crash'); }
  const g = new Game({ seed: 1, gang: 'balloon' }); while (!g.ballons.here && g.time < 60) { const r = g.rider; if (r.state === 'ground' && g.world.gaps.concat(g.world.rocks).some(o => (o.x0 ?? o.x) > r.x && (o.x0 ?? o.x) < r.x + 90)) { g.press(); g.release(); } g.step(DT); calmAhead(g); }
  const h = g.ballons.here; assert.ok(h); Object.assign(g.rider, { state: 'air', x: g.ballons.top(0).x, y: g.ballons.top(0).y }); g.ballons.step(DT); assert.equal(h.phase, 'fly'); g.rider.angle = 2.5; h.t = BALLON.time; g.ballons.step(DT); assert.equal(h.phase, 'gone'); assert.ok(types(g.drainEvents()).includes('ballonSlip'));
});

test('Ballons: wer nicht springt, fährt einfach darunter durch', () => { const { log } = hop('berg', 2, { jump: false }); assert.ok(types(log).includes('ballonAhead')); });

test('Tier-Taxi: Tiere steigen ein und fangen Stürze ab, danach ist es wie immer', () => {
  const g = new Game({ seed: 3 }), log = []; g.rider.mount = 'snowmobile';
  for (let i = 0; i < 120 * 30 && g.taxi.on < 1; i++) { if (g.rider.mount !== 'snowmobile') g.rider.mount = 'snowmobile'; g.step(DT); calmAhead(g); log.push(...g.drainEvents()); }
  assert.ok(types(log).includes('taxiIn')); g.taxi.on = 2; g.rider.invuln = 0;
  g.bail(); assert.equal(g.rider.mount, 'snowmobile'); assert.equal(g.taxi.on, 1); g.bail(); assert.equal(g.taxi.on, 0); assert.equal(g.stats.crashes, 0); g.bail(); assert.equal(g.rider.mount, null);
  g.step(DT); assert.equal(g.taxi.next, null); assert.ok(TAXI.calls <= 3, 'mehr Mitfahrer machen die Läufe zu lang');
});

test('Punkterausch: drei gerade Landungen mit Trick, doppelte Punkte, ein Sturz beendet ihn', () => {
  const g = new Game({ seed: 1 }), land = (flips, off = 0) => { Object.assign(g.rider, { state: 'air', airTime: 0.9, flips, angle: off, vy: 50, vx: 500, invuln: 0 }); g.land(0, false); };
  land(0); assert.equal(g.streak, 0, 'einfache Hüpfer zählen nicht'); land(1); land(1); assert.equal(g.fever, false); land(1, 0.6); assert.equal(g.streak, 0);
  land(1); land(1); land(1); assert.equal(g.fever, true); g.mult = 1; const before = g.trickPoints; g.trick('Test', 100); assert.equal(g.trickPoints - before, 200);
  g.bail(); assert.equal(g.fever, false); assert.equal(g.streak, 0);
  const f = new Game({ seed: 1, free: { time: 120 } }); f.judge(true); assert.equal(f.taxi, null);
});

test('Geheime Figuren: nur durch die Tat auf ihrer Map, nie für Münzen', () => {
  const s = { ...loadSave({ getItem: () => null }), coins: 1e9 }, secret = HEROES.filter(h => h.secret), g = new Game({ seed: 1 });
  assert.equal(new Set(secret.map(h => h.secret.map)).size, secret.length, 'höchstens eine je Map');
  for (const h of secret) {
    assert.equal(buyHero(s, h.id), s); assert.ok(h.secret.stat in g.stats, h.secret.stat); const { map, stat, goal } = h.secret;
    assert.equal(deedDone(s, map, { ...g.stats, [stat]: goal - 1 }), null); assert.equal(deedDone(s, map, { ...g.stats, [stat]: goal }), h); assert.equal(deedDone(s, MAPS.find(m => m.id !== map).id, { ...g.stats, [stat]: goal }), null);
    const won = freeHero(s, h.id); assert.ok(won.heroes.includes(h.id)); assert.equal(deedDone(won, map, { ...g.stats, [stat]: goal }), null);
    assert.ok(loadSave({ getItem: () => JSON.stringify(won) }).heroes.includes(h.id)); assert.ok(unlockAll(s).heroes.includes(h.id));
  }
});
