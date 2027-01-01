import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { Touch } from '../js/input.js';
import { HALF } from '../js/world.js';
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
    t.update(); g.step(DT); log.push({ t: now, z: g.rider.z, steer: g.steer, state: g.rider.state, rot: g.rider.rot, holding: g.holding, up: g.line(g.rider.x).y - g.rider.y, ev: g.drainEvents().map(e => e.type) });
  }
  return { g, t, log, has: n => log.some(l => l.ev.includes(n)), at: s => log[Math.min(log.length - 1, Math.round(s / DT))] };
}
const up = g => { g.rider.state = 'air'; g.rider.vy = -900; g.rider.airTime = 1; g.rider.jumped = true; };

test('Ziehen lenkt, ohne zu springen', () => {
  const r = play([[0.5, 'down', 1, 200, 200], [0.6, 'move', 1, 240, 200], [2, 'up', 1]], 3);
  assert.ok(r.at(0.7).steer > 0.7 && r.at(1).z > 40); assert.ok(!r.has('jump'));
  for (const t of [1.9, 2.9]) assert.ok(Math.abs(r.at(t).z - 120) < 4 && Math.abs(r.at(t).steer) < 0.1, `${t}: ${r.at(t).z}`); // 40 Punkte mal 3
});

test('Der Fahrer landet dort, wo der Finger hinzeigt, ohne darüber hinauszuschießen', () => {
  for (const [dx, speed] of [[30, 300], [30, 1000], [60, 600], [-70, 900]]) {
    const r = play([[0.3, 'down', 1, 300, 200], [0.35, 'move', 1, 300 + dx, 200]], 2.6, g => { const s = g.step; g.step = dt => { g.rider.speed = speed; s.call(g, dt); }; });
    const far = Math.max(...r.log.map(l => l.z * Math.sign(dx))); assert.ok(far < Math.abs(dx) * 3 + 9, `${dx}: ${far}`); assert.ok(Math.abs(r.at(2.5).z - dx * 3) < 4, `${dx}: ${r.at(2.5).z}`);
  }
});

test('Der Finger führt nie in den Tiefschnee, und zurück geht es sofort', () => {
  const r = play([[0.3, 'down', 1, 200, 200], [0.4, 'move', 1, 700, 200], [3, 'move', 1, 690, 200], [3.01, 'move', 1, 680, 200]], 3.6);
  assert.ok(Math.max(...r.log.map(l => l.z)) < HALF); assert.ok(r.at(2.9).z > HALF - 25); assert.ok(r.at(3.08).steer < -0.5 && r.at(3.6).z < r.at(2.9).z - 45, `${r.at(3.6).z}`);
});

test('Hochwischen springt, ohne dass der Finger abgesetzt wird, und er lenkt danach weiter', () => {
  const up = (dy, dx = 0, n = 6) => Array.from({ length: n }, (_, i) => [1 + i / 60, 'move', 1, 240 + dx * (i + 1) / n, 200 - dy * (i + 1) / n]);
  const start = [[0.4, 'down', 1, 200, 200], [0.5, 'move', 1, 240, 200]];
  let r = play([...start, ...up(50), [2.4, 'move', 1, 210, 150]], 3.4);
  assert.equal(r.log.flatMap(l => l.ev).filter(e => e === 'jump').length, 1); assert.ok(Math.abs(r.log.at(-1).z - 30) < 5, `${r.log.at(-1).z}`); assert.ok(!r.has('crash'));
  assert.ok(!play([...start, ...up(30, 70)], 1.6).has('jump'), 'schräg ziehen lenkt nur');
  assert.ok(!play([...start, ...up(60, 0, 60)], 2.4).has('jump'), 'langsam nach oben rutschen springt nicht');
  assert.ok(play([[0.4, 'down', 1, 200, 200], [0.44, 'move', 1, 201, 175], [0.47, 'move', 1, 202, 150], [0.5, 'up', 1]], 0.8).log.flatMap(l => l.ev).filter(e => e === 'jump').length === 1, 'schnell gewischt: genau ein Sprung');
  const h = play([[0.4, 'down', 1, 200, 200], [0.6, 'down', 2, 600, 200], [0.7, 'move', 1, 200, 140]], 1.1); assert.ok(h.g.holding && h.at(1.05).rot > 1, 'ein laufender Flip wird nicht gestört');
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
    assert.ok(!ev.includes('jump') && !ev.includes('crash'), `${before}: ${ev}`); assert.ok(g.target === 180 && g.rider.z > 100 && !g.holding, `${before}: ${g.rider.z}`);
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
  const r = play([[0.5, 'down', 1, 200, 200], [0.6, 'move', 1, 600, 200], ...[1, 2, 3, 4].map(i => [0.9 + i / 60, 'move', 1, 600 - i * 9, 200])], 1.2);
  assert.ok(r.at(0.8).steer === 1 && r.at(1.05).steer < 0, `${r.at(1.05).steer}`);
});

