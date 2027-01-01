import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { World, HALF } from '../js/world.js';
import { Course } from '../js/course.js';
import { slopeWorld } from './slope.js';

const DT = 1 / 120, LIMIT = 340; // wie in slope.js
const make = (extra, opts) => { const g = new Game({ seed: 1, world: slopeWorld(extra), ...opts }); g.avalanche.x = -1000; return g; };
const run = (g, s, until) => { const ev = []; for (let i = 0; i < s / DT; i++) { g.step(DT); ev.push(...g.drainEvents()); if (until?.(g)) break; } return ev; };
const has = (ev, type) => ev.some(e => e.type === type);

test('Lenken fährt zur Seite, Loslassen stellt das Board wieder gerade', () => {
  const g = make(); run(g, 1);
  g.steer = 1; run(g, 0.6);
  assert.ok(g.rider.z > 90, `${g.rider.z}`); assert.ok(g.rider.head > 0.6);
  g.steer = 0; run(g, 0.7); const z = g.rider.z; run(g, 0.5);
  assert.ok(Math.abs(g.rider.head) < 0.03); assert.ok(Math.abs(g.rider.z - z) < 8);
  g.steer = -1; run(g, 0.5); assert.ok(g.rider.z < z - 60, 'nach links');
});

test('Das Board spricht sofort an: nach einer Zehntelsekunde ist der Schwung eingeleitet', () => {
  const g = make(); run(g, 2); g.steer = 1; run(g, 0.1);
  assert.ok(g.rider.head > 0.3, `${g.rider.head}`);
});

test('Geradeaus ist am schnellsten, Schwünge kosten etwas, aber nicht zu viel', () => {
  const a = make(), b = make(); run(a, 8);
  for (let i = 0; i < 8 / DT; i++) { b.steer = Math.sin(i * DT * 3) > 0 ? 0.8 : -0.8; b.step(DT); }
  assert.ok(b.rider.x < a.rider.x * 0.95 && b.rider.x > a.rider.x * 0.65, `${b.rider.x} gegen ${a.rider.x}`);
});

test('Tiefschnee am Rand bremst, und weiter als bis zum Rand geht es nicht', () => {
  const w = () => ({ groundAt: (x, z = 0) => x * 0.32 - Math.max(0, Math.abs(z) - HALF) * 0.3 }), a = make(w()), b = make(w());
  run(a, 5); b.steer = 1; run(b, 2.5); b.steer = 0.15; run(b, 2.5);
  assert.ok(b.rider.z > HALF && b.rider.z <= LIMIT, `${b.rider.z}`);
  assert.ok(b.rider.speed < a.rider.speed * 0.8, `${b.rider.speed} gegen ${a.rider.speed}`);
  assert.equal(b.rider.state, 'ground');
});

test('Ein kurzer Ausflug in den Tiefschnee kostet, aber nicht den halben Vorsprung', () => {
  const w = () => ({ groundAt: (x, z = 0) => x * 0.32 - Math.max(0, Math.abs(z) - HALF) * 0.3 }), a = make(w()), b = make(w());
  run(a, 7); run(b, 3); b.rider.z = HALF - 20; b.steer = 0.7; run(b, 0.6); b.steer = -0.7; run(b, 0.6); b.steer = 0; run(b, 2.8);
  const lost = a.rider.x - b.rider.x; assert.ok(b.rider.z < HALF && lost > 80 && lost < 640, `${lost}`);
});

test('Kurven der Piste fährt man von selbst mit, ohne nach außen zu rutschen', () => {
  const a = make({}, { course: new Course(3) }); run(a, 8); assert.ok(a.rider.x > 3000 && Math.abs(a.rider.z) < 1, `${a.rider.z}`);
});

test('Auch im Sprung geht es zur Stelle unter dem Finger, und dort hält der Fahrer an', () => {
  const g = make(); run(g, 2); g.press(); g.release(); g.drag(60); run(g, 0.7); assert.ok(g.rider.z > 40, `${g.rider.z}`); run(g, 1.5); assert.ok(Math.abs(g.rider.z - 60) < 5, `${g.rider.z}`);
});

test('Nach dem Loslassen geht es nur noch ein Stück zur Seite', () => {
  const g = make(); run(g, 1); g.drag(240); run(g, 0.2); const z = g.rider.z; g.settle(); run(g, 2); assert.ok(g.rider.z > z + 60 && g.rider.z < z + 120, `${g.rider.z - z}`);
});

test('Im Flug bleibt der seitliche Schwung, Lenken wirkt nur sanft', () => {
  const g = make(); run(g, 2); g.steer = 1; run(g, 0.4); g.steer = 0; g.press(); g.release();
  const z = g.rider.z; run(g, 0.5); assert.ok(g.rider.z > z + 40);
  const h = make(); run(h, 2); h.press(); h.release(); h.steer = 1; run(h, 0.4);
  assert.ok(h.rider.z > 5 && h.rider.z < 70, `${h.rider.z}`);
});

test('Nach der Landung fährt man in Flugrichtung weiter', () => {
  const g = make(); run(g, 2); g.steer = 1; run(g, 0.25); g.steer = 0; g.press(); g.release();
  run(g, 2, x => x.rider.state === 'ground');
  assert.ok(g.rider.head > 0.2);
});

