import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, UNITS_PER_M } from '../js/game.js';
import { Course } from '../js/course.js';
import { World, BAR } from '../js/world.js';
import { botControl, runBot } from './bot.js';
import { runHuman } from './mensch.js';
import { slopeWorld } from './slope.js';

const DT = 1 / 120;

const make = (extra, opts) => { const g = new Game({ seed: 1, world: slopeWorld(extra), ...opts }); g.avalanche.x = -1000; return g; };
const run = (g, s, until) => { const ev = []; for (let i = 0; i < s / DT; i++) { g.step(DT); ev.push(...g.drainEvents()); if (until?.(g)) break; } return ev; };
const has = (ev, type) => ev.some(e => e.type === type);
/** Setzt den Fahrer hoch in die Luft. */
const launch = (g, vy = -900) => { g.rider.state = 'air'; g.rider.vy = vy; g.rider.rot = 0; g.rider.airTime = 1; };

test('Der Fahrer beschleunigt am Hang auf ein stabiles Tempo', () => {
  const g = make(); run(g, 6);
  assert.equal(g.rider.state, 'ground');
  assert.ok(g.rider.speed > 420 && g.rider.speed < 620, `${g.rider.speed}`);
});

test('Tippen springt, ohne Halten bleibt der Fahrer aufrecht und landet sauber', () => {
  const g = make(); run(g, 1);
  g.press(); g.release();
  assert.equal(g.rider.state, 'air');
  const ev = run(g, 2);
  assert.ok(has(ev, 'land'));
  assert.ok(!has(ev, 'crash'));
  assert.equal(g.stats.flips, 0);
});

test('Halten in der Luft dreht rückwärts', () => {
  const g = make(); run(g, 1); launch(g);
  const a = g.rider.angle;
  g.press(); run(g, 0.4);
  assert.ok(g.rider.angle < a - 1);
});

test('Ein voller Backflip zählt und gibt Punkte, Tempo und Multiplikator', () => {
  const g = make(); run(g, 3); launch(g);
  const before = g.trickPoints;
  g.press();
  run(g, 3, x => x.rider.rot > Math.PI * 2 - 0.6);
  g.release();
  const ev = run(g, 3, x => x.rider.state === 'ground');
  assert.ok(!has(ev, 'crash'));
  assert.equal(g.stats.flips, 1);
  assert.equal(g.mult, 2);
  assert.ok(g.trickPoints >= before + 200);
  const v = g.rider.speed; run(g, 0.6);
  assert.ok(g.rider.speed > Math.min(v, 560));
  assert.ok(g.boost > 0);
});

test('Schiefe Landung führt zum Sturz und setzt den Multiplikator zurück', () => {
  const g = make(); run(g, 2); g.mult = 5; g.comboTime = 3; launch(g);
  g.press();
  const ev = run(g, 4, x => x.rider.rot > Math.PI);
  g.rider.y = g.world.groundAt(g.rider.x) - 1; g.rider.vy = 300;
  ev.push(...run(g, 0.1));
  assert.ok(has(ev, 'crash'));
  assert.equal(g.rider.state, 'crash');
  assert.equal(g.mult, 1);
  run(g, 2);
  assert.equal(g.rider.state, 'ground');
});

test('Tippen verkürzt das Liegenbleiben nach einem Sturz', () => {
  const time = taps => {
    const g = make({ rocks: [{ x: 600, y: 192, size: 1, hit: false, z: 0 }] });
    run(g, 5, x => x.rider.state === 'crash');
    let t = 0;
    while (g.rider.state === 'crash') { if (taps && Math.round(t / DT) % 20 === 0) { g.press(); g.release(); } g.step(DT); t += DT; }
    return t;
  };
  assert.ok(time(true) < time(false) * 0.7);
});

test('Ein Reittier fängt einen Sturz ab', () => {
  const g = make(); run(g, 2); g.rider.mount = 'yeti'; launch(g);
  g.rider.angle = Math.PI; g.rider.y = g.world.groundAt(g.rider.x) - 1; g.rider.vy = 300;
  const ev = run(g, 0.1);
  assert.ok(has(ev, 'dismount'));
  assert.ok(!has(ev, 'crash'));
  assert.equal(g.rider.mount, null);
  run(g, 2);
  assert.equal(g.rider.state, 'ground');
  assert.equal(g.stats.crashes, 0);
});

test('Nach dem abgefangenen Sturz dreht ein noch liegender Finger nicht weiter, sonst folgt gleich der nächste', () => {
  for (const kind of ['duck', 'yeti', 'snowmobile']) {
    const g = make(); run(g, 2); g.rider.mount = kind; launch(g); g.press();
    run(g, 0.2); g.rider.angle = Math.PI; g.rider.y = g.world.groundAt(g.rider.x) - 1; g.rider.vy = 300;
    const ev = run(g, 3);
    assert.ok(has(ev, 'dismount') && !has(ev, 'crash'), kind); assert.equal(g.stats.flips, 0, kind);
  }
});

test('Wirft ein Sturz vom Reittier in einen Abgrund, geht es dahinter weiter', () => {
  const g = make(); run(g, 2); const x = g.rider.x;
  g.world.gaps = [{ x0: x + 150, x1: x + 700, y0: (x + 150) * 0.32, y1: (x + 700) * 0.32, counted: false }];
  g.rider.mount = 'yeti'; launch(g); g.rider.angle = Math.PI; g.rider.y = g.world.groundAt(x) - 1; g.rider.vy = 300;
  const ev = run(g, 5);
  assert.ok(has(ev, 'dismount') && !g.over, String(g.over)); assert.ok(g.rider.x > x + 700);
});

test('Felsen: Sturz ohne Reittier, Zertrümmern mit Reittier, Überspringen geht', () => {
  const rock = () => ({ rocks: [{ x: 900, y: 288, size: 1, hit: false, z: 0 }] });
  let g = make(rock()); assert.ok(has(run(g, 4), 'crash'));
  g = make(rock()); g.rider.mount = 'snowmobile';
  let ev = run(g, 4);
  assert.ok(has(ev, 'smash') && !has(ev, 'crash'));
  assert.equal(g.rider.mount, 'snowmobile');
  g = make(rock()); ev = run(g, 4, x => x.rider.x > 760); g.press(); g.release(); ev = run(g, 3);
  assert.ok(!has(ev, 'crash'));
});

test('Aufspringen auf ein Reittier', () => {
  const g = make({ mounts: [{ x: 700, y: 224, kind: 'yeti', taken: false, z: 0 }] });
  assert.ok(has(run(g, 4), 'mount'));
  assert.equal(g.rider.mount, 'yeti');
  assert.equal(g.stats.mounts, 1);
});

