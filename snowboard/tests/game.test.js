import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../js/maps.js';
import { TRICKS, swipe } from '../js/tricks.js';
import { Game, UNITS_PER_M, powerAt } from '../js/game.js';
import { botControl, runBot } from './bot.js';

const DT = 1 / 120;

/** Gerader Hang ohne Hindernisse, in den Tests einzelne Dinge gesetzt werden. */
function slopeWorld(extra = {}) {
  const w = {
    rocks: [], rails: [], coins: [], mounts: [], gaps: [], decor: [], vents: [], shows: [], obelisks: [], decks: [], leaps: [], floors: [], towers: [], huts: [], plunges: [], banks: [],
    lakeAt() { return null; },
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
  const g = make(); run(g, 2); g.rider.mount = 'snowmobile'; launch(g);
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

const herd = (x = 700) => ({ x, y: x * 0.32, kind: 'duck', taken: false });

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
  const g = make({ rocks: [{ x: 900, y: 288, size: 1, hit: false }] });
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
  g = make({ mounts: [herd()], rocks: [{ x: 1000, y: 320, size: 1, hit: false }] }); run(g, 5);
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
  const g = hero('rakete', { rocks: [{ x: 1000, y: 320, size: 1, hit: false }] }), plain = make();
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
  const g = hero('bruell', { rocks: [{ x: 900, y: 288, size: 1, hit: false }, { x: 4000, y: 1280, size: 1, hit: false }] });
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
  const g = hero('schirm', { rocks: [{ x: 1500, y: 480, size: 1, hit: false }], rails: [{ x0: 1700, y0: 500, x1: 2100, y1: 628 }] });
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
  g.world.rocks = [0, 1].map(i => ({ x: 0, y: 0, size: 1, hit: false, i }));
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
  g.world.coins = [{ x: g.rider.x + 30, y: (g.rider.x + 30) * 0.32 - 26, taken: false }]; run(g, 0.2);
  assert.equal(g.stats.coins, 1); assert.ok(g.charge > c1 + 0.01);
});

test('Rakete und Gleitschirm ziehen Münzen an', () => {
  for (const kind of ['rakete', 'schirm']) {
    const g = hero(kind); run(g, 1); g.usePower(); run(g, 1);
    g.world.coins = [0, 1, 2].map(i => { const x = g.rider.x + 150 + i * 40; return { x, y: x * 0.32 - (kind === 'rakete' ? 130 : 24), taken: false }; });
    run(g, 1.2); assert.equal(g.stats.coins, 3, kind);
  }
});

test('Eiszauber: Die Lawine steht still, Felsen werden zu Münzen, danach liegt sie weit zurück', () => {
  const f = hero('eis', { rocks: [700, 900, 1100].map(x => ({ x, y: x * 0.32, size: 1, hit: false })) }); run(f, 0.4); f.avalanche.x = f.rider.x - 300; f.usePower(); run(f, 0.1); const at = f.avalanche.x; const ev = run(f, 2.5); assert.ok(f.avalanche.x - at < 5); assert.ok(f.world.rocks.every(k => k.hit) && has(ev, 'frost') && !has(ev, 'crash')); assert.ok(f.rider.speed > 700, `${f.rider.speed}`);
  f.avalanche.x = f.rider.x - 200; const end = run(f, 6); assert.ok(has(end, 'thaw') && f.rider.x - f.avalanche.x > 1000);
  const a = hero('eis'), b = hero('eis'); a.usePower(); for (const g of [a, b]) { g.stats.distance = 1000; g.avalanche.x = -300; g.rider.x = 0; run(g, 0.5); }
  assert.ok(a.avalanche.speed < b.avalanche.speed * 0.9);
});

test('„Jetzt!“ erscheint nur, wenn sich die Kraft lohnt', () => {
  const g = hero('bruell'); run(g, 1); assert.equal(g.goodMoment, false);
  g.avalanche.x = g.rider.x - 300; assert.equal(g.goodMoment, true);
  g.charge = 0.5; assert.equal(g.goodMoment, false);
  const o = hero('schirm', { rocks: [{ x: 700, y: 224, size: 1, hit: false }] }); o.rider.x = 400; assert.equal(o.goodMoment, true);
});

test('Flips aus der Superkraft selbst laden die nächste nicht gleich wieder auf', () => {
  const g = hero('schirm'); run(g, 1); g.usePower(); run(g, 0.3); g.press(); run(g, 9, x => x.rider.state === 'ground'); g.release();
  assert.ok(g.stats.flips >= 4 && g.charge < 0.1, `${g.charge}`);
  run(g, 1); assert.ok(g.charge > 0);
});

