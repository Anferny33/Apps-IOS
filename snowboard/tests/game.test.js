import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, UNITS_PER_M } from '../js/game.js';
import { runBot } from './bot.js';

const DT = 1 / 120;

/** Gerader Hang ohne Hindernisse, in den Tests einzelne Dinge gesetzt werden. */
function slopeWorld(extra = {}) {
  const w = {
    rocks: [], rails: [], coins: [], mounts: [], gaps: [], decor: [],
    ensure() {}, trim() {},
    gapAt(x) { return this.gaps.find(g => x > g.x0 && x < g.x1) ?? null; },
    groundAt(x) { return this.gapAt(x) ? null : x * 0.32; },
    slopeAt() { return 0.32; },
    ...extra,
  };
  return w;
}
const make = (extra) => { const g = new Game({ seed: 1, world: slopeWorld(extra) }); g.avalanche.x = -1000; return g; };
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
    const g = make({ rocks: [{ x: 600, y: 192, size: 1, hit: false }] });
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

test('Felsen: Sturz ohne Reittier, Zertrümmern mit Reittier, Überspringen geht', () => {
  const rock = () => ({ rocks: [{ x: 900, y: 288, size: 1, hit: false }] });
  let g = make(rock()); assert.ok(has(run(g, 4), 'crash'));
  g = make(rock()); g.rider.mount = 'snowmobile';
  let ev = run(g, 4);
  assert.ok(has(ev, 'smash') && !has(ev, 'crash'));
  assert.equal(g.rider.mount, 'snowmobile');
  g = make(rock()); ev = run(g, 4, x => x.rider.x > 760); g.press(); g.release(); ev = run(g, 3);
  assert.ok(!has(ev, 'crash'));
});

test('Aufspringen auf ein Reittier', () => {
  const g = make({ mounts: [{ x: 700, y: 224, kind: 'yeti', taken: false }] });
  assert.ok(has(run(g, 4), 'mount'));
  assert.equal(g.rider.mount, 'yeti');
  assert.equal(g.stats.mounts, 1);
});

test('Auf der Schiene grinden und am Ende weiterfahren', () => {
  const y = x => x * 0.32 - 50;
  const g = make({ rails: [{ x0: 900, y0: y(900), x1: 1500, y1: y(1500) }] });
  run(g, 5, x => x.rider.x > 780); g.press(); g.release();
  let ev = run(g, 2, x => x.rider.state === 'grind');
  assert.equal(g.rider.state, 'grind');
  ev = run(g, 3);
  assert.ok(ev.some(e => e.type === 'trick' && e.name === 'Grind'));
  assert.ok(g.stats.grind > 8);
  assert.equal(g.rider.state, 'ground');
});

test('Wer in den Abgrund fällt, verliert; mit Reittier wird man gerettet', () => {
  const gaps = () => ({ gaps: [{ x0: 900, y0: 288, x1: 1500, y1: 480, counted: false }] });
  let g = make(gaps()); run(g, 6);
  assert.equal(g.over, true); assert.equal(g.overReason, 'gap');
  g = make(gaps()); g.rider.mount = 'yeti'; run(g, 6);
  assert.equal(g.over, false); assert.equal(g.rider.mount, null);
  assert.ok(g.rider.x > 1500);
});

test('Münzen werden eingesammelt', () => {
  const g = make({ coins: [600, 650, 700].map(x => ({ x, y: x * 0.32 - 26, taken: false })) });
  run(g, 3);
  assert.equal(g.stats.coins, 3);
});

test('Die Lawine holt einen untätigen Fahrer ein', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const g = new Game({ seed });
    for (let i = 0; i < 180 * 120 && !g.over; i++) g.step(DT);
    assert.equal(g.over, true, `Seed ${seed}`);
  }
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
  g.rider.y = g.world.groundAt(g.rider.x) - 12; g.rider.vy = 450;
  g.press(); run(g, 0.02); g.release();
  assert.ok(has(run(g, 0.15), 'jump'));
  assert.equal(g.holding, false);
});