test('Auf der Schiene grinden und am Ende weiterfahren', () => {
  const y = x => x * 0.32 - 50;
  const g = make({ rails: [{ x0: 900, y0: y(900), x1: 1500, y1: y(1500), z: 0 }] });
  run(g, 5, x => x.rider.x > 780); g.press(); g.release();
  let ev = run(g, 2, x => x.rider.state === 'grind');
  assert.equal(g.rider.state, 'grind');
  ev = run(g, 3);
  assert.ok(ev.some(e => e.type === 'trick' && e.name === 'Grind'));
  assert.ok(g.stats.grind > 8);
  assert.equal(g.rider.state, 'ground');
});

test('Wer in den Abgrund fällt, verliert; mit Reittier wird man gerettet', () => {
  const gaps = () => ({ gaps: [{ x0: 900, y0: 288, x1: 1500, y1: 480, counted: false, z: 0 }] });
  let g = make(gaps()); run(g, 6);
  assert.equal(g.over, true); assert.equal(g.overReason, 'gap');
  g = make(gaps()); g.rider.mount = 'yeti'; run(g, 6);
  assert.equal(g.over, false); assert.equal(g.rider.mount, null);
  assert.ok(g.rider.x > 1500);
});

test('Münzen werden eingesammelt', () => {
  const g = make({ coins: [600, 650, 700].map(x => ({ x, y: x * 0.32 - 26, taken: false, z: 0 })) });
  run(g, 3);
  assert.equal(g.stats.coins, 3);
});

test('Die Lawine holt einen untätigen Fahrer ein', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const g = new Game({ seed });
    for (let i = 0; i < 420 * 120 && !g.over; i++) g.step(DT); // Stürze verzeiht sie, deshalb dauert es
    assert.equal(g.over, true, `Seed ${seed}`);
  }
});

test('Am Anfang lässt die Lawine Zeit, mit der Strecke wird sie schneller', () => {
  const g = make(); run(g, 10); assert.ok(g.rider.x - g.avalanche.x > 1200, `${g.rider.x - g.avalanche.x}`);
  const speed = m => { const h = make(); h.time = 60; h.stats.distance = m; return h.rolling; };
  assert.ok(speed(0) < 520 && speed(1000) < 620, `${speed(1000)}`); assert.ok(speed(2000) > speed(1000) + 50 && speed(12000) > 880, `${speed(12000)}`);
});

test('Nach einem Sturz lässt sich die Lawine Zeit, dicht hinter dem Fahrer auch etwas', () => {
  const g = make(); run(g, 5); g.time = 60; g.stats.distance = 2000; g.avalanche.x = g.rider.x - 700; run(g, 0.1); const v = g.avalanche.speed;
  g.bail(); run(g, 0.1); assert.ok(g.avalanche.speed < v * 0.5); run(g, 1); assert.ok(g.avalanche.speed < v * 0.5); run(g, 2); assert.ok(g.avalanche.speed > v * 0.95);
  g.avalanche.x = g.rider.x - 200; run(g, 0.05); assert.ok(g.avalanche.speed < v * 0.9 && g.avalanche.speed > v * 0.8);
});

test('Auch wer spät reagiert und ungenau lenkt, kommt weit; irgendwann ist trotzdem Schluss', () => {
  const ride = o => { const t = []; for (let seed = 1; seed <= 11; seed++) { const g = new Game({ seed, course: new Course(seed) }); runHuman(g, 400, { seed, ...o }); t.push(g.time); } return t.sort((a, b) => a - b); };
  const slow = ride({ delay: 0.6, aimError: 50, slip: 0.35 }), good = ride({ delay: 0.25 });
  assert.ok(slow[1] > 70 && slow[5] > 100, `${slow.map(Math.round)}`); assert.ok(good[5] > slow[5] * 0.95 && good[9] < 400, `${good.map(Math.round)}`);
});

test('Nach dem Ende ändert sich das Ergebnis nicht mehr', () => {
  const g = make(); run(g, 1); g.avalanche.x = g.rider.x; run(g, 0.1);
  assert.equal(g.overReason, 'avalanche');
  const s = g.score; g.press(); run(g, 2);
  assert.equal(g.score, s);
});

test('Die Strecke ist fair: ein einfacher Bot kommt im Median über 600 m weit', () => {
  const d = [];
  for (let seed = 1; seed <= 20; seed++) d.push(runBot(new Game({ seed }), 240).rider.x / UNITS_PER_M);
  d.sort((a, b) => a - b);
  assert.ok(d[10] > 600, `Median ${d[10].toFixed(0)} m, alle: ${d.map(Math.round)}`);
});

test('Lange Läufe bleiben frei von NaN', () => {
  for (let seed = 30; seed < 40; seed++) {
    const g = runBot(new Game({ seed }), 120);
    for (const v of [g.rider.x, g.rider.y, g.rider.speed, g.score, g.avalanche.x]) assert.ok(Number.isFinite(v));
  }
});

test('Kurzes Tippen kurz vor der Landung löst den nächsten Sprung aus', () => {
  const g = make(); run(g, 1); launch(g, 0);
  g.rider.y = g.world.groundAt(g.rider.x) - 12; g.rider.vy = 450; g.rider.jumped = true;
  g.press(); run(g, 0.02); g.release();
  assert.ok(has(run(g, 0.15), 'jump'));
  assert.equal(g.holding, false);
});

test('Die Rettung aus dem Abgrund zählt nicht als Überquerung', () => {
  const g = make({ gaps: [{ x0: 900, y0: 288, x1: 1500, y1: 480, counted: false, z: 0 }] });
  g.rider.mount = 'yeti';
  const ev = run(g, 6);
  assert.ok(has(ev, 'dismount') && !has(ev, 'gap'));
  assert.equal(g.stats.gaps, 0);
});

test('Grind-Meter zählen auch, wenn der Lauf auf der Schiene endet', () => {
  const y = x => x * 0.32 - 50, g = make({ rails: [{ x0: 900, y0: y(900), x1: 3000, y1: y(3000), z: 0 }] });
  run(g, 5, x => x.rider.x > 780); g.press(); g.release();
  run(g, 3, x => x.rider.state === 'grind' && x.rider.x > 1600);
  g.avalanche.x = g.rider.x; run(g, 0.1);
  assert.equal(g.over, true);
  assert.ok(g.stats.grind > 15, `${g.stats.grind}`);
});

test('Das Rutschen nach einem Sturz zählt nicht als sturzfreie Strecke', () => {
  const g = make({ rocks: [{ x: 900, y: 288, size: 1, hit: false, z: 0 }] });
  run(g, 5, x => x.rider.state === 'crash');
  const clean = g.stats.cleanRun; run(g, 1);
  assert.equal(g.stats.cleanRun, clean);
});

test('Durchgehaltener Finger vom Boden löst an einer Kante keinen Flip aus', () => {
  const g = make({ rocks: [{ x: 600, y: 192, size: 1, hit: false, z: 0 }] });
  run(g, 5, x => x.rider.state === 'crash');
  g.press(); run(g, 3, x => x.rider.state === 'ground');
  launch(g); run(g, 0.4);
  assert.ok(g.rider.rot < 0.5, `${g.rider.rot}`);
  g.release(); g.press(); run(g, 0.3);
  assert.ok(g.rider.rot > 1, 'neuer Druck in der Luft dreht');
});