test('Erkämpfter Vorsprung hält nach der Superkraft eine Weile, aber nicht ewig', () => {
  const lead = (use, s) => { const g = hero('rakete'); g.stats.distance = 2000; run(g, 1); if (use) g.usePower(); g.active = null; g.rider.x = g.avalanche.x + 1700; const v = g.rider; run(g, s); return v.x - g.avalanche.x; };
  assert.ok(lead(true, 3) > lead(false, 3) + 300, `${lead(true, 3)} ${lead(false, 3)}`);
  const g = hero('rakete'); run(g, 1); g.usePower(); run(g, 40); assert.equal(g.slack, 1000);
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

const drone = (x = 700) => ({ x, y: x * 0.32 - 135, kind: 'glider', taken: false });
const inGlider = (extra = {}) => { const g = make(extra); run(g, 1); g.world.mounts = [drone(g.rider.x + 150)]; g.press(); g.release(); run(g, 1.5, x => x.rider.mount); assert.equal(g.rider.mount, 'glider'); return g; };

test('In den Glider springt man hinein, unten durchfahren geht vorbei', () => {
  const g = make({ mounts: [drone()] }); run(g, 4);
  assert.equal(g.rider.mount, null);
  const h = inGlider();
  assert.equal(h.stats.flights, 1); assert.equal(h.stats.mounts, 0);
});

test('Glider: Halten steigt, Loslassen sinkt, er bleibt immer zwischen Boden und Bildrand', () => {
  const g = inGlider(), alt = () => g.line(g.rider.x).y - g.rider.y;
  g.press(); run(g, 1.5); const high = alt(); assert.ok(high > 220 && high < 640, `${high}`);
  g.release(); run(g, 2.2); const low = alt(); assert.ok(low < high - 120 && low > 40, `${low}`);
  assert.equal(g.rider.mount, 'glider'); assert.equal(g.stats.flips, 0);
});

test('Glider: Wiederholtes Tippen steigt schneller als Halten, aber nicht aus dem Bild', () => {
  const alt = g => g.line(g.rider.x).y - g.rider.y, hold = inGlider(), tap = inGlider(), idle = inGlider();
  hold.press(); run(hold, 1.2); run(idle, 1.2);
  for (let i = 0; i < 5; i++) { tap.press(); run(tap, 0.08); tap.release(); run(tap, 0.16); }
  assert.ok(alt(tap) > alt(hold) + 60 && alt(hold) > alt(idle) + 60, `${alt(tap)} ${alt(hold)} ${alt(idle)}`);
  for (let i = 0; i < 16; i++) { tap.press(); run(tap, 0.08); tap.release(); run(tap, 0.12); }
  assert.ok(alt(tap) > 520 && alt(tap) < 700, `${alt(tap)}`);
});

test('Der Glider trägt über Abgründe und Felsen, zieht der Lawine davon und setzt über Schnee ab', () => {
  const g = inGlider(), x = g.rider.x;
  g.stats.distance = 3000; g.avalanche.x = x - 500;
  g.world.rocks = [{ x: x + 900, y: (x + 900) * 0.32, size: 1, hit: false }];
  g.world.gaps = [{ x0: x + 1500, x1: x + 1800, y0: (x + 1500) * 0.32, y1: (x + 1800) * 0.32, counted: false }, { x0: x + 5000, x1: x + 5400, y0: (x + 5000) * 0.32, y1: (x + 5400) * 0.32, counted: false }];
  const ev = run(g, 26, y => !y.rider.mount && y.rider.state === 'ground');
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
    const g = new Game({ seed, power: ['schirm', 'mond', 'rakete', 'eis', 'werfer'][seed % 5] }); let since = 0;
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
  const rocks = [900, 1500, 2100, 2700].map(x => ({ x, y: x * 0.32, size: 1, hit: false }));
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

test('Rocket Launcher räumt auch Schneemänner und Zäune weg, Hinweisschilder nicht', () => {
  const decor = ['snowman', 'fence', 'warning'].map((kind, i) => ({ x: 900 + i * 200, y: (900 + i * 200) * 0.32, kind, size: 1 }));
  const g = hero('werfer', { decor }); g.rider.x = 500; g.rider.y = 160; g.avalanche.x = -400; g.usePower(); run(g, 4);
  assert.deepEqual(decor.map(d => !!d.hit), [true, true, false]); assert.equal(g.stats.smashed, 0);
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
  g.world.mounts = [{ x: g.rider.x + 10, y: g.rider.y - 26, kind: 'glider', taken: false }]; run(g, 0.1);
  assert.equal(g.rider.mount, 'glider'); assert.equal(g.stats.flips, 1); assert.equal(g.stats.bestFlip, 1);
});

test('Nach dem Absprung vom Glider wartet kein Abgrund', () => {
  for (let at = 5200; at < 11000; at += 400) {
    const g = inGlider(), x = g.rider.x;
    g.world.gaps = [{ x0: x + at, x1: x + at + 400, y0: (x + at) * 0.32, y1: (x + at + 400) * 0.32, counted: false }];
    const ev = run(g, 26, y => !y.rider.mount && y.rider.state === 'ground');
    assert.ok(has(ev, 'gliderEnd') && !has(ev, 'dismount'), `Abgrund bei ${at}`);
  }
});

test('Wer vom Yeti in den Glider steigt, lässt ihn sichtbar zurück', () => {
  const g = make(); run(g, 1); g.rider.mount = 'yeti'; g.world.mounts = [drone(g.rider.x + 150)]; g.press(); g.release();
  const ev = run(g, 1.5, y => y.rider.mount === 'glider');
  assert.equal(ev.find(e => e.type === 'mount').from, 'yeti');
});

const vent = x => ({ x, y: x * 0.32 });
test('Ein Geysir schleudert hoch, ohne Tippen und genug für zwei Backflips', () => {
  const g = make({ vents: [vent(600)] }); let top = 0;
  const ev = run(g, 6, y => { if (y.rider.state === 'air') top = Math.max(top, y.line(y.rider.x).y - y.rider.y); return y.stats.distance * 25 > 640 && y.rider.state === 'ground'; });
  assert.ok(has(ev, 'geyser')); assert.ok(top > 380 && top < 480, `${top}`); assert.equal(g.stats.crashes, 0);
  const f = make({ vents: [vent(600)] }); run(f, 6, y => y.rider.airTime > 0.05 && y.rider.x > 600);
  f.press(); run(f, 1.7, y => y.rider.flips >= 2 || y.rider.state !== 'air'); f.release();
  assert.ok(f.rider.flips >= 2, `${f.rider.flips}`);
});

test('Auch flach darüber springen löst den Geysir aus, hoch darüber fliegen nicht', () => {
  const g = make({ vents: [vent(600)] }); g.rider.x = 560; g.rider.y = 560 * 0.32 - 40; g.rider.state = 'air'; g.rider.vx = 500; g.rider.vy = 160;
  assert.ok(has(run(g, 0.3), 'geyser'));
  const h = make({ vents: [vent(600)] }); h.rider.x = 560; h.rider.y = 560 * 0.32 - 220; h.rider.state = 'air'; h.rider.vx = 500; h.rider.vy = 160;
  assert.ok(!has(run(h, 0.15), 'geyser'));
});

test('Bots fahren auf jeder Map weit, mit jeder Superkraft und ohne hängen zu bleiben', () => {
  const powers = ['rakete', 'eis', 'bruell', 'schirm', 'mond', 'werfer'];
  for (const { id } of MAPS) {
    let sum = 0, geysers = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = new Game({ seed, map: id, power: powers[seed % 6] });
      for (let i = 0; i < 60 * 120 && !g.over; i++) {
        if (g.goodMoment) g.usePower();
        botControl(g); g.step(DT); geysers += g.drainEvents().filter(e => e.type === 'geyser').length;
        assert.ok(Number.isFinite(g.rider.x + g.rider.y) && g.rider.speed >= 0);
      }
      sum += g.stats.distance;
    }
    assert.ok(sum / 12 > 900, `${id}: ${sum / 12}`);
    assert.equal(geysers > 5, id === 'vulkan', `${id}: ${geysers}`);
  }
});

test('Höhere Stufe: Superkraft wirkt länger und lädt schneller', () => {
  const run = level => { const g = new Game({ seed: 1, power: 'rakete', level }); g.charge = 0; g.gain(100); const c = g.charge; g.charge = 1; g.usePower(); return [c, g.active.left]; };
  const [c1, t1] = run(1), [c5, t5] = run(5);
  assert.ok(Math.abs(t1 - 3.5) < 1e-9 && t5 > t1 * 1.4 && c5 > c1 * 1.3, `${[c1, t1, c5, t5]}`);
});

const ALL = TRICKS.map(t => t.id), railWorld = { rails: [{ x0: 400, y0: 400 * 0.32 - 50, x1: 2400, y1: 2400 * 0.32 - 50 }] };
const onRail = tricks => { const g = make(railWorld); g.tricks = tricks; g.rider.x = 380; g.rider.y = 380 * 0.32 - 90; g.rider.vx = 500; g.rider.state = 'air'; g.rider.vy = 100; run(g, 2, x => x.rider.state === 'grind'); assert.equal(g.rider.state, 'grind'); return g; };

test('Wischen in der Luft: gekaufter Trick bringt nach der Landung Boost, Münzen und Punkte', () => {
  for (const t of TRICKS.filter(x => x.dir !== 'rail' && !x.twice)) {
    const g = make(); g.tricks = ALL; run(g, 1); launch(g, -500); const coins = g.stats.coins, points = g.trickPoints;
    assert.ok(g.stunt(t.dir), t.id); assert.ok(!g.stunt(t.dir), 'nicht zwei zugleich');
    let ev = run(g, t.time + 0.05); assert.equal(g.stats.coins, coins, 'noch nicht gelandet');
    ev = run(g, 3, x => x.rider.state === 'ground');
    assert.ok(!has(ev, 'crash') && has(ev, 'stunt'), t.id); assert.equal(g.stats.coins, coins + t.coins); assert.ok(g.trickPoints >= points + t.points && g.boost > 0.3);
  }
});

test('Ohne Kauf, am Boden, auf dem Reittier und unter dem Schirm gibt es keinen Trick', () => {
  const g = make(); run(g, 1); launch(g); assert.ok(!g.stunt('down'));
  g.tricks = ALL; g.rider.mount = 'yeti'; assert.ok(!g.stunt('down')); g.rider.mount = null;
  g.active = { kind: 'schirm', left: 3 }; assert.ok(!g.stunt('down')); g.active = null;
  g.rider.state = 'ground'; assert.ok(!g.stunt('down')); assert.ok(!g.rider.stunt);
});

test('Mitten im Trick gelandet heißt gestürzt, ohne Belohnung', () => {
  const g = make(); g.tricks = ALL; run(g, 1); launch(g, 250); const coins = g.stats.coins; g.rider.y -= 30; g.stunt('up');
  const ev = run(g, 0.5); assert.ok(has(ev, 'crash') && !has(ev, 'stunt')); assert.equal(g.stats.coins, coins); assert.ok(!g.rider.stunt && !g.rider.done.length);
});

test('Mehrere Tricks in einem Sprung; derselbe zweimal hintereinander bringt nur halbe Münzen', () => {
  const g = make(); g.tricks = ALL; run(g, 1); launch(g, -1150); const coins = g.stats.coins;
  for (const d of ['down', 'down', 'right']) { assert.ok(g.stunt(d)); run(g, 0.62); }
  run(g, 3, x => x.rider.state === 'ground');
  assert.equal(g.stats.coins - coins, 3 + 2 + 5); assert.equal(g.stats.stunts, 3);
});

test('Wischen nimmt die von der Berührung begonnene Drehung zurück', () => {
  const g = make(); g.tricks = ALL; run(g, 1); launch(g, -700); const angle = g.rider.angle;
  g.press(); run(g, 0.08); assert.ok(Math.abs(g.rider.angle - angle) > 0.05); g.stunt('right');
  assert.ok(Math.abs(g.rider.angle - angle) < 1e-9 && !g.holding);
  const ev = run(g, 3, x => x.rider.state === 'ground'); assert.ok(!has(ev, 'crash')); assert.equal(g.stats.flips, 0);
});

test('Schiene: Wischen dreht, Tippen springt weiterhin, auch beim Halten', () => {
  let g = onRail(ALL), coins = g.stats.coins; g.press(); run(g, 0.05); assert.ok(g.stunt('left')); g.release();
  let ev = run(g, 0.6); assert.ok(has(ev, 'stunt') && g.rider.state === 'grind'); assert.equal(g.stats.coins, coins + 5);
  g = onRail(ALL); g.press(); run(g, 0.03); g.release(); assert.equal(g.rider.state, 'air');
  g = onRail(ALL); g.press(); run(g, 0.13); assert.equal(g.rider.state, 'air');
  g = onRail([]); g.press(); assert.equal(g.rider.state, 'air', 'ohne den Trick springt er sofort');
});

test('Wischrichtungen', () => {
  assert.deepEqual([[40, 5], [-40, 5], [3, 40], [3, -40], [10, 10]].map(d => swipe(...d)), ['right', 'left', 'down', 'up', null]);
});

const stage = (kind, extra) => { const g = make({ shows: [{ x: 900, y: 900 * 0.32 - 62, x0: 1500, x1: 3500, kind, taken: false, used: false, begun: false, done: false }], ...extra }); g.ability = kind; g.strength = powerAt(kind); g.charge = 0; return g; };

test('Paradestrecke: Symbol lädt voll, mit Superkraft geschafft gibt es Münzen und Boost', () => {
  const g = stage('mond'); let ev = run(g, 6, x => x.rider.x > 1000); assert.ok(has(ev, 'showStart')); assert.equal(g.charge, 1);
  const coins = g.stats.coins; assert.ok(g.usePower()); ev = run(g, 12, x => x.rider.x > 3600);
  assert.ok(has(ev, 'showDone')); assert.equal(g.stats.coins, coins + 25); assert.equal(g.stats.shows, 1);
});

test('Paradestrecke ohne Superkraft oder mit Sturz bringt keinen Bonus', () => {
  let g = stage('eis'), ev = run(g, 14, x => x.rider.x > 3600); assert.ok(has(ev, 'showStart') && !has(ev, 'showDone'));
  g = stage('eis'); run(g, 6, x => x.rider.x > 1000); g.usePower(); g.active = null; g.rider.invuln = 0; g.bail(); ev = run(g, 14, x => x.rider.x > 3600); assert.ok(!has(ev, 'showDone'));
});

test('Brüller: Auf seiner Paradestrecke holt die Lawine auf, der Brüller wirft sie zurück', () => {
  const g = stage('bruell'); g.avalanche.x = -1000; const ev = run(g, 10, x => x.rider.x > 1510); assert.ok(has(ev, 'surge'));
  assert.ok(g.rider.x - g.avalanche.x < 640); assert.ok(g.goodMoment); g.usePower(); assert.ok(g.rider.x - g.avalanche.x > 900);
});

/** Echte Strecke bis kurz vor den geheimen Eingang. */
function atSecret(id, find) {
  for (let seed = 1; seed < 60; seed++) {
    const g = new Game({ seed, map: id, tricks: ALL }), w = g.world; if (w.nextSecretX === Infinity) continue;
    w.ensure(w.nextSecretX + 9000); const o = find(w); if (!o) continue;
    const x = (o.x0 ?? o.x) - 300; Object.assign(g.rider, { x, y: w.groundAt(x), speed: 520, vx: 500, state: 'ground', mount: null }); g.avalanche.x = x - 900; w.rocks = w.rocks.filter(k => k.x < x || k.x > x + 1500); w.mounts = [];
    return { g, o };
  }
  assert.fail('kein Eingang gefunden');
}
const through = (g, id) => {
  assert.equal(g.hidden?.kind, id); const outer = g.hidden.outer, x = g.rider.x, coins = g.stats.coins, ev = run(g, 25, y => !y.hidden);
  assert.ok(has(ev, 'secretEnd') && !has(ev, 'crash') && !g.over, id); assert.equal(g.world, outer); assert.ok(g.rider.x - x > 5000); const gate = outer.mouths.at(-1); assert.equal(gate.kind, id); assert.ok(Math.abs(g.rider.x - gate.x) < 60 && g.rider.state === 'ground', 'man fährt aus dem Tor heraus'); assert.ok(g.stats.coins > coins + 15, `${g.stats.coins - coins}`);
  assert.ok(g.rider.x - g.avalanche.x >= 850); const after = run(g, 1.2); assert.ok(!g.over && !has(after, 'crash'), `${id}: sicher zurück`); assert.equal(g.stats.secrets, 1);
};

test('Schneeberg: In den glitzernden Abgrund fallen führt in die Kristallhöhle, in andere nicht', () => {
  const { g } = atSecret('berg', w => w.gaps.find(x => x.secret)); run(g, 4, x => x.hidden || x.over); through(g, 'berg');
  const h = make({ gaps: [{ x0: 700, y0: 224, x1: 1000, y1: 320, counted: false }] }); run(h, 5); assert.ok(h.over && !h.hidden);
});

test('Vulkan: Der blaue Geysir führt nur mit Backflip in den Drachenhort', () => {
  let { g } = atSecret('vulkan', w => w.vents.find(x => x.secret)); run(g, 2, x => x.rider.blue); assert.ok(g.rider.blue); g.press(); run(g, 2, x => x.hidden); g.release(); through(g, 'vulkan');
  ({ g } = atSecret('vulkan', w => w.vents.find(x => x.secret))); run(g, 4); assert.ok(!g.hidden);
});

test('Wüste: Trick über dem Obelisken gelandet öffnet das Pharaonengrab, ohne Trick nicht', () => {
  let { g, o } = atSecret('wueste', w => w.obelisks[0]); run(g, 3, x => x.rider.x > o.x - 190); g.press(); g.release(); assert.ok(g.stunt('down')); run(g, 3, x => x.hidden); through(g, 'wueste');
  ({ g, o } = atSecret('wueste', w => w.obelisks[0])); run(g, 3, x => x.rider.x > o.x - 190); g.press(); g.release(); run(g, 3); assert.ok(!g.hidden);
});

test('Neonstadt: Am Ende der goldenen Schiene abspringen führt in die Spielhalle, zu früh nicht', () => {
  const ride = at => { const { g, o } = atSecret('stadt', w => w.rails.find(x => x.secret)); g.tricks = []; Object.assign(g.rider, { x: o.x0 + 10, y: o.y0 - 30, state: 'air', vy: 150, vx: 500 }); run(g, 1, x => x.rider.state === 'grind'); assert.equal(g.rider.state, 'grind'); run(g, 4, x => x.rider.x > o.x0 + at); g.press(); g.release(); run(g, 1, x => x.hidden); return g; };
  through(ride(580), 'stadt'); assert.ok(!ride(250).hidden);
});

/** Stellt den Fahrer kurz vor das erste Ding einer Liste. */
function before(kind, map, seed, back, speed = 520) {
  const g = new Game({ seed, map }), w = g.world; let x = 0; while (!w[kind].length) w.ensure(x += 2000);
  const list = () => w[kind].filter(l => !l.cloud); while (!list().length) w.ensure(x += 2000);
  const o = list()[0], at = (o.x0 ?? o.x) - back;
  Object.assign(g.rider, { x: at, y: w.groundAt(at), state: 'ground', speed, vx: speed, vy: 0 }); g.avalanche.x = at - 900;
  return { g, o };
}

test('Zweite Ebene: Wer über die brüchige Stelle fährt, bricht ein und kommt überall wieder nach oben', () => {
  for (const { id } of MAPS) for (let seed = 1; seed <= 6; seed++) {
    const { g, o } = before('decks', id, seed, 100), at = `${id} ${seed}`;
    const ev = run(g, 25, y => has(y.events, 'climbOut') || (y.stats.caves && !y.above));
    assert.ok(ev.findIndex(e => e.type === 'crack') < ev.findIndex(e => e.type === 'breakIn'), at);
    assert.equal(g.stats.caves, 1, at); assert.ok(!g.over && g.above === null, `${at}: ${g.overReason}`);
    assert.ok(Math.abs(g.rider.x - (o.lift || o.x1)) < 40, at);
    if (!o.lift) assert.ok(Math.abs(g.rider.y - g.world.groundAt(g.rider.x)) < 12 || g.rider.state === 'air', `${at}: springt am Ausgang`);
    run(g, 0.9, y => { if (!y.rider.ghost) assert.ok(y.rider.y <= y.line(y.rider.x).y + 1 && y.line(y.rider.x).y - y.rider.y < (o.lift ? 700 : 190), `${at}: ${y.line(y.rider.x).y - y.rider.y}`); }); assert.ok(!g.over, at);
  }
});

test('Zweite Ebene: Drüberspringen hält einen oben', () => {
  for (const { id } of MAPS) {
    const { g, o } = before('decks', id, 2, 100);
    run(g, 9, y => { if (y.rider.state === 'ground' && o.thin.some(t => t.x0 - y.rider.x > 0 && t.x0 - y.rider.x < 60)) { y.press(); y.release(); } return y.rider.x > o.lake + 100; });
    assert.equal(g.stats.caves, 0, id); assert.ok(g.rider.x > o.lake, id);
  }
});

test('Unten erreicht einen die Lawine nicht, und die Decke hält Sprünge auf', () => {
  const { g, o } = before('decks', 'berg', 3, 100); run(g, 4, y => y.above);
  g.avalanche.x = g.rider.x + 500; run(g, 1.4); assert.ok(!g.over && g.above);
  g.rider.state = 'air'; g.rider.vy = -1500; run(g, 0.4);
  assert.ok(g.rider.y >= o.below.roofAt(g.rider.x), 'nicht durch die Decke');
});

test('Große Schlucht: Die Rampe trägt jeden hinüber, langsam, schnell oder gestürzt', () => {
  for (const { id } of MAPS) for (const [speed, state] of [[240, 'ground'], [520, 'ground'], [1000, 'ground'], [400, 'crash']]) for (let seed = 1; seed <= 4; seed++) {
    const { g, o } = before('leaps', id, seed, 90, speed); g.rider.state = state; g.rider.crashTime = state === 'crash' ? 1.2 : 0; g.stats.distance = 1500;
    const gap = g.world.gaps.find(k => k.x0 >= o.x), t0 = g.time; let from = 0;
    const ev = run(g, 6, y => { if (!from && y.rider.x > o.x) from = y.time; return y.rider.x > gap.x1 && y.rider.state !== 'air'; });
    assert.ok(has(ev, 'leap') && !g.over && g.rider.x > gap.x1, `${id} ${seed} ${speed} ${state}`);
    assert.ok(g.time - from > 1.3, `${id}: nur ${(g.time - from).toFixed(2)} s in der Luft`);
  }
});

test('Hochweg: Mit Springen kommt man hinauf und bis ans Ende, ohne bleibt man auf der Piste', () => {
  for (const { id } of MAPS) for (let seed = 1; seed <= 3; seed++) {
    const { g, o } = before('towers', id, seed, 120), at = `${id} ${seed}`;
    const ev = run(g, 14, y => { const r = y.rider, f = r.floor; if (r.state === 'ground' && ((!f && o.x0 > r.x && o.x0 - r.x < 25) || (f && f.x1 - r.x < 40))) { y.press(); y.release(); } return o.done; });
    assert.ok(has(ev, 'towerUp') && has(ev, 'towerDone') && !has(ev, 'crash'), at); assert.equal(g.stats.towers, 1);
    run(g, 2.5); assert.ok(g.rider.floor === null && !g.over, at);
    const low = before('towers', id, seed, 120); const e2 = run(low.g, 3); assert.ok(!has(e2, 'towerUp') && low.g.rider.x > low.o.x0, at);
  }
});

test('Hochweg: Wer danebentritt oder stürzt, landet auf der Piste und fährt weiter', () => {
  const { g, o } = before('towers', 'berg', 2, 120);
  run(g, 5, y => { if (y.rider.state === 'ground' && !y.rider.floor && o.x0 - y.rider.x > 0 && o.x0 - y.rider.x < 25) { y.press(); y.release(); } return y.rider.floor; });
  assert.ok(g.rider.floor); run(g, 4, y => y.rider.state === 'ground' && !y.rider.floor); assert.ok(!g.rider.floor && !g.over && g.rider.y === g.world.groundAt(g.rider.x));
  const h = before('towers', 'berg', 2, 120); run(h.g, 5, y => { if (y.rider.state === 'ground' && !y.rider.floor && h.o.x0 - y.rider.x > 0 && h.o.x0 - y.rider.x < 25) { y.press(); y.release(); } return y.rider.floor; });
  h.g.bail(); run(h.g, 5, y => y.rider.state === 'ground'); assert.equal(h.g.rider.state, 'ground'); assert.ok(!h.g.over);
});

test('Raketenhütte: Durchfahren setzt einen für fünf Sekunden in den Raketenschlitten', () => {
  for (const { id } of MAPS) for (const state of ['ground', 'crash']) {
    const { g } = before('huts', id, 2, 200); g.rider.state = state; g.rider.crashTime = state === 'crash' ? 1 : 0;
    run(g, 3, y => y.rider.mount === 'racer'); assert.equal(g.rider.mount, 'racer', id); const x = g.rider.x, t = g.time;
    const ev = run(g, 7, y => !y.rider.mount); assert.ok(g.time - t > 4.8 && g.time - t < 5.2);
    assert.ok(g.rider.x - x > 4300, `${id}: ${g.rider.x - x}`); assert.ok(has(ev, 'raceEnd') && has(ev, 'smash') && !has(ev, 'crash') && !g.over, id);
    run(g, 2); assert.ok(!g.over && g.stats.crashes === 0, id);
  }
});

test('Tiefer Fall: rund fünf Sekunden abwärts, immer heil unten, mit jeder Kraft und jedem Reittier', () => {
  for (const { id } of MAPS) for (const how of ['ground', 'crash', 'flip', 'yeti', 'schirm', 'mond', 'jump']) {
    const { g, o } = before('plunges', id, 3, 100); const r = g.rider;
    if (how === 'crash') { r.state = 'crash'; r.crashTime = 1.2; }
    if (how === 'yeti') r.mount = 'yeti';
    if (['schirm', 'mond'].includes(how)) { g.ability = how; g.strength = powerAt(how); g.charge = 1; g.usePower(); }
    if (how === 'jump') { g.press(); g.release(); }
    run(g, 4, y => y.rider.plunge); assert.ok(g.rider.plunge, `${id} ${how}`); const t = g.time; if (how === 'flip') g.press();
    const ev = run(g, 10, y => !y.rider.plunge); assert.ok(g.time - t > 4 && g.time - t < 7.6, `${id} ${how}: ${g.time - t}`);
    assert.ok(has(ev, 'plungeEnd') && !g.over && g.rider.y - o.y > 4000, `${id} ${how}`);
    g.release(); run(g, 1.5); assert.ok(!g.over && (['schirm', 'mond'].includes(how) || g.stats.crashes === 0), `${id} ${how} danach`);
  }
});

test('Begleiter: jeder hilft auf seine Art, ohne ihn bleibt alles beim Alten', () => {
  const withPet = (pet, extra, more = {}) => { const g = new Game({ seed: 1, world: slopeWorld(extra), pet, ...more }); g.avalanche.x = -1000; return g; };
  // Pinguin: Münzen knapp über dem Kopf
  const coins = () => ({ coins: Array.from({ length: 5 }, (_, i) => ({ x: 400 + i * 300, y: (400 + i * 300) * 0.32 - 130, taken: false })) });
  let g = withPet(null, coins()); run(g, 5); const alone = g.stats.coins; g = withPet('pinguin', coins()); run(g, 5); assert.equal(alone, 0); assert.equal(g.stats.coins, 5);
  // Eule: lädt schneller
  const a = withPet(null, {}, { power: 'eis' }), b = withPet('eule', {}, { power: 'eis' }); a.charge = b.charge = 0; a.gain(200); b.gain(200); assert.ok(Math.abs(b.charge / a.charge - 1.25) < 0.001);
  // Husky: schneller auf den Beinen
  const down = pet => { const h = withPet(pet); run(h, 1); h.bail(); const t = h.time; run(h, 4, y => y.rider.state === 'ground'); return h.time - t; };
  assert.ok(down('husky') < down(null) * 0.6);
  // Drache: verbrennt den ersten Fels, der zweite kommt zu früh
  const rocks = () => ({ rocks: [700, 1500].map(x => ({ x, y: x * 0.32, size: 1, hit: false })) });
  g = withPet('drache', rocks()); const ev = run(g, 6); assert.ok(g.stats.smashed === 1 && has(ev, 'petHelp') && g.stats.crashes === 1);
  // Rentier: rettet einmal
  const gap = x => ({ x0: x, x1: x + 400, y0: x * 0.32, y1: (x + 400) * 0.32, counted: false });
  g = withPet('rentier', { gaps: [gap(500), gap(3000)] }); const e2 = run(g, 12); assert.ok(has(e2, 'dismount') && g.petSaved && g.over && g.overReason === 'gap' && g.rider.x > 2900, `${g.rider.x}`);
});

test('Freeride: keine Lawine, kein Aus, nach Ablauf der Zeit ist Schluss, sobald man steht', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const g = new Game({ seed, power: 'eis', tricks: TRICKS.map(t => t.id), free: { time: 120 } }), at = `${seed}`;
    runBot(g, 130); assert.equal(g.overReason, 'time', at); assert.ok(g.time >= 120 && g.time < 124.1, `${at}: ${g.time}`);
    assert.notEqual(g.rider.state, 'dead'); assert.equal(g.score, g.trickPoints); assert.ok(g.stats.flips > 10, `${at}: ${g.stats.flips}`);
    assert.equal(g.stats.smashed + g.stats.mounts + g.stats.caves + g.stats.sleds, 0, at);
  }
  const e = new Game({ seed: 2, free: { time: Infinity } }); runBot(e, 200); assert.ok(!e.over && e.time > 199);
});

test('Freeride: Abwechslung lohnt sich, Kombis bringen extra', () => {
  const f = () => { const g = new Game({ seed: 1, world: slopeWorld(), free: { time: 120 }, tricks: TRICKS.map(t => t.id) }); run(g, 1); return g; };
  const same = f(), mix = f(); for (let i = 0; i < 4; i++) { same.mult = mix.mult = 1; same.trick('Backflip', 200); mix.trick(`T${i}`, 200); }
  assert.ok(mix.trickPoints > same.trickPoints * 1.7, `${mix.trickPoints} ${same.trickPoints}`);
  const g = f(); launch(g, -700); g.stunt('down'); run(g, 0.55); g.stunt('right'); const ev = run(g, 3, y => y.rider.state === 'ground');
  assert.equal(g.stats.combos, 1); assert.ok(ev.some(e => e.type === 'trick' && e.name === '2er-Kombi'));
  const h = f(); h.world.gaps.push({ x0: h.rider.x + 60, x1: h.rider.x + 460, y0: (h.rider.x + 60) * 0.32, y1: (h.rider.x + 460) * 0.32, counted: false }); h.mult = 4; h.comboTime = 9; run(h, 4); assert.ok(!h.over && h.mult === 1);
});

test('Freeride: jede Schanze wirft gleich weit, egal wann man tippt; reichlich Luft für Kombis', () => {
  const ride = lead => {
    const times = [], share = []; let jumps = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const g = new Game({ seed, free: { time: 120 } }); let from = null, air = 0; const used = new Set();
      for (let i = 0; i < 120 * 120; i++) {
        const r = g.rider, k = g.world.kickers.find(q => q.x1 > r.x);
        if (lead && k && r.state === 'ground' && k.x1 - r.x < lead && !used.has(k)) { used.add(k); g.press(); g.release(); }
        g.step(DT); g.drainEvents();
        if (g.rider.state === 'air') { from ??= g.time; air += DT; } else if (from !== null) { if (g.time - from > 1) { times.push(g.time - from); jumps++; } from = null; }
      }
      share.push(air / 120);
    }
    return { mid: times.sort((a, b) => a - b)[times.length >> 1], jumps: jumps / 5, share: Math.min(...share) };
  };
  for (const lead of [0, 15, 90, 180]) { const o = ride(lead), at = `${lead}: ${JSON.stringify(o)}`; assert.ok(o.mid > 2.2, at); assert.ok(o.jumps >= 20, at); assert.ok(o.share > 0.5, at); }
});