test('Die Rettung aus dem Abgrund zählt nicht als Überquerung', () => {
  const g = make({ gaps: [{ x0: 900, y0: 288, x1: 1500, y1: 480, counted: false }] });
  g.rider.mount = 'yeti';
  const ev = run(g, 6);
  assert.ok(has(ev, 'dismount') && !has(ev, 'gap'));
  assert.equal(g.stats.gaps, 0);
});

test('Grind-Meter zählen auch, wenn der Lauf auf der Schiene endet', () => {
  const y = x => x * 0.32 - 50, g = make({ rails: [{ x0: 900, y0: y(900), x1: 3000, y1: y(3000) }] });
  run(g, 5, x => x.rider.x > 780); g.press(); g.release();
  run(g, 3, x => x.rider.state === 'grind' && x.rider.x > 1600);
  g.avalanche.x = g.rider.x; run(g, 0.1);
  assert.equal(g.over, true);
  assert.ok(g.stats.grind > 15, `${g.stats.grind}`);
});

test('Das Rutschen nach einem Sturz zählt nicht als sturzfreie Strecke', () => {
  const g = make({ rocks: [{ x: 900, y: 288, size: 1, hit: false }] });
  run(g, 5, x => x.rider.state === 'crash');
  const clean = g.stats.cleanRun; run(g, 1);
  assert.equal(g.stats.cleanRun, clean);
});

test('Durchgehaltener Finger vom Boden löst an einer Kante keinen Flip aus', () => {
  const g = make({ rocks: [{ x: 600, y: 192, size: 1, hit: false }] });
  run(g, 5, x => x.rider.state === 'crash');
  g.press(); run(g, 3, x => x.rider.state === 'ground');
  launch(g); run(g, 0.4);
  assert.ok(g.rider.rot < 0.5, `${g.rider.rot}`);
  g.release(); g.press(); run(g, 0.3);
  assert.ok(g.rider.rot > 1, 'neuer Druck in der Luft dreht');
});

const herd = (x = 700) => ({ x, y: x * 0.32, kind: 'marmot', taken: false });

test('Auf ein Murmeltier aufspringen macht schneller und zählt getrennt von Yeti und Schneemobil', () => {
  const g = make({ mounts: [herd()] }), plain = make();
  const ev = run(g, 4); run(plain, 4);
  assert.ok(ev.some(e => e.type === 'mount' && e.kind === 'marmot'));
  assert.equal(g.rider.mount, 'marmot');
  assert.equal(g.stats.marmots, 1);
  assert.equal(g.stats.mounts, 0);
  assert.ok(g.rider.x > plain.rider.x + 50);
});

test('Ein Murmeltier zertrümmert keine Felsen, fängt den Sturz aber einmal ab', () => {
  const g = make({ rocks: [{ x: 900, y: 288, size: 1, hit: false }] });
  g.rider.mount = 'marmot';
  const ev = run(g, 5);
  assert.ok(has(ev, 'dismount') && has(ev, 'hit') && !has(ev, 'smash') && !has(ev, 'crash'));
  assert.equal(g.rider.mount, null);
  assert.equal(g.stats.smashed, 0);
});

test('Wer schon reitet, bekommt Murmeltiere als Gefolge; ein großes Reittier löst sie ab', () => {
  let g = make({ mounts: [herd()] }); g.rider.mount = 'yeti'; const ev = run(g, 4);
  assert.equal(g.rider.mount, 'yeti');
  assert.equal(g.stats.marmots, 1);
  assert.ok(g.rider.herd && has(ev, 'herd') && !has(ev, 'mount'));
  const alone = make(); alone.rider.mount = 'yeti'; run(alone, 4);
  assert.equal(g.rider.x, alone.rider.x, 'Gefolge macht nicht schneller');
  g = make({ mounts: [herd()], rocks: [{ x: 1000, y: 320, size: 1, hit: false }] }); run(g, 5);
  assert.ok(g.stats.marmots === 1 && !g.rider.herd, 'nach dem Sturz ist das Gefolge weg');
  g = make({ mounts: [{ ...herd(), kind: 'snowmobile' }] }); g.rider.mount = 'marmot'; run(g, 4);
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