const herd = (x = 700) => ({ x, y: x * 0.32, kind: 'duck', taken: false, z: 0 });

test('Auf eine Ente aufspringen macht schneller und zählt getrennt von Yeti und Schneemobil', () => {
  const g = make({ mounts: [herd()] }), plain = make();
  const ev = run(g, 4); run(plain, 4);
  assert.ok(ev.some(e => e.type === 'mount' && e.kind === 'duck'));
  assert.equal(g.rider.mount, 'duck');
  assert.equal(g.stats.ducks, 1);
  assert.equal(g.stats.mounts, 0);
  assert.ok(g.rider.x > plain.rider.x + 50);
});

test('Eine Ente zertrümmert keine Felsen, fängt den Sturz aber einmal ab', () => {
  const g = make({ rocks: [{ x: 900, y: 288, size: 1, hit: false, z: 0 }] });
  g.rider.mount = 'duck';
  const ev = run(g, 5);
  assert.ok(has(ev, 'dismount') && has(ev, 'hit') && !has(ev, 'smash') && !has(ev, 'crash'));
  assert.equal(g.rider.mount, null);
  assert.equal(g.stats.smashed, 0);
});

test('Wer schon reitet, bekommt Enten als Gefolge; ein großes Reittier löst sie ab', () => {
  let g = make({ mounts: [herd()] }); g.rider.mount = 'yeti'; const ev = run(g, 4);
  assert.equal(g.rider.mount, 'yeti');
  assert.equal(g.stats.ducks, 1);
  assert.ok(g.rider.herd && has(ev, 'herd') && !has(ev, 'mount'));
  const alone = make(); alone.rider.mount = 'yeti'; run(alone, 4);
  assert.equal(g.rider.x, alone.rider.x, 'Gefolge macht nicht schneller');
  g = make({ mounts: [herd()], rocks: [{ x: 1000, y: 320, size: 1, hit: false, z: 0 }] }); run(g, 5);
  assert.ok(g.stats.ducks === 1 && !g.rider.herd, 'nach dem Sturz ist das Gefolge weg');
  g = make({ mounts: [{ ...herd(), kind: 'snowmobile' }] }); g.rider.mount = 'duck'; run(g, 4);
  assert.equal(g.rider.mount, 'snowmobile');
});

test('Ein gestandener Backflip meldet den Schub und bringt spürbar Tempo, eine normale Landung nicht', () => {
  const flight = flip => {
    const g = make(); run(g, 6); launch(g, -700);
    if (flip) { g.press(); run(g, 3, x => x.rider.rot > Math.PI * 2 - 0.6); g.release(); }
    const ev = run(g, 3, x => x.rider.state === 'ground'); run(g, 1);
    return { ev, speed: g.rider.speed };
  };
  const a = flight(true), b = flight(false);
  assert.ok(has(a.ev, 'boost') && !has(b.ev, 'boost'));
  assert.ok(a.speed > b.speed * 1.3, `${a.speed} gegen ${b.speed}`);
});

// ---- Superkräfte ----

const hero = (power, extra) => { const g = new Game({ seed: 1, world: slopeWorld(extra), power }); g.avalanche.x = -1000; g.charge = 1; return g; };

test('Tricks laden die Superkraft auf, ohne Figur mit Kraft passiert nichts', () => {
  const g = new Game({ seed: 1, world: slopeWorld(), power: 'rakete' });
  assert.equal(g.usePower(), false, 'leer');
  const before = g.charge; g.trick('Backflip', 200);
  assert.ok(g.charge > before + 0.1 && g.charge < 1, `${g.charge}`);
  for (let i = 0; i < 12; i++) g.trick('Backflip', 200);
  assert.equal(g.charge, 1);
  assert.equal(g.drainEvents().filter(e => e.type === 'charged').length, 1);
  assert.equal(g.usePower(), true);
  assert.equal(g.charge, 0); assert.equal(g.stats.powers, 1);
  g.trick('Backflip', 200);
  assert.equal(g.charge, 0, 'während die Kraft wirkt, lädt nichts');
  const none = make(); for (let i = 0; i < 20; i++) none.trick('Backflip', 200);
  assert.equal(none.charge, 0); assert.equal(none.usePower(), false);
});

test('Der Multiplikator beschleunigt das Aufladen nicht', () => {
  const a = hero('rakete'), b = hero('rakete'); a.charge = b.charge = 0; b.mult = 10;
  a.trick('x', 200); b.trick('x', 200);
  assert.equal(a.charge, b.charge);
});

test('Raketenschub: Höchsttempo, Felsen zerspringen, danach ist Schluss', () => {
  const g = hero('rakete', { rocks: [{ x: 1000, y: 320, size: 1, hit: false, z: 0 }] }), plain = make();
  run(g, 1); run(plain, 1);
  g.usePower(); const ev = run(g, 1.9); run(plain, 1.9);
  assert.ok(g.rider.speed > 800, `${g.rider.speed}`);
  assert.ok(g.rider.x > plain.rider.x + 300);
  assert.ok(has(ev, 'smash') && !has(ev, 'crash') && !has(ev, 'hit'));
  const end = run(g, 2);
  assert.ok(has(end, 'powerEnd')); assert.equal(g.active, null);
  run(g, 8); assert.ok(g.rider.speed < 650, 'fällt auf normales Tempo zurück');
});

test('Raketenschub beschleunigt auch in der Luft', () => {
  const g = hero('rakete'); run(g, 1); launch(g, -900); g.usePower(); const v = g.rider.vx; run(g, 0.5);
  assert.equal(g.rider.state, 'air'); assert.ok(g.rider.vx > v + 200);
});

test('Eisbrücke: der Abgrund vor dem Fahrer wird befahrbar und zählt als überquert', () => {
  let seed = 1, g, gap;
  for (; !gap; seed++) { g = new Game({ seed, power: 'eis' }); g.world.ensure(30000); gap = g.world.gaps[0]; }
  const w = g.world;
  assert.equal(w.groundAt((gap.x0 + gap.x1) / 2), null);
  Object.assign(g.rider, { x: gap.x0 - 300, y: w.groundAt(gap.x0 - 300) }); g.avalanche.x = g.rider.x - 900; g.stats.distance = g.rider.x / UNITS_PER_M;
  w.rocks = []; w.rails = []; w.mounts = [];
  g.charge = 1; g.usePower();
  const ev = run(g, 4, x => x.rider.x > gap.x1 + 60);
  assert.ok(gap.ice && !g.over && !has(ev, 'crash'));
  for (let x = gap.x0; x <= gap.x1; x += 5) assert.ok(Number.isFinite(w.groundAt(x)) && Number.isFinite(w.slopeAt(x)));
  assert.equal(w.gapAt((gap.x0 + gap.x1) / 2), null);
  assert.equal(g.stats.gaps, 1);
});