test('Ein zu früher zweiter Wisch wird vorgemerkt, ein langer Wisch zählt nur einmal', () => {
  const f = () => { const g = new Game({ seed: 1, world: slopeWorld(), free: { time: 120 }, tricks: TRICKS.map(t => t.id) }); run(g, 1); launch(g, -900); return g; };
  let g = f(); g.press(); g.stunt('down'); run(g, 0.1); assert.equal(g.stunt('right'), false); // derselbe Finger
  g.release(); g.press(); assert.ok(g.stunt('right')); run(g, 0.6); assert.equal(g.rider.stunt?.id, 'dreher');
  g = f(); g.press(); g.stunt('down'); g.release(); run(g, 0.1); g.press(); g.stunt('right'); g.rider.vy = 900; g.rider.y = g.world.groundAt(g.rider.x) - 60 - 900 * 0.31; g.rider.vx = 0;
  run(g, 0.31); assert.notEqual(g.rider.stunt?.id, 'dreher'); // zu nah am Boden: lieber gar nicht
});

test('Steilhang: ein Sprung an der Kuppe trägt rund drei Sekunden, danach gilt wieder normale Schwerkraft', () => {
  for (const map of ['berg', 'vulkan', 'wueste', 'stadt', 'rummel']) {
    const g = new Game({ seed: 3, map }); while (!g.world.hangs.length) g.world.ensure(g.world.endX + 500);
    const h = g.world.hangs[0], r = g.rider, normal = g.gravity; Object.assign(r, { x: h.x0 + 70, state: 'ground', speed: 600, vx: 600, vy: 0 }); r.y = g.world.groundAt(r.x); g.avalanche.x = r.x - 900;
    g.press(); g.release(); g.step(DT); assert.ok(r.soar && g.gravity < normal, map);
    let t = 0; while (r.state === 'air' && t < 9) { g.step(DT); t += DT; }
    assert.ok(t > 2.4 && t < 4.6, `${map}: ${t}`); g.step(DT); assert.ok(!r.soar && g.gravity === normal);
  }
});