test('Felsen trifft nur, wer in ihrer Spur fährt', () => {
  const rock = z => ({ rocks: [{ x: 900, y: 288, z, size: 1, hit: false }] });
  assert.ok(has(run(make(rock(0)), 4), 'crash'));
  assert.ok(has(run(make(rock(25)), 4), 'crash'));
  assert.ok(!has(run(make(rock(60)), 4), 'crash'));
});

test('Münzen sammelt nur, wer hinfährt', () => {
  const coins = z => ({ coins: [600, 650, 700].map(x => ({ x, y: x * 0.32 - 26, z, taken: false })) });
  let g = make(coins(0)); run(g, 3); assert.equal(g.stats.coins, 3);
  g = make(coins(90)); run(g, 3); assert.equal(g.stats.coins, 0);
});

test('Auf die Schiene kommt, wer knapp daneben landet; sie zieht in die Mitte', () => {
  const y = x => x * 0.32 - 50, rail = z => ({ rails: [{ x0: 900, y0: y(900), x1: 1500, y1: y(1500), z }] });
  let g = make(rail(30)); run(g, 5, x => x.rider.x > 780); g.press(); g.release(); run(g, 2, x => x.rider.state === 'grind');
  assert.equal(g.rider.state, 'grind'); run(g, 0.4); assert.ok(Math.abs(g.rider.z - 30) < 3);
  g = make(rail(110)); run(g, 5, x => x.rider.x > 780); g.press(); g.release(); run(g, 2, x => x.rider.x > 1500);
  assert.notEqual(g.rider.state, 'grind'); assert.equal(g.stats.grind, 0);
});

test('Von der Schiene springt man mit Lenken zur Seite ab', () => {
  const y = x => x * 0.32 - 50, g = make({ rails: [{ x0: 900, y0: y(900), x1: 2500, y1: y(2500), z: 0 }] });
  run(g, 5, x => x.rider.x > 780); g.press(); g.release(); run(g, 2, x => x.rider.state === 'grind');
  g.steer = 1; run(g, 0.2); g.press(); g.release(); run(g, 1);
  assert.ok(g.rider.z > 60 && g.rider.state === 'ground', `${g.rider.z} ${g.rider.state}`);
});

/** Echte Strecke, Fahrer kurz vor der ersten Rampe. */
function atRamp(seed, off) {
  const g = new Game({ seed }); g.world.ensure(9000);
  const r = g.world.ramps[0]; g.world.rocks = []; g.world.rails = [];
  Object.assign(g.rider, { x: r.x0 - 120, z: r.z + off, speed: 480 }); g.rider.y = g.world.groundAt(g.rider.x, g.rider.z);
  g.avalanche.x = g.rider.x - 900; return { g, r };
}

test('Über die Rampe fliegt man, daneben vorbei bleibt man am Boden', () => {
  for (const seed of [1, 2, 3, 4]) {
    let { g, r } = atRamp(seed, 0); run(g, 3, x => x.rider.x > r.x1 + 60);
    assert.equal(g.rider.state, 'air', `Seed ${seed}`);
    let air = 0; run(g, 3, x => { if (x.rider.state === 'air') air += DT; return x.rider.state !== 'air'; });
    assert.ok(air > 0.55 && air < 1.8, `Seed ${seed}: ${air}`); assert.equal(g.stats.crashes, 0);
    ({ g, r } = atRamp(seed, 0)); g.rider.z = r.z > 0 ? r.z - r.w - 60 : r.z + r.w + 60; g.rider.y = g.world.groundAt(g.rider.x, g.rider.z);
    run(g, 3, x => x.rider.x > r.x1 + 60); assert.equal(g.rider.state, 'ground', `Seed ${seed}`);
  }
});

test('Die hohe Seite einer Rampe ist eine Wand, kein Aufzug', () => {
  const { g, r } = atRamp(1, 0), side = r.z > 0 ? -1 : 1;
  Object.assign(g.rider, { x: r.x1 - 60, z: r.z + side * (r.w + 45) }); g.rider.y = g.world.groundAt(g.rider.x, g.rider.z);
  let up = 0, last = g.rider.y; g.steer = -side;
  run(g, 0.3, x => { up = Math.max(up, last - x.rider.y); last = x.rider.y; return x.rider.x > r.x1; });
  assert.ok(up < 6, `Sprung nach oben: ${up}`);
});

test('Der Rand hält auch Fliegende auf', () => {
  const g = make(); run(g, 1); g.rider.state = 'air'; g.rider.vy = -900; g.rider.vz = 700; g.steer = 1; run(g, 1);
  assert.ok(g.rider.z <= LIMIT);
});

test('Lange Läufe mit wildem Lenken bleiben frei von NaN und auf der Piste', () => {
  for (let seed = 1; seed < 9; seed++) {
    const g = new Game({ seed, world: new World(seed, { mounts: true }), power: 'mond' });
    for (let i = 0; i < 60 / DT && !g.over; i++) { g.steer = Math.sin(i * 0.013 * seed); if (i % 90 === 0) g.press(); if (i % 90 === 40) g.release(); g.usePower(); g.step(DT); }
    for (const v of [g.rider.x, g.rider.y, g.rider.z, g.rider.vz, g.rider.head, g.score]) assert.ok(Number.isFinite(v));
    assert.ok(Math.abs(g.rider.z) <= 480 || g.overReason === 'edge', `Seed ${seed}: ${g.rider.z}`);
  }
});