test('Eisbrücke rettet auch, wer schon in den Abgrund fällt', () => {
  let seed = 1, g, gap;
  for (; !gap; seed++) { g = new Game({ seed, power: 'eis' }); g.world.ensure(30000); gap = g.world.gaps[0]; }
  Object.assign(g.rider, { x: gap.x0 + 60, y: gap.y0 + 90, state: 'air', vy: 300, vx: 200, speed: 360 });
  g.avalanche.x = g.rider.x - 900; g.charge = 1; g.usePower(); run(g, 1);
  assert.ok(!g.over); assert.ok(g.rider.y <= g.world.groundAt(g.rider.x) + 1);
});

test('Brüller wirft die Lawine zurück und sprengt nahe Felsen', () => {
  const g = hero('bruell', { rocks: [{ x: 900, y: 288, size: 1, hit: false, z: 0 }, { x: 4000, y: 1280, size: 1, hit: false, z: 0 }] });
  run(g, 0.5); g.avalanche.x = g.rider.x - 120;
  g.usePower(); const ev = run(g, 1.5);
  assert.ok(!g.over && g.rider.x - g.avalanche.x > 900, `${g.rider.x - g.avalanche.x}`);
  assert.ok(g.world.rocks[0].hit && !g.world.rocks[1].hit); assert.equal(g.stats.smashed, 1);
  assert.ok(has(ev, 'power') && has(ev, 'smash'));
});

test('Nach einem Sturz hilft die Superkraft sofort wieder auf, am Ende des Laufs wirkt sie nicht', () => {
  for (const kind of ['rakete', 'eis', 'bruell']) {
    const g = hero(kind); run(g, 1); g.bail(); assert.equal(g.rider.state, 'crash');
    assert.equal(g.usePower(), true); run(g, 0.1);
    assert.equal(g.rider.state, 'ground', kind);
    g.charge = 1; g.active = null; g.end('avalanche');
    assert.equal(g.usePower(), false);
  }
});

test('Wer mit der Rakete in einen Abgrund fliegt, wird hinübergetragen, ohne Rakete nicht', () => {
  for (const power of ['rakete', null]) {
    let seed = 1, g, gap;
    for (; !gap; seed++) { g = new Game({ seed, power }); g.world.ensure(30000); gap = g.world.gaps[0]; }
    Object.assign(g.world, { rocks: [], rails: [], mounts: [] });
    Object.assign(g.rider, { x: gap.x0 - 200, y: gap.y0 - 60, state: 'air', vx: 500, vy: 100, speed: 510 });
    g.avalanche.x = g.rider.x - 900; g.charge = power ? 1 : 0; g.usePower();
    // hart nach unten gedrückt, damit der Flug sicher im Abgrund endet
    for (let i = 0; i < 480 && !g.over && !(g.rider.x > gap.x1 && g.rider.state === 'ground'); i++) { if (g.rider.x > gap.x0 && !g.rider.ghost) { g.rider.vx = 100; g.rider.vy = 900; } g.step(1 / 120); }
    assert.equal(g.overReason ?? null, power ? null : 'gap');
  }
});

test('Der Raketenschutz endet, sobald das Tempo wieder normal ist', () => {
  const g = hero('rakete'); run(g, 0.5); g.usePower(); run(g, 1); assert.ok(g.rider.rocketed);
  run(g, 9); assert.ok(!g.rider.rocketed);
});

test('Die Rakete bleibt schneller als das Gleiten auf Eis', () => {
  const top = kind => { const g = hero(kind); let v = 0; run(g, 1); g.usePower(); run(g, 6, x => { v = Math.max(v, x.rider.speed); }); return v; };
  assert.ok(top('rakete') > top('eis') + 80, `${top('rakete')} ${top('eis')}`);
});

// ---- Gleitschirm und Mondsprung ----

const realGap = (power, no = 0) => {
  let seed = 1, g, gap;
  for (; !gap; seed++) { g = new Game({ seed, power }); g.world.ensure(60000); gap = g.world.gaps[no]; }
  Object.assign(g.world, { rocks: [], rails: [], mounts: [] }); g.charge = 1;
  return [g, gap];
};

test('Gleitschirm: hebt ab, schwebt über Felsen und Schienen und landet weich', () => {
  const g = hero('schirm', { rocks: [{ x: 1500, y: 480, size: 1, hit: false, z: 0 }], rails: [{ x0: 1700, y0: 500, x1: 2100, y1: 628, z: 0 }] });
  run(g, 1); g.usePower(); let low = Infinity;
  const ev = run(g, 4, x => { if (x.active && x.active.left < 4) low = Math.min(low, x.world.groundAt(x.rider.x) - x.rider.y); });
  assert.equal(g.rider.state, 'air'); assert.ok(low > 110 && low < 260, `${low}`);
  assert.ok(!has(ev, 'crash') && !has(ev, 'hit') && !has(ev, 'grindStart'));
  const end = run(g, 4, x => x.rider.state === 'ground');
  assert.ok(has(end, 'powerEnd') && has(end, 'land') && !has(end, 'crash'));
});

test('Gleitschirm: Halten dreht viele Backflips, auch eine schiefe Landung danach geht gut', () => {
  const g = hero('schirm'); run(g, 1); g.usePower(); run(g, 0.3); g.press();
  const ev = run(g, 9, x => x.rider.state === 'ground'); g.release();
  assert.ok(g.stats.bestFlip >= 4, `${g.stats.bestFlip}`); assert.ok(!has(ev, 'crash'));
});

test('Gleitschirm endet nie über oder kurz vor einem Abgrund', () => {
  for (let back = 200; back <= 4600; back += 200) {
    const [g, gap] = realGap('schirm');
    g.rider.x = gap.x0 - back; g.rider.y = g.world.groundAt(g.rider.x) ?? gap.y0; g.avalanche.x = g.rider.x - 900;
    g.usePower(); run(g, 14, x => !x.active && x.rider.state === 'ground');
    assert.ok(!g.over && g.rider.state === 'ground', `${back} ${g.overReason}`);
  }
});

test('Gleitschirm und Mondsprung retten aus Sturz und Abgrund', () => {
  for (const kind of ['schirm', 'mond']) {
    const c = hero(kind); run(c, 1); c.bail(); c.usePower(); run(c, 1);
    assert.equal(c.rider.state, 'air', kind);
    const [g, gap] = realGap(kind);
    Object.assign(g.rider, { x: gap.x0 + 60, y: gap.y0 + 60, state: 'air', vy: 300, vx: 300, speed: 420 });
    g.avalanche.x = g.rider.x - 900; g.usePower(); run(g, 3);
    assert.ok(!g.over, kind);
  }
});