test('Hoher Flug: nur wer am Ende nach oben wischt, steigt über die Wolken, fällt ein paar Sekunden und landet heil', () => {
  const lazy = inGlider(), seen = []; let high = 0, asked = 0;
  assert.equal(lazy.stunt('up', true), false, 'mitten im Flug noch nicht');
  for (let i = 0; i < 16 * 120 && lazy.rider.mount === 'glider'; i++) { lazy.step(DT); seen.push(...lazy.drainEvents()); if (lazy.rider.sky) asked += DT; high = Math.max(high, lazy.line(lazy.rider.x).y - lazy.rider.y); }
  assert.ok(lazy.rider.mount === null && has(seen, 'skyAsk') && !has(seen, 'skyUp') && has(seen, 'gliderEnd')); assert.ok(high < 700, `${high}`); assert.ok(asked > 1.8);
  const ride = taps => {
    const g = inGlider(); let top = 0, up = 0; const ev = [];
    for (let i = 0; i < 26 * 120 && !ev.some(e => e.type === 'plungeEnd'); i++) {
      if (g.rider.sky) assert.ok(g.stunt('up', true));
      if (taps && g.rider.rise > 0 && i % 12 === 0) { g.press(); g.release(); }
      if (g.rider.mount === null && g.rider.plunge && !up) up = g.time; g.step(DT); ev.push(...g.drainEvents()); top = Math.max(top, g.line(g.rider.x).y - g.rider.y);
    }
    assert.ok(has(ev, 'skyUp') && has(ev, 'plungeEnd') && !g.over && g.stats.crashes === 0 && g.rider.x - g.avalanche.x > 700);
    return { top, fall: g.time - up };
  };
  const idle = ride(false), tap = ride(true);
  assert.ok(idle.fall > 3.5 && idle.fall < 8 && idle.top < 3400, `${idle.fall} ${idle.top}`); assert.ok(tap.top > idle.top + 500 && tap.fall > idle.fall + 1, `${tap.top} ${idle.top}`);
});

