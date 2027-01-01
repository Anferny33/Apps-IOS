import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { GANG, GANG_NAMES } from '../js/gang.js';
import { MAPS } from '../js/maps.js';

const DT = 1 / 120;
/** Fährt mit einem einfachen Fahrer; `dodge`: springt über Bälle, `aim`: wirft zurück. */
function ride({ seed = 1, map = 'berg', dodge = true, aim = true, time = 72, power = null } = {}) {
  const g = new Game({ seed, map, gang: 'gang', power }), log = [], seen = {};
  while (g.time < time && !g.over) {
    const r = g.rider, w = g.world, near = (o, d) => (o.x0 ?? o.x) > r.x && (o.x0 ?? o.x) < r.x + d;
    const ball = dodge && g.gang.balls.some(b => !b.passed && b.lead > 0 && b.lead < 150);
    if (r.state === 'ground' && (ball || w.gaps.some(o => near(o, 70)) || w.rocks.some(o => !o.hit && near(o, 110)))) { g.press(); g.release(); }
    if (r.state === 'crash') { g.press(); g.release(); }
    if (power && !g.active && g.gang.here && g.gang.here.lead < 700) { g.charge = 1; g.usePower(); }
    if (aim && (aim === 'blind' || g.gang.here?.aim > 0)) g.gang.throw(); // klug: erst, wenn sie ausholt
    g.step(DT);
    for (const e of g.drainEvents()) if (e.type.startsWith('gang')) { log.push({ ...e, time: g.time, speed: r.speed }); seen[e.type] = (seen[e.type] ?? 0) + 1; }
    const a = g.avalanche; a.x = Math.min(a.x, r.x - 500); // hier geht es um die Gang, nicht um die Lawine
  }
  return { g, log, seen };
}

test('Ausweichen, dreimal zurückwerfen, und die Gang fliegt auseinander', () => {
  for (const { id } of MAPS) {
    let busts = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const { g, seen, log } = ride({ seed, map: id }); busts += g.stats.gangs;
      assert.ok((seen.gangReturn ?? 0) <= (seen.gangDodge ?? 0), 'nur wer ausweicht, darf werfen');
      const i = log.findIndex(e => e.type === 'gangBust');
      if (i >= 0) assert.ok(log.slice(0, i).filter(e => e.type === 'gangHit').length >= GANG.hits);
    }
    assert.ok(busts >= 5, `${id}: ${busts} von 6`); assert.ok(GANG_NAMES[id], id);
  }
});

test('Wer nicht ausweicht, wird gebremst, stürzt aber nicht und darf nicht werfen', () => {
  const { g, seen } = ride({ seed: 2, dodge: false, time: 50 });
  assert.ok(seen.gangSplat >= 3, JSON.stringify(seen)); assert.equal(g.stats.gangs, 0);
  const h = new Game({ seed: 1, gang: 'gang' }); for (let i = 0; i < 240; i++) h.step(DT);
  const before = h.rider.speed; h.gang.splat({ x: 0, y: 0 });
  assert.ok(h.rider.speed < before * 0.7); assert.notEqual(h.rider.state, 'crash'); assert.equal(h.gang.throw(), false);
});

test('Die drei kugeln erst und sitzen dann vor dem Fahrer im Schnee', () => {
  const g = new Game({ seed: 4, gang: 'gang' }); for (let i = 0; i < 360; i++) g.step(DT);
  g.gang.here = { lead: GANG.lead, hits: 2, x: g.rider.x + GANG.lead, y: g.line(g.rider.x + GANG.lead).y, hop: 0, cool: 0, k: 0.3 };
  g.gang.hit(g.gang.here); assert.equal(g.gang.dolls.length, 3); assert.equal(g.gang.here, null);
  let front = 0; for (let i = 0; i < 480; i++) { g.step(DT); if (g.gang.dolls.every(d => d.sit)) front += g.gang.dolls.some(d => d.x > g.rider.x) ? DT : 0; }
  assert.ok(front > 1.5, `${front}s im Bild vor dem Fahrer`);
});

test('Der Rocket Launcher schießt die Gang mit einer Rakete weg', () => {
  const { g, seen } = ride({ seed: 3, dodge: false, aim: false, power: 'werfer', time: 45 });
  assert.equal(seen.gangBust, 1, JSON.stringify(seen)); assert.equal(seen.gangHit, undefined); assert.equal(g.stats.gangs, 1);
});