test('Mondsprung: viel höher und länger als ein normaler Sprung, danach wieder normal', () => {
  const air = kind => { const g = hero(kind); run(g, 1); const y = g.rider.y - g.rider.x * 0.32; let top = 0, t = 0;
    if (kind) g.usePower(); else { g.press(); g.release(); }
    run(g, 6, x => { if (x.rider.state !== 'air') return t > 0.1; t += DT; top = Math.max(top, x.rider.x * 0.32 - x.rider.y - y); }); return [t, top, g]; };
  const [t0, h0] = air(null), [t1, h1, g] = air('mond');
  assert.ok(t1 > t0 * 1.8 && h1 > h0 * 2, `${t0} ${t1} ${h0} ${h1}`);
  run(g, 9); assert.equal(g.active, null); assert.equal(g.gravity, make().gravity);
});

test('Mondlandung zertrümmert Felsen in der Nähe', () => {
  const g = hero('mond'); run(g, 0.5); g.usePower(); run(g, 0.2);
  g.world.rocks = [0, 1].map(i => ({ x: 0, y: 0, size: 1, hit: false, z: 0, i }));
  const step = () => { const x = g.rider.x + 150; g.world.rocks[0].x = x; g.world.rocks[0].y = x * 0.32; g.world.rocks[1].x = x + 2000; g.world.rocks[1].y = (x + 2000) * 0.32; };
  g.rider.y = g.rider.x * 0.32 - 5; g.rider.vy = 700; step();
  const ev = run(g, 0.1); assert.ok(has(ev, 'stomp')); assert.ok(g.world.rocks[0].hit && !g.world.rocks[1].hit);
});

test('Ein Mondsprung in einen unsichtbaren Abgrund kostet nicht den Lauf', () => {
  for (let back = 300; back <= 3300; back += 150) {
    const [g, gap] = realGap('mond');
    g.rider.x = gap.x0 - back; g.rider.y = g.world.groundAt(g.rider.x) ?? gap.y0; g.rider.state = 'ground'; g.avalanche.x = g.rider.x - 900;
    g.usePower(); run(g, 12, x => x.rider.state === 'ground' && x.rider.airTime > 0.3);
    assert.ok(!g.over, `${back} ${g.overReason}`);
  }
});

test('Münzen und Fahrzeit laden auch auf', () => {
  const g = new Game({ seed: 1, world: slopeWorld(), power: 'eis' }); g.avalanche.x = -1000;
  const c0 = g.charge; run(g, 2); const c1 = g.charge; assert.ok(c1 > c0);
  g.world.coins = [{ x: g.rider.x + 30, y: (g.rider.x + 30) * 0.32 - 26, taken: false, z: 0 }]; run(g, 0.2);
  assert.equal(g.stats.coins, 1); assert.ok(g.charge > c1 + 0.01);
});

test('Rakete und Gleitschirm ziehen Münzen an', () => {
  for (const kind of ['rakete', 'schirm']) {
    const g = hero(kind); run(g, 1); g.usePower(); run(g, 1);
    g.world.coins = [0, 1, 2].map(i => { const x = g.rider.x + 150 + i * 40; return { x, y: x * 0.32 - (kind === 'rakete' ? 130 : 24), taken: false, z: 0 }; });
    run(g, 1.2); assert.equal(g.stats.coins, 3, kind);
  }
});

test('Eisbrücke bremst die Lawine', () => {
  const a = hero('eis'), b = hero('eis'); a.usePower(); for (const g of [a, b]) { g.stats.distance = 1000; g.avalanche.x = -300; g.rider.x = 0; run(g, 0.5); }
  assert.ok(a.avalanche.speed < b.avalanche.speed * 0.9);
});

test('„Jetzt!“ erscheint nur, wenn sich die Kraft lohnt', () => {
  const g = hero('bruell'); run(g, 1); assert.equal(g.goodMoment, false);
  g.avalanche.x = g.rider.x - 300; assert.equal(g.goodMoment, true);
  g.charge = 0.5; assert.equal(g.goodMoment, false);
  const o = hero('schirm', { rocks: [{ x: 700, y: 224, size: 1, hit: false, z: 0 }] }); o.rider.x = 400; assert.equal(o.goodMoment, true);
});

test('Flips aus der Superkraft selbst laden die nächste nicht gleich wieder auf', () => {
  const g = hero('schirm'); run(g, 1); g.usePower(); run(g, 0.3); g.press(); run(g, 9, x => x.rider.state === 'ground'); g.release();
  assert.ok(g.stats.flips >= 4 && g.charge < 0.1, `${g.charge}`);
  run(g, 1); assert.ok(g.charge > 0);
});

test('Erkämpfter Vorsprung hält nach der Superkraft eine Weile, aber nicht ewig', () => {
  const lead = (use, s) => { const g = hero('rakete'); g.stats.distance = 2000; run(g, 1); if (use) g.usePower(); g.active = null; g.rider.x = g.avalanche.x + 1700; const v = g.rider; run(g, s); return v.x - g.avalanche.x; };
  assert.ok(lead(true, 3) > lead(false, 3) + 200, `${lead(true, 3)} ${lead(false, 3)}`);
  const g = hero('rakete'); run(g, 1); g.usePower(); run(g, 40); assert.equal(g.slack, 1500);
});

test('Gleitschirm und Mondsprung sind schneller als die Lawine', () => {
  for (const kind of ['schirm', 'mond']) {
    const g = hero(kind); run(g, 1); g.stats.distance = 4000; g.avalanche.x = g.rider.x - 400; g.usePower(); const lead = g.rider.x - g.avalanche.x;
    run(g, 5); assert.ok(!g.over && g.rider.x - g.avalanche.x > lead, `${kind} ${g.rider.x - g.avalanche.x}`);
  }
});

test('Der Mondsprung bleibt so niedrig, dass die Piste zu sehen ist', () => {
  let top = 0;
  for (let seed = 1; seed < 25; seed++) {
    const g = new Game({ seed, power: 'mond' }); run(g, 8); g.charge = 1; g.avalanche.x = g.rider.x - 900; g.usePower();
    for (let i = 0; i < 120 * 6 && !g.over; i++) { if (i % 90 === 40) g.press(); else g.release(); g.step(1 / 120); g.drainEvents(); top = Math.max(top, g.line(g.rider.x).y - g.rider.y); }
  }
  assert.ok(top > 380 && top < 640, `${top}`);
});

test('Der Rettungssprung schleudert auch bei Mondschwerkraft niemanden hoch hinaus', () => {
  let seed = 1, g, gap;
  for (; !gap; seed++) { g = new Game({ seed, power: 'mond' }); g.world.ensure(60000); gap = g.world.gaps[0]; }
  Object.assign(g.world, { rocks: [], rails: [], mounts: [] });
  g.charge = 1; g.rider.x = gap.x0 + 40; g.rider.y = gap.y0 - 10; g.rider.state = 'air'; g.avalanche.x = g.rider.x - 900; g.usePower(); run(g, 0.02); g.fall(gap);
  let top = 0; run(g, 5, x => { top = Math.max(top, x.line(x.rider.x).y - x.rider.y); return x.rider.state === 'ground'; });
  assert.ok(!g.over && g.rider.x > gap.x1 && top < 420, `${top}`);
});