test('Luftkissen: mit den Enten trägt wiederholtes Tippen in der Luft, aber nicht für immer; ohne sie nicht', () => {
  const air = (mount, herd, taps) => {
    const g = make(); run(g, 1); Object.assign(g.rider, { mount, herd }); launch(g, -600); const from = g.time;
    for (let i = 0; i < 12 * 120 && g.rider.state === 'air'; i++) { if (taps && i % 36 === 20) g.press(); if (taps && i % 36 === 28) g.release(); g.step(DT); g.drainEvents(); }
    assert.equal(g.stats.crashes, 0); return g.time - from;
  };
  const plain = air('duck', true, false), duck = air('duck', true, true), alone = air(null, false, false);
  assert.ok(duck > plain * 1.8 && duck < 7, `${duck} ${plain}`); assert.ok(air('yeti', true, true) > plain * 1.8); assert.ok(Math.abs(plain - alone) < 0.3);
});

test('Sanfter Fall: hinunter langsamer als hinauf und nie zu schnell auf die Piste zu', () => {
  const g = make(); run(g, 1); launch(g, -1000); let most = 0; run(g, 8, y => { most = Math.max(most, y.rider.vy - 0.32 * y.rider.vx); return y.rider.state === 'ground'; });
  assert.ok(most < 500, `${most}`);
});