test('Die Gang weicht blinden Würfen aus, beim Ausholen nie', () => {
  const sum = (aim, type) => [1, 2, 3, 4, 5, 6, 7, 8].reduce((n, seed) => n + (ride({ seed, aim }).seen[type] ?? 0), 0);
  assert.equal(sum(true, 'gangMiss'), 0); assert.ok(sum('blind', 'gangMiss') >= 3); assert.ok(sum('blind', 'gangBust') >= 3, 'blind werfen darf trotzdem klappen');
});

test('Mit jedem Treffer werden die Bälle schneller', () => {
  const { g } = ride({ seed: 1, time: 5 }), G = g.gang; G.met = 1;
  const v = [0, 1, 2].map(hits => { G.here = { hits, lead: 480, x: 0, y: 0, more: null }; G.balls = []; G.pitch(G.here, true); return G.balls[0].v; });
  assert.ok(v[0] < v[1] && v[1] < v[2] && v[2] < v[0] * 1.4, v.join());
});

test('Item Rocket Launcher: nur wenn die Gang da ist, ein Schuss genügt', () => {
  const g = new Game({ seed: 3, gang: 'gang' }); for (let i = 0; i < 200; i++) g.step(DT);
  assert.equal(g.startItem('werfer'), false);
  while (!g.gang.prey && g.time < 60) { const r = g.rider; if (r.state !== 'air') { if (g.world.rocks.some(o => o.x > r.x && o.x < r.x + 110) || g.world.gaps.some(o => o.x0 > r.x && o.x0 < r.x + 80)) { g.press(); g.release(); } } g.step(DT); g.avalanche.x = r.x - 800; }
  assert.ok(g.startItem('werfer')); assert.equal(g.startItem('werfer'), false, 'nicht doppelt'); for (let i = 0; i < 240; i++) g.step(DT);
  assert.equal(g.stats.gangs, 1);
});

test('Im Revier der Gang gibt es keine Hindernisse', () => {
  for (const { id } of MAPS) for (let seed = 1; seed <= 6; seed++) {
    const w = new Game({ seed, map: id, gang: true }).world; w.ensure(560000); const zones = ['gangs', 'raupen', 'storms', 'swings', 'ufos', 'balloons', 'pizzas', 'portals', ...(id === 'gipfel' ? ['whales'] : [])].map(n => w[n]); assert.ok(zones.every(l => l.length), `${id} ${seed}: ${zones.map(l => l.length)}`);
    for (const z of zones.flat()) for (const k of ['rocks', 'gaps', 'rails', 'decks', 'towers', 'loops', 'huts', 'plunges', 'hangs', 'vents']) assert.ok(!(w[k] ?? []).some(o => (o.x1 ?? o.x) > z.x0 && (o.x0 ?? o.x) < z.x1), `${id} ${seed} ${k}`);
  }
});

test('Zufällige Auftritte', () => {
  const at = seed => ride({ seed, time: 60 }).log.find(e => e.type === 'gangAhead')?.time;
  const all = [1, 2, 3, 4, 5, 6].map(at).filter(Boolean); assert.ok(all.length >= 4 && Math.max(...all) - Math.min(...all) > 4, all.join());
  assert.equal(new Game({ seed: 1, gang: 'gang', free : { time: 60 } }).gang, null, 'im Freeride ist Ruhe');
});

test('Die Gang haut nicht ab, bevor man genug Gelegenheiten hatte', () => {
  let fled = 0, few = 0;
  for (const { id } of MAPS) for (let seed = 1; seed <= 4; seed++) { // ausweichen, aber nie zurückwerfen: so sieht man, wie lange sie bleibt
    const { log } = ride({ seed, map: id, aim: false, time: 80 }); let balls = 0;
    for (const e of log) { if (e.type === 'gangAhead') balls = 0; if (e.type === 'gangThrow') balls++; if (e.type === 'gangFlee') { fled++; if (balls < GANG.least) few++; } }
  }
  assert.ok(fled >= 15, `${fled}`); assert.ok(few <= fled * 0.1, `${few} von ${fled} zu früh`);
});