const drone = (x = 700) => ({ x, y: x * 0.32 - BAR, kind: 'glider', taken: false, z: 0 });
const inGlider = (extra = {}) => { const g = make(extra); run(g, 1); g.world.mounts = [drone(g.rider.x + 150)]; g.press(); g.release(); run(g, 1.5, x => x.rider.mount); assert.equal(g.rider.mount, 'glider'); return g; };

test('Unter dem Glider durchfahren genügt zum Festhalten, auch ein normaler Sprung; hoch darüber hinweg geht es vorbei', () => {
  const g = make({ mounts: [drone()] }); run(g, 4, x => x.rider.mount); assert.equal(g.rider.mount, 'glider'); assert.equal(g.rider.state, 'air');
  const h = inGlider(); assert.equal(h.stats.flights, 1); assert.equal(h.stats.mounts, 0);
  const k = make(); run(k, 1); k.world.mounts = [drone(k.rider.x + 60)]; k.rider.state = 'air'; k.rider.y -= 200; k.rider.vy = -100; run(k, 1); assert.equal(k.rider.mount, null);
  const far = make({ mounts: [{ ...drone(), z: 110 }] }); run(far, 4); assert.equal(far.rider.mount, null);
});

test('Am Ende des Flugs lässt ein noch liegender Finger los, damit er gleich wieder springen und lenken kann', () => {
  const g = inGlider(); g.press(); run(g, 12, x => !x.rider.mount); assert.equal(g.rider.mount, null); assert.equal(g.holding, false); assert.equal(g.rider.flips, 0);
});

test('Im Eistunnel bleibt der Glider unter der Decke, und die Münzspur auch', () => {
  let seen = 0;
  for (let seed = 1; seed < 9; seed++) for (const back of [200, 1500, 3500]) {
    const world = new World(seed); world.ensure(36000); const t = world.tunnels[0], g = new Game({ seed, world }), r = g.rider;
    r.x = t.x0 - back; r.y = world.groundAt(r.x, 0) - 4; g.avalanche.loose = true; g.avalanche.x = r.x - 1500; g.stats.distance = r.x / 25;
    world.mounts = [{ x: r.x + 30, y: world.groundAt(r.x + 30, 0) - BAR, z: 0, kind: 'glider', taken: false }]; run(g, 0.2, x => x.rider.mount); assert.equal(r.mount, 'glider');
    for (const c of world.coins) if (world.roll(c.x) > 0.9) assert.ok(world.baseAt(c.x) - c.y < 150, `Münze ${world.baseAt(c.x) - c.y}`);
    g.press(); g.target = 140;
    for (let i = 0; i < 9 * 120 && r.mount; i++) { g.step(DT); if (world.roll(r.x) > 0.95) { seen++; const up = g.line(r.x).y - r.y; assert.ok(up < 135 && up > 20, `Seed ${seed} ${back}: ${up}`); } }
    assert.ok(!g.over);
  }
  assert.ok(seen > 2000, `${seen}`);
});

test('Glider: Halten steigt, Loslassen sinkt, er bleibt immer zwischen Boden und Bildrand', () => {
  const g = inGlider(), alt = () => g.line(g.rider.x).y - g.rider.y;
  g.press(); run(g, 1.5); const high = alt(); assert.ok(high > 220 && high < 345, `${high}`);
  g.release(); run(g, 2.2); const low = alt(); assert.ok(low < high - 120 && low > 40, `${low}`);
  assert.equal(g.rider.mount, 'glider'); assert.equal(g.stats.flips, 0);
});

test('Über einer Schanze behält der Glider seine Höhe', () => {
  for (const hold of [true, false]) {
    const ramp = { x0: 0, x1: 0 }, rampAt = (x, z, slope) => { const t = (x - ramp.x0) / 300; return x < ramp.x0 || x > ramp.x1 ? 0 : slope ? t * 0.9 : 135 * t * t; };
    const g = inGlider({ rampAt, levelAt: x => x * 0.32 - rampAt(x, 0), groundAt: x => x * 0.32 - rampAt(x, 0), slopeAt: x => 0.32 - rampAt(x, 0, true) }), r = g.rider;
    if (hold) g.press(); run(g, 1.6); const alt = () => r.x * 0.32 - r.y, before = alt(); let top = 0, gap = Infinity;
    ramp.x0 = r.x + 100; ramp.x1 = r.x + 400; run(g, 1.6, () => { top = Math.max(top, alt()); gap = Math.min(gap, g.world.groundAt(r.x) - r.y); });
    assert.ok(r.x > ramp.x1 && r.mount === 'glider'); assert.ok(top < Math.max(before, 165) + 40, `${hold}: ${before} → ${top}`); assert.ok(gap >= 29, `${gap}`);
  }
});

test('Der Glider trägt über Abgründe und Felsen, zieht der Lawine davon und setzt über Schnee ab', () => {
  const g = inGlider(), x = g.rider.x;
  g.stats.distance = 3000; g.avalanche.x = x - 500;
  g.world.rocks = [{ x: x + 900, y: (x + 900) * 0.32, size: 1, hit: false, z: 0 }];
  g.world.gaps = [{ x0: x + 1500, x1: x + 1800, y0: (x + 1500) * 0.32, y1: (x + 1800) * 0.32, counted: false, z: 0 }, { x0: x + 5000, x1: x + 5400, y0: (x + 5000) * 0.32, y1: (x + 5400) * 0.32, counted: false, z: 0 }];
  const ev = run(g, 14, y => !y.rider.mount && y.rider.state === 'ground');
  assert.ok(has(ev, 'gliderEnd') && !has(ev, 'crash') && !g.over);
  assert.ok(g.rider.x - g.avalanche.x > 700, `${g.rider.x - g.avalanche.x}`);
});

test('Beim Einsteigen in den Glider erscheint eine Münzspur am Himmel', () => {
  const g = inGlider();
  assert.ok(g.world.coins.length > 20);
  assert.ok(g.world.coins.every((c, i, a) => !i || a[i - 1].x <= c.x));
  run(g, 8); assert.ok(g.stats.coins >= 0 && !g.over);
});

test('Glider auf der echten Strecke: Bots stürzen damit nicht ab und hängen nicht fest', () => {
  let flights = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const g = new Game({ seed, world: new World(seed, { mounts: true }), power: ['schirm', 'mond', 'rakete', 'eis', 'werfer'][seed % 5] }); let since = 0;
    for (let i = 0; i < 90 * 120 && !g.over; i++) {
      const flying = g.rider.mount === 'glider';
      if (g.charge === 1 && i % 97 === 0) g.usePower();
      botControl(g); g.step(DT); g.drainEvents();
      since = flying ? since + DT : 0; assert.ok(since < 12, 'landet irgendwann');
      if (flying) { assert.notEqual(g.overReason, 'gap'); assert.ok(g.line(g.rider.x).y - g.rider.y > 5); }
    }
    flights += g.stats.flights;
  }
  assert.ok(flights >= 12, `${flights}`);
});