test('Landung nach einem weiten Flug zertrümmert Felsen, nach einem kurzen Hüpfer nicht', () => {
  const drop = vy => { const g = make(); run(g, 1); launch(g, vy); run(g, 9, y => y.rider.vy > 0 && y.line(y.rider.x).y - y.rider.y < 30 && y.rider.airTime > 0.3); const x = g.rider.x + 60; g.world.rocks = [{ x, y: x * 0.32, size: 1, hit: false }]; run(g, 0.6); return g.stats; };
  const far = drop(-900), hop = drop(-120);
  assert.ok(far.smashed === 1 && far.crashes === 0, JSON.stringify(far)); assert.ok(hop.smashed === 0 && hop.crashes === 1, JSON.stringify(hop));
});

test('Rettungssprung: einmal je Lauf rettet er vor der Lawine, danach ist Schluss', () => {
  for (const map of ['berg', 'vulkan', 'wueste', 'stadt', 'rummel']) for (let seed = 1; seed <= 4; seed++) {
    const g = new Game({ seed, map, rescue: true }); run(g, 2); g.rider.state = 'crash'; g.rider.crashTime = 1; g.avalanche.x = g.rider.x - 20; const x = g.rider.x;
    const ev = run(g, 5); assert.ok(has(ev, 'rescue') && !g.over, `${map} ${seed}: ${g.overReason}`); assert.ok(g.rider.x - x > 2200 && g.rider.x - g.avalanche.x > 900, `${g.rider.x - x} ${g.rider.x - g.avalanche.x}`);
    run(g, 4, y => !y.rider.loop); g.avalanche.x = g.rider.x - 10; run(g, 0.2); assert.equal(g.overReason, 'avalanche');
  }
  const none = new Game({ seed: 1 }); run(none, 2); none.avalanche.x = none.rider.x - 20; run(none, 0.2); assert.ok(none.over);
  assert.equal(new Game({ seed: 1, rescue: true, free: { time: 120 } }).rescue, false);
});

