import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { Touch } from '../js/input.js';
import { slopeWorld } from './slope.js';

const DT = 1 / 120;
/** Spiel mit Fingern: at(Sekunde) führt Berührungen aus. */
function play(acts, seconds, prep) {
  const g = new Game({ seed: 1, world: slopeWorld() }); g.avalanche.x = -1000;
  const t = new Touch(() => g), log = []; prep?.(g);
  acts = [...acts];
  for (let i = 0; i < seconds / DT; i++) {
    const now = i * DT;
    while (acts.length && acts[0][0] <= now) { const [, f, ...a] = acts.shift(); t[f](...a, now * 1000); }
    t.update(); g.step(DT); log.push({ t: now, z: g.rider.z, steer: g.steer, state: g.rider.state, rot: g.rider.rot, ev: g.drainEvents().map(e => e.type) });
  }
  return { g, t, log, has: n => log.some(l => l.ev.includes(n)), at: s => log[Math.min(log.length - 1, Math.round(s / DT))] };
}
const up = g => { g.rider.state = 'air'; g.rider.vy = -900; g.rider.airTime = 1; g.rider.jumped = true; };

test('Ziehen lenkt, ohne zu springen', () => {
  const r = play([[0.5, 'down', 1, 200, 200], [0.6, 'move', 1, 260, 200], [1.4, 'up', 1]], 1.6);
  assert.ok(r.at(1.3).z > 60 && r.at(1.3).steer > 0.7); assert.ok(!r.has('jump')); assert.equal(r.at(1.5).steer, 0);
});

test('Kurzes Tippen springt, auch mit leichtem Wackeln', () => {
  assert.ok(play([[0.5, 'down', 1, 200, 200], [0.55, 'move', 1, 206, 203], [0.6, 'up', 1]], 0.8).has('jump'));
  assert.ok(!play([[0.5, 'down', 1, 200, 200], [1.2, 'up', 1]], 1.5).has('jump'), 'langes Liegenlassen springt nicht');
  assert.ok(!play([[0.5, 'down', 1, 200, 200], [0.55, 'move', 1, 240, 200], [0.6, 'up', 1]], 0.8).has('jump'), 'Wischen springt nicht');
});

test('Auch wenn das Gerät ruckelt, zählt ein kurzer Tipp; ein abgebrochener nicht', () => {
  const g = new Game({ seed: 1, world: slopeWorld() }), t = new Touch(() => g); g.step(DT);
  t.down(1, 200, 200, 0); for (let i = 0; i < 12; i++) { t.update(); g.step(DT); } t.up(1, 320); assert.equal(g.rider.state, 'air');
  const h = new Game({ seed: 1, world: slopeWorld() }), u = new Touch(() => h); h.step(DT);
  u.down(1, 200, 200, 0); u.update(); h.step(DT); u.up(1, Infinity); assert.equal(h.rider.state, 'ground');
});

test('Knapp über dem Schnee zählt Tippen als Sprung, hoch in der Luft nicht', () => {
  const g = new Game({ seed: 1, world: slopeWorld() }); g.avalanche.x = -1000; for (let i = 0; i < 120; i++) g.step(DT);
  const hop = up => { Object.assign(g.rider, { state: 'air', jumped: false, airTime: 0.3, vy: 150, y: g.world.groundAt(g.rider.x) - up }); g.drainEvents(); g.press(); g.release(); return g.drainEvents().some(e => e.type === 'jump'); };
  assert.ok(hop(12)); assert.ok(!hop(90));
});

test('Ein Tipp, der in der Luft beginnt und gleich nach der Landung endet, springt', () => {
  const g = new Game({ seed: 1, world: slopeWorld() }), t = new Touch(() => g); g.avalanche.x = -1000; for (let i = 0; i < 120; i++) g.step(DT);
  Object.assign(g.rider, { state: 'air', jumped: true, airTime: 0.5, vy: 300, y: g.world.groundAt(g.rider.x) - 40 });
  t.down(1, 300, 200, 0); let n = 0; while (g.rider.state === 'air' && n++ < 60) { t.update(); g.step(DT); } t.update();
  assert.equal(g.rider.state, 'ground'); g.drainEvents(); t.up(1, 160); assert.ok(g.drainEvents().some(e => e.type === 'jump'));
});