test('Ein lenkender Finger dreht in der Luft keinen Flip, ein neuer Druck schon', () => {
  let r = play([[0.1, 'down', 1, 200, 200], [0.2, 'move', 1, 230, 200]], 1.2, g => { g.rider.speed = 500; });
  const far = r.g; up(far); for (let i = 0; i < 50; i++) { r.t.update(); far.step(DT); }
  assert.ok(Math.abs(far.rider.rot) < 0.3, `${far.rider.rot}`);
  r = play([[0.2, 'down', 1, 200, 200]], 0.7, up); assert.ok(r.at(0.6).rot > 1.5, `${r.at(0.6).rot}`);
});

test('Der zweite Finger springt sofort, ohne das Lenken zu unterbrechen, und Halten dreht', () => {
  const r = play([[0.3, 'down', 1, 200, 200], [0.4, 'move', 1, 260, 200], [0.8, 'down', 2, 700, 200]], 1.3);
  assert.equal(r.at(0.82).state, 'air'); assert.ok(r.at(1.2).z > r.at(0.8).z + 20); assert.ok(r.at(1.2).rot > 0.8, `${r.at(1.2).rot}`);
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

/** Im Glider, der sonst nichts trifft. */
const aboard = g => { const r = g.rider; r.state = 'air'; r.mount = 'glider'; r.fly = 7; r.y -= 150; r.vx = 800; r.speed = 800; r.jumped = true; };

test('Glider: Ein Finger steigt und lenkt zugleich, Loslassen sinkt', () => {
  const r = play([[0.5, 'down', 1, 300, 200], [0.9, 'move', 1, 330, 200], [2.2, 'up', 1]], 4, aboard), alt = s => r.log[Math.round(s / DT)].up;
  assert.ok(alt(2.1) > alt(0.45) + 60, `steigt: ${alt(0.45)} ${alt(2.1)}`); assert.ok(Math.abs(r.at(2.1).z - 90) < 25, `lenkt: ${r.at(2.1).z}`);
  assert.ok(alt(3.9) < alt(2.1) - 100, `sinkt: ${alt(3.9)}`); assert.ok(!r.has('jump') && !r.has('crash')); assert.equal(r.g.rider.mount, 'glider');
});

test('Glider: Der Finger, der schon lenkt, trägt beim Einsteigen gleich hinauf; ein zweiter stört nicht', () => {
  const r = play([[0.2, 'down', 1, 300, 200], [0.25, 'move', 1, 320, 200], [1, 'rein'], [1.8, 'down', 2, 600, 200], [2, 'up', 2, 9999]], 3, g => { Touch.prototype.rein = () => aboard(g); });
  assert.ok(r.at(1.1).holding && r.at(2.9).holding, 'steigt, solange noch ein Finger liegt'); assert.ok(Math.abs(r.at(2.9).z - 60) < 20, `${r.at(2.9).z}`);
});

test('Glider: Am Ende lenkt der liegende Finger weiter, ohne dass sich der Fahrer überschlägt oder gleich wieder springt', () => {
  const r = play([[0.5, 'down', 1, 300, 200], [0.7, 'move', 1, 330, 200]], 11, aboard); assert.equal(r.g.rider.mount, null);
  assert.ok(r.has('gliderEnd') && !r.has('crash') && !r.has('jump')); assert.ok(Math.max(...r.log.map(l => l.rot)) < 1); assert.ok(r.t.steer && !r.g.holding); assert.equal(r.g.rider.state, 'ground');
});