test('Start-Items: Rakete schiebt an, Magnet zieht Münzen, jedes nur einmal', () => {
  const a = new Game({ seed: 2 }), b = new Game({ seed: 2 }); assert.ok(b.startItem('startrakete') && !b.startItem('startrakete')); run(a, 3); run(b, 3); assert.ok(b.rider.x > a.rider.x + 500);
  const m = make({ coins: [{ x: 700, y: 700 * 0.32 - 180, taken: false }] }); assert.ok(m.startItem('magnet') && !m.startItem('magnet')); run(m, 3); assert.equal(m.stats.coins, 1);
  assert.ok(!m.startItem('quatsch'));
});

test('Wolken-Surfen: die Rampe trägt jeden auf die erste Wolke, wer springt, kommt bis zur letzten', () => {
  for (const map of ['berg', 'vulkan', 'wueste', 'stadt', 'rummel', 'park']) for (const speed of [350, 700, 1000]) {
    const g = new Game({ seed: 3, map, free: map === 'park' ? { time: 999 } : null }), w = g.world, r = g.rider; while (!w.banks.length) w.ensure(w.endX + 500);
    const b = w.banks[0]; Object.assign(r, { x: b.x0 - 300, state: 'ground', speed, vx: speed, vy: 0 }); r.y = w.groundAt(r.x); const seen = new Set(); let done = false;
    for (let i = 0; i < 14 * 120 && !g.over && r.x < b.x1 + 900; i++) {
      g.avalanche.x = r.x - 900; const f = r.floor; if (f) seen.add(f); if (f && f.x1 - r.x < 24) { g.press(); g.release(); }
      g.step(DT); done ||= has(g.drainEvents(), 'cloudDone');
    }
    assert.ok(seen.size >= 3 && done && !g.over, `${map} ${speed}: ${seen.size} ${done}`);
  }
});

test('Schutzhelm: der erste Sturz zählt nicht, der zweite schon', () => {
  const rocks = [800, 2400].map(x => ({ x, y: x * 0.32, size: 1, hit: false })), g = make({ rocks }); g.helmet = true; g.mult = 3; g.comboTime = 9;
  const ev = run(g, 12, y => y.stats.crashes); assert.ok(has(ev, 'helmet') && rocks.every(k => k.hit)); assert.equal(g.stats.crashes, 1); assert.equal(ev.filter(e => e.type === 'helmet').length, 1);
  assert.equal(new Game({ seed: 1, helmet: true, free: { time: 9 } }).helmet, false);
});

test('Lockpfeife ruft ein großes Reittier, aber nicht, wenn man schon reitet; Verdoppler zählt Münzen doppelt', () => {
  const g = make(); run(g, 1); assert.ok(g.startItem('pfeife')); assert.ok(['yeti', 'snowmobile'].includes(g.rider.mount)); assert.equal(g.stats.mounts, 1); assert.equal(g.startItem('pfeife'), false);
  run(g, 3); assert.ok(!g.over && g.rider.mount);
  const coins = () => [600, 700, 800].map(x => ({ x, y: x * 0.32 - 20, taken: false })), a = make({ coins: coins() }), b = make({ coins: coins() });
  assert.ok(b.startItem('doppel') && !b.startItem('doppel')); run(a, 4); run(b, 4); assert.equal(a.stats.coins, 3); assert.equal(b.stats.coins, 6);
});

test('Schneekanone wirft die Lawine zurück, Volle Ladung macht die Superkraft bereit', () => {
  const g = hero('rakete'); run(g, 2); g.charge = 0.2; g.avalanche.x = g.rider.x - 300; assert.ok(g.startItem('kanone')); assert.ok(g.rider.x - g.avalanche.x > 1600); g.avalanche.x = g.rider.x - 2500; assert.equal(g.startItem('kanone'), false);
  assert.ok(g.startItem('ladung')); assert.equal(g.charge, 1); assert.equal(g.startItem('ladung'), false); assert.ok(g.usePower());
});

test('Bauchrutscher: der Läufer fällt erst um und rutscht weiter, dann steht er wieder auf; beim zweiten Sturz wird man abgeworfen', () => {
  const ride = () => { const g = make(); run(g, 2); g.rider.mount = 'yeti'; g.rider.invuln = 0; return g; };
  let g = ride(); g.bail(); const x = g.rider.x; let ev = run(g, 7, y => !(y.rider.belly > 0)); assert.ok(has(ev, 'bellyUp')); assert.equal(g.rider.mount, 'yeti'); assert.ok(g.rider.x - x > 1500 && g.stats.crashes === 0);
  g = ride(); g.bail(); g.rider.invuln = 0; g.bail(); assert.equal(g.rider.mount, null); run(g, 1); assert.equal(g.rider.belly, 0);
  g = ride(); const at = g.rider.x + 200; g.world.rocks = [{ x: at, y: at * 0.32, size: 1, hit: false }]; ev = run(g, 2); assert.ok(has(ev, 'smash') && has(ev, 'belly') && g.rider.mount === 'yeti'); // Fels zertrümmert, Yeti gestolpert
});