test('Daumen in der Luft neu aufsetzen und ziehen lenkt: kein Sprung, kein Flip, kein Sturz', () => {
  for (const before of [4, 10, 16, 24, 36, 60]) { // Rechenschritte vor der Landung
    const g = new Game({ seed: 1, world: slopeWorld() }), t = new Touch(() => g); g.avalanche.x = -1000; for (let i = 0; i < 120; i++) g.step(DT);
    Object.assign(g.rider, { state: 'air', jumped: true, airTime: 0.5, vy: 300 }); g.rider.y = g.world.groundAt(g.rider.x) - (300 - g.rider.vx * 0.32 + 5.4 * before) * before / 120; g.drainEvents();
    t.down(1, 300, 200, 0); const ev = [];
    for (let i = 1; i < 110; i++) { if (i <= 12) t.move(1, 300 + i * 5, 200); t.update(); g.step(DT); ev.push(...g.drainEvents().map(e => e.type)); }
    assert.ok(!ev.includes('jump') && !ev.includes('crash'), `${before}: ${ev}`); assert.ok(g.steer > 0.8 && !g.holding, `${before}: ${g.steer}`);
  }
});

test('Ein Daumen, der beim Flip etwas verrutscht, bricht ihn nicht ab', () => {
  const r = play([[0.05, 'down', 1, 300, 200], [0.5, 'move', 1, 318, 204]], 0.8, up);
  assert.ok(r.g.holding && r.at(0.75).rot > 3, `${r.at(0.75).rot}`);
});

test('Wer rechtzeitig vor dem Abgrund drückt, springt auch, wenn der Tipp erst dahinter endet', () => {
  for (const hold of [6, 12, 18, 24]) for (const before of [10, 30, 60]) {
    const g = new Game({ seed: 1, world: slopeWorld({ gaps: [{ x0: 900, y0: 288, x1: 1150, y1: 368, counted: false }] }) }), t = new Touch(() => g); g.avalanche.x = -1000; g.rider.speed = 600;
    while (g.rider.x < 900 - before) { g.rider.speed = 600; g.step(DT); }
    t.down(1, 300, 200, 0); for (let i = 0; i < hold; i++) { t.update(); g.step(DT); } t.up(1, hold * 1000 / 120);
    assert.ok(g.rider.jumped, `${hold} Schritte gehalten, ${before} davor`);
  }
});

test('Richtungswechsel wirkt sofort, auch nach weitem Ziehen', () => {
  const r = play([[0.5, 'down', 1, 200, 200], [0.6, 'move', 1, 600, 200], [0.9, 'move', 1, 520, 200]], 1.2);
  assert.ok(r.at(0.8).steer === 1 && r.at(1).steer < 0, `${r.at(1).steer}`);
});

test('Ein lenkender Finger dreht in der Luft keinen Flip, ein neuer Druck schon', () => {
  let r = play([[0.1, 'down', 1, 200, 200], [0.2, 'move', 1, 230, 200]], 1.2, g => { g.rider.speed = 500; });
  const far = r.g; up(far); for (let i = 0; i < 50; i++) { r.t.update(); far.step(DT); }
  assert.ok(Math.abs(far.rider.rot) < 0.3, `${far.rider.rot}`);
  r = play([[0.2, 'down', 1, 200, 200]], 0.7, up); assert.ok(r.at(0.6).rot > 1.5, `${r.at(0.6).rot}`);
});

test('Der zweite Finger springt sofort, ohne das Lenken zu unterbrechen, und Halten dreht', () => {
  const r = play([[0.3, 'down', 1, 200, 200], [0.4, 'move', 1, 260, 200], [0.8, 'down', 2, 700, 200]], 1.3);
  assert.equal(r.at(0.82).state, 'air'); assert.ok(r.at(1.2).steer > 0.7); assert.ok(r.at(1.2).rot > 0.8, `${r.at(1.2).rot}`);
});

test('Wer beim Landen den Finger liegen lässt, lenkt damit weiter, statt zu springen', () => {
  const r = play([[0.05, 'down', 1, 300, 200], [0.5, 'move', 1, 320, 200], [3.2, 'move', 1, 380, 200]], 3.6, g => { up(g); g.rider.invuln = 9; });
  assert.equal(r.at(3.1).state, 'ground'); assert.equal(r.g.holding, false);
  assert.ok(Math.abs(r.at(3.1).steer) < 0.05 && r.at(3.5).steer > 0.7, `${r.at(3.1).steer} ${r.at(3.5).steer}`);
});

test('Nach reset hängt kein Finger mehr', () => {
  const r = play([[0.3, 'down', 1, 200, 200], [0.4, 'move', 1, 280, 200], [0.5, 'down', 2, 700, 200]], 0.6);
  r.t.reset(); assert.equal(r.g.steer, 0); assert.equal(r.g.holding, false);
  r.t.up(1, 900); r.t.move(2, 10, 10, 900); assert.equal(r.g.steer, 0);
});