test('Rocket Launcher schießt Felsen vor dem Fahrer weg, auch wenn er nichts tut', () => {
  const rocks = [900, 1500, 2100, 2700].map(x => ({ x, y: x * 0.32, size: 1, hit: false, z: 0 }));
  const g = hero('werfer', { rocks }); g.rider.x = 500; g.rider.y = 160; g.avalanche.x = -400; g.usePower();
  const ev = run(g, 5);
  assert.ok(rocks.every(k => k.hit)); assert.equal(g.stats.smashed, 4); assert.equal(g.stats.crashes, 0);
  assert.ok(ev.filter(e => e.type === 'shot').length >= 4 && has(ev, 'blast'));
  assert.ok(g.stats.coins > 3, 'aus den Felsen springen Münzen');
});

test('Rocket Launcher ohne Ziel feuert auf die Lawine und hält sie zurück', () => {
  const lead = use => { const g = hero('werfer'); g.stats.distance = 2500; run(g, 1); g.avalanche.x = g.rider.x - 500; if (use) g.usePower(); else g.ability = null; run(g, 5); return g.rider.x - g.avalanche.x; };
  assert.ok(lead(true) > lead(false) + 350, `${lead(true)} ${lead(false)}`);
});

test('Der Glider wird nicht schneller, je weiter die Lawine zurückliegt', () => {
  for (const lead of [500, 900, 2000, 3000]) {
    const g = inGlider(); g.avalanche.x = g.rider.x - lead; let top = 0;
    run(g, 6.5, y => { top = Math.max(top, y.rider.vx); return !y.rider.mount; });
    assert.ok(top < 960, `Vorsprung ${lead}: ${top}`);
    assert.ok(g.rider.x - g.avalanche.x > 400, `${g.rider.x - g.avalanche.x}`);
  }
});

test('Auch Schirm und Mondsprung bleiben bei großem Vorsprung im normalen Tempo', () => {
  for (const kind of ['schirm', 'mond']) {
    const g = hero(kind); run(g, 1); g.avalanche.x = g.rider.x - 3500; g.charge = 1; g.usePower(); let top = 0;
    run(g, 4, y => { top = Math.max(top, y.rider.vx); return false; });
    assert.ok(top < 1000, `${kind}: ${top}`);
  }
});

test('Ein Salto direkt in den Glider zählt', () => {
  const g = make(); run(g, 1); g.press(); g.release(); run(g, 0.3);
  g.rider.rot = Math.PI * 2; g.rider.flips = 1;
  g.world.mounts = [{ x: g.rider.x + 10, y: g.rider.y - 26, kind: 'glider', taken: false, z: 0 }]; run(g, 0.1);
  assert.equal(g.rider.mount, 'glider'); assert.equal(g.stats.flips, 1); assert.equal(g.stats.bestFlip, 1);
});

test('Nach dem Absprung vom Glider wartet kein Abgrund', () => {
  for (let at = 5200; at < 7600; at += 200) {
    const g = inGlider(), x = g.rider.x;
    g.world.gaps = [{ x0: x + at, x1: x + at + 400, y0: (x + at) * 0.32, y1: (x + at + 400) * 0.32, counted: false, z: 0 }];
    const ev = run(g, 14, y => !y.rider.mount && y.rider.state === 'ground');
    assert.ok(has(ev, 'gliderEnd') && !has(ev, 'dismount'), `Abgrund bei ${at}`);
  }
});

test('Wer vom Yeti in den Glider steigt, lässt ihn sichtbar zurück', () => {
  const g = make(); run(g, 1); g.rider.mount = 'yeti'; g.world.mounts = [drone(g.rider.x + 150)]; g.press(); g.release();
  const ev = run(g, 1.5, y => y.rider.mount === 'glider');
  assert.equal(ev.find(e => e.type === 'mount').from, 'yeti');
});

test('Kurven machen die Fahrt nicht unfair: Bots kommen auch auf gewundener Piste weit', () => {
  let sum = 0;
  for (let seed = 1; seed <= 16; seed++) { const g = runBot(new Game({ seed, course: new Course(seed) }), 120); sum += g.stats.distance; assert.ok(Number.isFinite(g.rider.z)); }
  assert.ok(sum / 16 > 900, `${sum / 16}`);
});

// ---- Kante, Tunnel, Tore und Lawinenabgang ----

const ridge = { drops: () => true, limit: () => 1500, half: () => 190, side: (x, z) => -Math.max(0, Math.abs(z) - 190) * 1.2 };

test('Über die Kante des Grats hinaus endet der Lauf; wer gerade beschützt ist, kommt zurück', () => {
  const g = make(ridge); run(g, 1); g.steer = 1; const ev = run(g, 4, x => x.over);
  assert.equal(g.overReason, 'edge'); assert.ok(ev.some(e => e.type === 'over' && e.reason === 'edge'));
  const y = g.rider.y; run(g, 1); assert.ok(g.rider.y > y + 300 && Number.isFinite(g.rider.z), 'fällt sichtbar weiter');
  const h = make(ridge); run(h, 1); h.rider.mount = 'yeti'; h.steer = 1; run(h, 1.2, x => !x.rider.mount); h.steer = 0; run(h, 2);
  assert.ok(!h.over && Math.abs(h.rider.z) < 190, `${h.rider.z}`);
});

test('Mit dem Finger fährt man nicht aus Versehen über die Kante, mit Gewalt schon', () => {
  for (const dir of [-1, 1]) { const g = make(ridge); run(g, 1); g.drag(dir * 290); run(g, 5); assert.ok(!g.over && Math.abs(g.rider.z) < 230, `${g.rider.z}`); }
  const g = make(ridge); run(g, 1); g.drag(900); run(g, 5); assert.equal(g.overReason, 'edge');
});

test('Im Sprung trägt es einen nicht über den Grat, solange man nicht hinauslenkt', () => {
  for (const back of [0, -1]) { const g = make(ridge); run(g, 2); g.steer = 1; run(g, 0.3); g.press(); g.release(); g.steer = back; run(g, 0.05); g.rider.vy = -500; run(g, 1.2, x => x.rider.state === 'ground'); assert.ok(!g.over && Math.abs(g.rider.z) < 200, `${g.rider.z}`); }
});

test('Im Eistunnel fährt man rundherum, jede Runde ist ein Looping und mehrere zählen mehr', () => {
  const g = make({ roll: () => 1, half: () => 150 * Math.PI, limit: () => Infinity }); run(g, 2); g.steer = 1; const ev = run(g, 9);
  assert.ok(g.stats.loops >= 2, `${g.stats.loops}`); assert.ok(Math.abs(g.rider.z) <= 150 * Math.PI + 1); assert.ok(!g.over);
  const names = ev.filter(e => e.type === 'trick').map(e => e.name); assert.ok(names.some(n => /Looping/.test(n)) && new Set(names).size > 1, `${names}`);
  const still = make({ roll: () => 1, half: () => 150 * Math.PI, limit: () => Infinity }); run(still, 9); assert.equal(still.stats.loops, 0);
});