test('Looping: jeder kommt hindurch, egal wie schnell und worauf, die Lawine wartet; Tippen beim Stern bringt mehr', () => {
  const ride = (speed, mount, tap) => {
    const g = new Game({ seed: 2, map: 'rummel' }), w = g.world, r = g.rider; while (!w.loops.length) w.ensure(w.endX + 500);
    const l = w.loops[0]; Object.assign(r, { x: l.x - 120, state: 'ground', speed, vx: speed, vy: 0, mount }); r.y = w.groundAt(r.x); g.avalanche.x = r.x - 350; let top = 0, t = 0; const ev = [];
    for (let i = 0; i < 6 * 120 && !l.out; i++) {
      const was = r.loop; if (tap && was && Math.abs(r.turn - Math.PI) < 0.1) { g.press(); g.release(); }
      g.step(DT); ev.push(...g.drainEvents()); if (r.loop) { t += DT; top = Math.max(top, l.y - r.y); } if (was && !r.loop) l.out = true;
    }
    assert.ok(l.out && !g.over && r.state === 'ground' && r.mount === mount, `${speed} ${mount}`); assert.ok(top > l.r * 1.9 && t > 0.8 && t < 3, `${top} ${t}`); assert.ok(Math.abs(r.y - w.groundAt(r.x)) < 2);
    assert.ok(has(ev, 'coin') && g.stats.loops === 1); return { g, ev };
  };
  for (const speed of [150, 600, 1050]) for (const mount of [null, 'yeti', 'duck', 'snowmobile']) ride(speed, mount);
  const plain = ride(700, null, false), star = ride(700, null, true); assert.ok(has(star.ev, 'loopStar') && star.g.trickPoints > plain.g.trickPoints + 100);
});

test('Gleitschirm: der nächste Sprung geht etwa doppelt so weit, danach ist er verbraucht', () => {
  const fly = wing => { const g = make(); run(g, 2); if (wing) assert.ok(g.startItem('gleiter')); g.press(); g.release(); const x = g.rider.x; const ev = run(g, 9, y => y.rider.state === 'ground'); g.step(DT); assert.equal(g.rider.wing, 0); assert.equal(has(ev, 'wing'), wing); return g.rider.x - x; };
  const plain = fly(false), wide = fly(true); assert.ok(wide > plain * 1.7 && wide < plain * 2.8, `${wide / plain}`);
});

test('Der Läufer dreht viel träger als das Board, schafft den Salto im weiten Sprung aber noch', () => {
  const spin = (mount, vy) => { const g = new Game({ seed: 1 }), r = g.rider; for (let i = 0; i < 60; i++) g.step(1 / 120); Object.assign(r, { mount, state: 'air', y: r.y - 60, vy, jumped: true, airTime: 0 }); g.armed = true; g.holding = true; g.holdTime = 1; let t = 0; while (r.rot < Math.PI * 2 - 1.3 && r.state === 'air' && t < 4) { g.step(1 / 120); t += 1 / 120; } return { t, ok: r.rot >= Math.PI * 2 - 1.3 }; };
  const board = spin(null, -1400), yeti = spin('yeti', -1400);
  assert.ok(board.ok && yeti.ok); assert.ok(yeti.t > board.t * 1.7, `${yeti.t} gegen ${board.t}`); assert.ok(yeti.t < 1.8);
});

test('Zweimal in dieselbe Richtung gewischt: aus dem Trick wird der große', () => {
  for (const t of TRICKS.filter(x => x.twice && x.dir !== 'rail')) {
    const g = make(); g.tricks = ALL; run(g, 1); launch(g, -1000); const coins = g.stats.coins;
    assert.ok(g.stunt(t.dir, true)); assert.equal(g.rider.stunt.id, t.twice); run(g, 0.2); assert.equal(g.stunt(t.dir), false, 'derselbe lange Wisch zählt nicht doppelt'); assert.ok(g.stunt(t.dir, true)); assert.equal(g.rider.stunt.id, t.id);
    const ev = run(g, 5, x => x.rider.state === 'ground'); assert.ok(!has(ev, 'crash') && has(ev, 'stunt'), t.id); assert.equal(g.stats.coins, coins + t.coins, 'nur der große zählt'); assert.equal(g.stats.stunts, 1);
  }
});

test('Doppelt gewischt ohne den großen Trick oder zu spät: alles wie bisher', () => {
  const f = (tricks, vy) => { const g = make(); g.tricks = tricks; run(g, 1); launch(g, vy); return g; };
  let g = f(ALL.filter(id => !TRICKS.find(t => t.id === id).twice), -1000); g.stunt('left', true); run(g, 0.2); g.stunt('left', true); assert.equal(g.rider.stunt.id, 'wirbel'); assert.equal(g.rider.next, 'left');
  g = f(ALL, -1400); g.stunt('left', true); run(g, 1.2); g.stunt('left', true); assert.equal(g.rider.stunt.id, 'wirbel', 'zu spät: wieder der einfache');
});

test('Der zweite Wisch klappt auch im gewöhnlichen Sprung: Er gibt den nötigen Auftrieb, einmal je Sprung', () => {
  for (const t of TRICKS.filter(x => x.twice && x.dir !== 'rail')) for (const gap of [0.2, 0.45]) {
    const g = make(); g.tricks = ALL; run(g, 1); g.press(); g.release(); run(g, 0.15); g.press(); assert.ok(g.stunt(t.dir), t.id); g.release(); run(g, gap); g.press(); run(g, 0.03); assert.ok(g.stunt(t.dir)); g.release(); assert.equal(g.rider.stunt?.id, t.id, `${t.id} ${gap}`);
    const ev = run(g, 5, x => x.rider.state === 'ground'); assert.ok(!has(ev, 'crash') && g.stats.stunts >= 1, t.id);
  }
  const g = make(); g.tricks = ALL; run(g, 1); launch(g, -330); g.stunt('down', true); run(g, 0.15); g.stunt('down', true); assert.equal(g.rider.stunt.id, 'meteor'); assert.ok(g.rider.lifted); const vy = g.rider.vy; g.rider.stunt = { id: 'grab', left: 0.3, time: 0.5, at: g.time }; run(g, 0.3); g.stunt('down', true); assert.ok(g.rider.vy > vy, 'kein zweiter Auftrieb im selben Sprung');
});

test('Handstand auf der Schiene', () => {
  const g = onRail(ALL); g.press(); run(g, 0.05); assert.ok(g.stunt('left')); g.release(); run(g, 0.15); g.press(); run(g, 0.03); assert.ok(g.stunt('right')); assert.equal(g.rider.stunt.id, 'handstand'); g.release();
  const ev = run(g, 1); assert.ok(has(ev, 'stunt') && g.rider.state === 'grind');
});

test('Handstand am Ende der Schiene: geht mit einem Satz in der Luft weiter und wird bezahlt', () => {
  const g = onRail(ALL); assert.ok(g.stunt('left', true)); run(g, 0.1); g.rider.rail.x1 = g.rider.x + 90; assert.ok(g.stunt('left', true)); assert.equal(g.rider.stunt.id, 'handstand'); assert.equal(g.rider.state, 'air');
  const ev = run(g, 4, x => x.rider.state === 'ground'); assert.ok(!has(ev, 'crash') && g.stats.stunts >= 1);
});