test('Auch der Finger zieht einmal ganz herum, ohne dass es an der Naht ruckt', () => {
  const g = make({ roll: () => 1, half: () => 150 * Math.PI, limit: () => Infinity }); run(g, 2); let worst = 0;
  for (let i = 0; i < 5 / DT; i++) { if (i % 12 === 0) g.drag(30); const a = g.rider.z; g.step(DT); const d = g.rider.z - a, ring = 300 * Math.PI; worst = Math.max(worst, Math.abs(d - ring * Math.round(d / ring))); }
  assert.ok(g.stats.loops >= 1, `${g.stats.loops}`); assert.ok(worst < 10, `${worst}`);
});

test('Tore zählen nur, wenn man hindurchfährt', () => {
  const gate = z => ({ gates: [{ x: 900, z, w: 92, done: false, won: false }] }), name = ev => ev.filter(e => e.type === 'trick').map(e => e.name);
  let g = make(gate(40)), ev = run(g, 4); assert.equal(g.stats.gates, 1); assert.ok(name(ev).includes('Durchs Tor')); assert.ok(has(ev, 'gate'));
  g = make(gate(180)); ev = run(g, 4); assert.equal(g.stats.gates, 0);
});

test('Knapp an einem Felsen vorbei gibt Punkte, weit daneben nicht', () => {
  const rock = z => ({ rocks: [{ x: 900, y: 288, z, size: 1, hit: false }] });
  let g = make(rock(55)); run(g, 4); assert.equal(g.stats.near, 1); assert.equal(g.stats.crashes, 0);
  g = make(rock(140)); run(g, 4); assert.equal(g.stats.near, 0);
});

test('Die Lawine bricht erst los, wenn man den Gipfel hinter sich hat', () => {
  for (const seed of [1, 2, 3]) {
    const g = new Game({ seed }); let at = null; const calm = [];
    for (let i = 0; i < 60 / DT && at == null; i++) { botControl(g); g.step(DT); for (const e of g.drainEvents()) if (e.type === 'avalanche') { at = g.rider.x; calm.push(g.rider.x - g.avalanche.x); } }
    assert.ok(at > 5000 && at < 16000, `Seed ${seed}: ${at}`); assert.ok(calm[0] > 1400, `${calm[0]}`);
    assert.ok(!g.world.rocks.some(k => Math.abs(k.z - g.rider.z) < 60 && k.x > at && k.x < at + 1200), 'während die Kamera zurückschaut, steht nichts im Weg');
  }
});

// ---- Funde der Durchsicht ----

const ring = { roll: () => 1, half: () => 150 * Math.PI, limit: () => Infinity };
const ALL = ['rakete', 'eis', 'bruell', 'schirm', 'mond', 'werfer'];

test('Während die Kamera zur Lawine zurückschaut, lenkt das Spiel selbst und man stürzt nicht vom Grat', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) for (const way of [-1, 1]) {
    const g = new Game({ seed }); for (let i = 0; i < 60 / DT && !g.watching; i++) { botControl(g); g.step(DT); }
    assert.ok(g.watching, `Seed ${seed}`); g.target = null; g.drainEvents(); let n = 0;
    for (; g.watching && n < 5 / DT; n++) { if (seed % 2) g.steer = way; else if (n % 10 === 0) g.drag(way * 40); g.step(DT); }
    assert.ok(n * DT > 2 && n * DT < 3.2, `${n * DT}`); assert.ok(!g.over && Math.abs(g.rider.z) < g.world.half(g.rider.x) - 40, `Seed ${seed}: ${g.rider.z}`);
    if (seed % 2 === 0) { run(g, 1.5); assert.ok(!g.over, 'danach bleibt das Ziel auf der Piste'); }
  }
});

test('Mondsprung und Gleitschirm bleiben im Eistunnel unter der Decke', () => {
  for (const power of ['mond', 'schirm']) {
    const g = make(ring, { power }); run(g, 2); g.charge = 1; g.usePower(); let top = 0;
    for (let i = 0; i < 7 / DT && !g.over; i++) { g.step(DT); top = Math.max(top, g.line(g.rider.x).y - g.rider.y); }
    assert.ok(top > 40 && top < 145, `${power}: ${top}`);
  }
});

test('Endet die Superkraft, reißt ein Finger am Rand die Figur nicht über die Kante', () => {
  for (const power of ALL) {
    const g = make(ridge, { power }); run(g, 2); g.charge = 1; g.usePower(); g.drag(900); let ended = false;
    for (let i = 0; i < 14 / DT && !ended; i++) { if (i % 60 === 0) g.drag(60); g.step(DT); ended = g.drainEvents().some(e => e.type === 'powerEnd'); }
    assert.ok(ended, power); run(g, 3); assert.ok(!g.over, `${power}: ${g.overReason} ${g.rider.z}`);
  }
});

test('Eine Superkraft über dem Abgrund holt in einem Bogen zurück, nicht mit einem Satz', () => {
  for (const power of ALL) {
    const g = make(ridge, { power }); run(g, 2); g.rider.state = 'air'; g.rider.y -= 400; g.rider.vy = -300; g.rider.z = 420; g.rider.vz = 200; g.charge = 1; g.usePower(); let most = 0;
    for (let i = 0; i < 2.5 / DT && !g.over; i++) { const z = g.rider.z; g.step(DT); most = Math.max(most, Math.abs(g.rider.z - z)); }
    assert.ok(!g.over, power); assert.ok(Math.abs(g.rider.z) < 200, `${power}: ${g.rider.z}`); assert.ok(most < 9, `${power}: Satz von ${most}`);
  }
});

test('Ohne Taste und Finger hält sich die Figur am engen Grat selbst auf der Piste', () => {
  for (const z of [-255, 255]) {
    const g = make({ ...ridge, half: x => 190 + 75 * Math.max(0, Math.min(1, (3000 - x) / 1300)) }); g.rider.z = z; g.steer = 0; g.target = null; run(g, 7);
    assert.ok(g.rider.x > 3000 && !g.over && Math.abs(g.rider.z) < 190, `${g.rider.z}`); assert.equal(g.steer, 0, 'danach wieder geradeaus');
  }
});

test('Lange Fahrten häufen nichts an', () => {
  const course = new Course(5), g = new Game({ seed: 5, course }); let most = 0;
  for (let i = 0; i < 300 / DT; i++) { botControl(g); if (g.avalanche.loose) g.avalanche.x = Math.min(g.avalanche.x, g.rider.x - 900); if (g.over) break; g.step(DT); g.drainEvents(); if (i % 600 === 0) most = Math.max(most, course.pts.length); course.at(g.rider.x + 9000); }
  assert.ok(g.rider.x > 90000, `${g.rider.x}`); assert.ok(most < 3600, `${most}`);
});
