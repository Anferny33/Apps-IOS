import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/world.js';
import { MAPS } from '../js/maps.js';

const FAR = 100000;
const seeds = [1, 2, 3, 4, 5];
const built = (seed, x = FAR) => { const w = new World(seed); w.ensure(x); return w; };

test('gleicher Seed ergibt dieselbe Strecke', () => {
  const a = built(7), b = built(7, 100);
  b.ensure(FAR);
  for (let x = 0; x < FAR; x += 137) assert.equal(a.groundAt(x), b.groundAt(x));
  assert.deepEqual(a.rocks.length, b.rocks.length);
  assert.notEqual(built(8).groundAt(20005), a.groundAt(20005));
});

test('es geht im Mittel bergab', () => {
  for (const s of seeds) {
    const w = built(s);
    let end = FAR; while (w.groundAt(end) === null) end -= 10;
    const mean = (w.groundAt(end) - w.groundAt(0)) / end;
    assert.ok(mean > 0.2 && mean < 0.65, `Seed ${s}: ${mean}`);
  }
});

test('jedes Element kommt vor', () => {
  for (const s of seeds) {
    const w = built(s);
    for (const k of ['rocks', 'rails', 'coins', 'mounts', 'gaps', 'decor']) assert.ok(w[k].length > 2, `Seed ${s}: ${k}`);
    assert.deepEqual([...new Set(w.mounts.map(m => m.kind))].sort(), ['duck', 'glider', 'snowmobile', 'yeti']);
  }
});

test('Listen sind nach x sortiert', () => {
  for (const s of seeds) {
    const w = built(s);
    for (const k of ['rocks', 'coins', 'mounts', 'decor']) {
      for (let i = 1; i < w[k].length; i++) assert.ok(w[k][i].x >= w[k][i - 1].x, `${k} ${i}`);
    }
  }
});

test('Schienen liegen überall über dem Boden und sind per Sprung erreichbar', () => {
  for (const s of seeds) for (const r of built(s).rails) {
    const w = built(s, r.x1 + 100);
    for (let x = r.x0; x <= r.x1; x += 10) {
      const g = w.groundAt(x);
      if (g === null) continue;
      const y = r.y0 + (r.y1 - r.y0) * (x - r.x0) / (r.x1 - r.x0);
      assert.ok(g - y > 20, `zu tief: ${g - y}`);
    }
    const first = w.groundAt(r.x0) - r.y0;
    assert.ok(first < 85, `Einstieg zu hoch: ${first}`);
  }
});

test('Felsen stehen auf festem Boden mit Abstand hinter Abgründen', () => {
  for (const s of seeds) {
    const w = built(s);
    for (const r of w.rocks) {
      assert.ok(Math.abs(w.groundAt(r.x) - r.y) < 1);
      for (const g of w.gaps) assert.ok(r.x < g.x0 - 60 || r.x > g.x1 + 350, 'Fels zu nah am Abgrund');
    }
  }
});

test('Abgründe haben keinen Boden, gapAt findet sie', () => {
  const w = built(3);
  for (const g of w.gaps) {
    const mid = (g.x0 + g.x1) / 2;
    assert.equal(w.groundAt(mid), null);
    assert.equal(w.gapAt(mid), g);
    assert.equal(w.gapAt(g.x0 - 50), null);
    assert.ok(Math.abs(w.groundAt(g.x1 + 5) - g.y1) < 25);
  }
});

test('der Start ist frei von Hindernissen', () => {
  for (const s of seeds) {
    const w = built(s);
    for (const k of ['rocks', 'gaps', 'rails']) for (const o of w[k]) assert.ok((o.x ?? o.x0) > 700);
  }
});

test('trim gibt Speicher frei, ohne die Strecke vor uns zu ändern', () => {
  const w = built(4), y = w.groundAt(50005), slope = w.slopeAt(50005);
  w.trim(50000);
  assert.equal(w.groundAt(50005), y);
  assert.equal(w.slopeAt(50005), slope);
  for (const k of ['rocks', 'rails', 'coins', 'mounts', 'gaps', 'decor']) for (const o of w[k]) assert.ok((o.x1 ?? o.x) >= 50000);
  assert.ok(w.heights.length < (FAR - 50000) / 10 + 2000);
});

test('Hinter jeder Schanze bleibt genug Auslauf vor dem nächsten Abgrund', () => {
  let all = 0;
  for (let s = 1; s <= 30; s++) {
    const w = built(s), lips = [];
    for (let i = 1; i < w.slopes.length; i++) if (w.slopes[i - 1] < -0.2 && w.slopes[i] > 0.3 && w.heights[i] != null) lips.push((w.base + i) * 10);
    all += lips.length;
    for (const g of w.gaps) for (const l of lips) assert.ok(g.x0 < l || g.x0 - l >= 1690, `Seed ${s}: ${g.x0 - l}`);
  }
  assert.ok(all > 200, `nur ${all} Schanzen auf 30 Strecken`);
});

test('Enten kommen öfter als große Reittiere und stehen auf freiem Boden', () => {
  let small = 0, big = 0;
  for (const s of seeds) {
    const w = built(s);
    for (const m of w.mounts) {
      if (m.kind === 'duck') small++; else if (m.kind !== 'glider') big++;
      if (m.kind !== 'glider') assert.equal(w.groundAt(m.x), m.y);
      assert.ok(!w.rocks.some(r => Math.abs(r.x - m.x) < 250), `Fels neben ${m.kind}`);
    }
  }
  assert.ok(small > big, `${small} gegen ${big}`);
});

test('Ein vereister Abgrund bleibt auch nach dem Aufräumen lückenlos', () => {
  const w = built(1), gap = w.gaps[2];
  w.trim(gap.x0 - 700); w.freeze(gap); w.freeze(gap);
  let last = w.groundAt(gap.x0);
  for (let x = gap.x0; x <= gap.x1 + 40; x += 5) { const y = w.groundAt(x); assert.ok(y != null && Math.abs(y - last) < 12, `${x}`); last = y; }
  assert.ok(Math.abs(w.groundAt(gap.x0) - gap.y0) < 0.01 && Math.abs(w.groundAt(gap.x1) - gap.y1) < 0.01);
});

test('Der Glider schwebt über freiem Boden in Sprunghöhe', () => {
  for (const s of seeds) {
    const w = built(s), all = w.mounts.filter(m => m.kind === 'glider');
    assert.ok(all.length >= 3, `Seed ${s}: ${all.length}`);
    for (const m of all) {
      const up = w.groundAt(m.x) - m.y;
      assert.ok(up > 110 && up < 160, `${up}`);
      assert.ok(!w.gaps.some(g => g.x0 < m.x + 300 && g.x1 > m.x - 200));
    }
  }
});

test('Jede Map ist fahrbar: bergab, sortiert, freier Start, sichere Felsen und Schienen', () => {
  for (const { id, course } of MAPS) for (const s of [1, 2, 3, 4]) {
    const w = new World(s, course); w.ensure(FAR); const at = `${id} ${s}`;
    let end = FAR; while (w.groundAt(end) === null) end -= 10;
    const mean = (w.groundAt(end) - w.groundAt(0)) / end;
    assert.ok(mean > 0.2 && mean < 0.65, `${at}: ${mean}`);
    for (const k of ['rocks', 'rails', 'coins', 'mounts', 'gaps', 'decor']) assert.ok(w[k].length > (['rails', 'rocks'].includes(k) ? 0 : 1), `${at}: ${k}`);
    for (const k of ['rocks', 'coins', 'mounts', 'decor', 'vents']) for (let i = 1; i < w[k].length; i++) assert.ok(w[k][i].x >= w[k][i - 1].x, `${at}: ${k}`);
    for (const k of ['rocks', 'gaps', 'rails', 'vents']) for (const o of w[k]) assert.ok((o.x ?? o.x0) > 700, `${at}: ${k} am Start`);
    for (const r of w.rocks) for (const g of w.gaps) assert.ok(r.x < g.x0 - 60 || r.x > g.x1 + 350, `${at}: Fels am Abgrund`);
    for (const r of w.rails) for (let x = r.x0; x <= r.x1; x += 10) { const g = w.groundAt(x); assert.ok(g === null || g - (r.y0 + (r.y1 - r.y0) * (x - r.x0) / (r.x1 - r.x0)) > 20, `${at}: Schiene`); }
    for (const c of w.coins) { const g = w.groundAt(c.x); assert.ok(g === null || c.y <= g - 20, `${at}: Münze im Boden`); }
  }
});

test('Jede Map hat ihre Eigenheit: Geysire, viele Schienen, große Dünen', () => {
  const sum = (id, f) => [1, 2, 3, 4].reduce((n, s) => { const w = new World(s, MAPS.find(m => m.id === id).course); w.ensure(FAR); return n + f(w); }, 0);
  const rail = w => w.rails.reduce((n, r) => n + r.x1 - r.x0, 0), climb = w => { let n = 0; for (let x = 0; x < FAR; x += 10) if (w.slopeAt(x) < -0.15) n++; return n; };
  assert.ok(sum('vulkan', w => w.vents.length) >= 16);
  for (const id of ['berg', 'stadt', 'wueste']) assert.equal(sum(id, w => w.vents.length), 0);
  assert.ok(sum('stadt', rail) > sum('berg', rail) * 1.8, `${sum('stadt', rail)} ${sum('berg', rail)}`);
  assert.ok(sum('wueste', climb) > sum('berg', climb) * 1.6, `${sum('wueste', climb)} ${sum('berg', climb)}`);
  for (const s of [1, 2, 3, 4]) { // nach einem Geysir bleibt genug Schnee zum Landen
    const w = new World(s, MAPS.find(m => m.id === 'vulkan').course); w.ensure(FAR);
    for (const v of w.vents) assert.ok(!w.gaps.some(g => g.x1 > v.x - 100 && g.x0 < v.x + 1500));
    for (const v of w.vents) assert.ok(!w.rocks.some(k => k.x > v.x - 60 && k.x < v.x + 1850), `Fels in der Landezone ${s}`);
  }
});

test('Neonstadt: Gräben unter Schienen kommen erst nach dem Einfahren und bleiben die Ausnahme', () => {
  let rails = 0, over = 0;
  for (let s = 1; s <= 12; s++) {
    const w = new World(s, MAPS.find(m => m.id === 'stadt').course); w.ensure(FAR);
    const cut = w.rails.filter(r => w.gaps.some(g => g.x0 > r.x0 && g.x1 < r.x1));
    for (const r of cut) assert.ok(r.x0 > 12000, `Graben schon bei ${Math.round(r.x0 / 25)} m`);
    rails += w.rails.length; over += cut.length;
  }
  assert.ok(over > 0 && over < rails * 0.25, `${over} von ${rails}`);
});

test('Vor jedem Abgrund steht ein Warnschild, bei Schienen schon vor der Schiene', () => {
  for (const { id, course } of MAPS) for (let s = 1; s <= 8; s++) {
    const w = new World(s, course); w.ensure(FAR);
    const signs = w.decor.filter(d => d.kind === 'warning' && !w.plunges.some(p => p.x - d.x > 0 && p.x - d.x < 400));
    assert.equal(signs.length, w.gaps.length, `${id} ${s}`);
    w.gaps.forEach((g, i) => {
      const at = `${id} ${s}: Abgrund ${Math.round(g.x0)}`, d = signs[i], rail = w.rails.find(r => r.x0 < g.x0 && r.x1 > g.x1);
      assert.ok(g.x0 - d.x > 250 && g.x0 - d.x < 450, `${at}: Schild ${g.x0 - d.x} davor`);
      if (rail) assert.ok(rail.x0 - d.x > 200, `${at}: Schild zu spät`);
      assert.equal(d.y, w.groundAt(d.x), at);
      assert.ok(!w.rails.some(r => d.x > r.x0 - 20 && d.x < r.x1 + 20), `${at}: Schild unter einer Schiene`);
      assert.ok(![...w.rocks, ...w.mounts.filter(m => m.kind !== 'glider')].some(o => Math.abs(o.x - d.x) < 90), `${at}: Schild verdeckt etwas`);
    });
  }
});

const POWERS = ['rakete', 'eis', 'bruell', 'schirm', 'mond', 'werfer', 'kugel', 'glut', 'griff', 'duese', 'feder', 'bahn', 'glocke', 'flug', 'werk'];

test('Paradestrecken: für jede Superkraft in jeder Map, regelmäßig und nach denselben Regeln wie der Rest', () => {
  for (const { id, course } of MAPS) for (const power of POWERS) for (let s = 1; s <= 4; s++) {
    const w = new World(s, course, power); w.ensure(160000); const at = `${id} ${power} ${s}`;
    assert.ok(w.shows.length >= 2, `${at}: nur ${w.shows.length}`);
    for (const h of w.shows) {
      assert.equal(h.kind, power); assert.ok(h.x > 14000 && h.x0 - h.x >= 600 && h.x1 - h.x0 > 1500, at);
      assert.ok(Math.abs(w.groundAt(h.x) - h.y - 62) < 1, at);
      assert.ok(!w.mounts.some(m => m.x > h.x - 100 && m.x < h.x1), `${at}: Reittier auf der Paradestrecke`);
    }
    for (const r of w.rocks) for (const g of w.gaps) assert.ok(r.x < g.x0 - 60 || r.x > g.x1 + 350, `${at}: Fels am Abgrund`);
    for (const c of w.coins) { const g = w.groundAt(c.x); assert.ok(g === null || c.y <= g - 20, `${at}: Münze im Boden`); }
    const lips = []; for (let i = 1; i < w.slopes.length; i++) if (w.slopes[i - 1] < -0.2 && w.slopes[i] > 0.3 && w.heights[i] != null) lips.push((w.base + i) * 10);
    if (id === 'berg') for (const g of w.gaps) for (const l of lips) assert.ok(g.x0 < l || g.x0 - l >= 1690, `${at}: Auslauf ${g.x0 - l}`);
    const inside = k => w.shows.reduce((n, h) => n + w[k].filter(o => (o.x ?? o.x0) >= h.x0 && (o.x ?? o.x0) <= h.x1).length, 0) / w.shows.length;
    const like = { kugel: 'rakete', glut: 'werfer', griff: 'schirm', duese: 'schirm', feder: 'mond', bahn: 'schirm', glocke: 'werfer', flug: 'schirm', werk: 'rakete' }[power] ?? power;
    assert.ok({ rakete: () => inside('rocks') >= 5, eis: () => inside('gaps') === 3, bruell: () => inside('rocks') >= 3, schirm: () => inside('gaps') === 2 && inside('coins') > 30, mond: () => inside('coins') > 40, werfer: () => inside('decor') > 14 }[like](), at);
  }
});

test('Ohne Superkraft bleibt die Strecke, wie sie war', () => {
  const w = new World(3, {}); w.ensure(FAR); assert.equal(w.shows.length, 0);
});

test('Geheime Eingänge: in jeder Map höchstens einer, nicht zu früh und nicht in jedem Lauf', () => {
  for (const { id, course } of MAPS) {
    let found = 0;
    for (let s = 1; s <= 40; s++) {
      const w = new World(s, course); w.ensure(56000); const all = [...w.gaps, ...w.vents, ...w.rails].filter(o => o.secret).concat(w.obelisks);
      assert.ok(all.length <= 1, `${id} ${s}`); if (all.length) { found++; assert.ok((all[0].x0 ?? all[0].x) >= 20000, `${id} ${s}`); }
    }
    assert.ok(found > 15 && found < 38, `${id}: ${found} von 40`);
  }
});

/** Was auf einer Map absichtlich selten ist, muss nur einmal vorkommen. */
const least = (course, kind) => (course.often?.[kind] ?? 1) > 1.1 ? 1 : 2;

test('Zweite Ebene: in jeder Map regelmäßig, mit Platz für den Kopf und erreichbaren Münzen', () => {
  for (const { id, course } of MAPS) for (let s = 1; s <= 6; s++) {
    const w = new World(s, course); w.ensure(110000); const at = `${id} ${s}`;
    assert.ok(w.decks.length >= least(course, 'deck') && w.decks[0].x0 > 9000, `${at}: ${w.decks.length}`); assert.ok(w.leaps.length >= least(course, 'canyon'), `${at}: ${w.leaps.length} Schluchten`);
    for (const d of w.decks) {
      const b = d.below, near = (o, from, to) => (o.x1 ?? o.x) > from && (o.x0 ?? o.x) < to;
      for (let x = d.x0; x < d.x1; x += 20) assert.ok(b.groundAt(x) - b.roofAt(x) > 200, `${at}: zu niedrig bei ${x - d.x0}`);
      for (const c of b.coins) assert.ok(c.y > b.roofAt(c.x) && c.y <= b.groundAt(c.x) - 20, `${at}: Münze`);
      for (const k of [...b.rocks, ...b.spikes, ...b.rails]) assert.ok(near(k, d.x0 + 1900, d.x1 - 60), `${at}: Hindernis in der Landestelle`);
      for (const k of b.spikes) assert.ok(!b.rocks.some(r => Math.abs(r.x - k.x) < 380), `${at}: Zapfen über Fels`);
      assert.ok(![...w.gaps, ...w.rocks, ...w.mounts, ...w.rails].some(o => near(o, d.x0, d.x1)), `${at}: etwas auf dem See`);
    }
  }
});

test('Hochweg: hoch genug über der Piste, Lücken springbar, kein Fels unter einer Lücke', () => {
  for (const { id, course } of MAPS) for (let s = 1; s <= 6; s++) {
    const w = new World(s, course); w.ensure(90000); const at = `${id} ${s}`;
    assert.ok(w.towers.length >= least(course, 'tower') && w.towers[0].x0 > 7000, `${at}: ${w.towers.length}`);
    for (const t of w.towers) {
      const main = w.floors.filter(f => f.tower === t && !f.top); assert.equal(main.length, 4, at);
      for (const f of main) for (let x = f.x0; x < f.x1; x += 20) assert.ok(w.groundAt(x) - (f.y0 + (f.y1 - f.y0) * (x - f.x0) / (f.x1 - f.x0)) > 150, `${at}: zu niedrig`);
      main.slice(1).forEach((f, i) => { const gap = f.x0 - main[i].x1; assert.ok(gap >= 170 && gap <= 210, `${at}: ${gap}`); assert.ok(!w.rocks.some(k => k.x > main[i].x1 - 40 && k.x < f.x0 + 160), `${at}: Fels unter der Lücke`); });
      assert.ok(![...w.gaps, ...w.mounts, ...w.rails, ...w.decks].some(o => (o.x1 ?? o.x) > t.x0 - 200 && (o.x0 ?? o.x) < t.x1), at);
    }
  }
});

test('Raketenhütte und tiefer Fall: kommen vor, mit freier Bahn dahinter', () => {
  for (const { id, course } of MAPS) {
    let falls = 0;
    for (let s = 1; s <= 6; s++) {
      const w = new World(s, course); w.ensure(100000); const at = `${id} ${s}`, on = (o, a, b) => (o.x1 ?? o.x) > a && (o.x0 ?? o.x) < b;
      assert.ok(w.huts.length >= 1 && w.huts[0].x > 11000, `${at}: ${w.huts.length} Hütten`); falls += w.plunges.length;
      for (const h of w.huts) assert.ok(![...w.gaps, ...w.decks, ...w.leaps, ...w.towers, ...w.plunges, ...w.rails, ...w.mounts].some(o => on(o, h.x - 200, h.x + 5700)), `${at}: etwas im Weg des Schlittens`);
      for (const p of w.plunges) {
        assert.ok(p.x > 27000 && p.foot - p.y > 4000, at);
        assert.ok(![...w.gaps, ...w.rocks, ...w.mounts, ...w.rails, ...w.decks].some(o => on(o, p.x - 200, p.x + 4500)), `${at}: etwas in der Landezone`);
      }
    }
    assert.ok(falls >= 6 && falls <= 14, `${id}: ${falls} Fälle auf 24 km`);
  }
});

test('Steilhang: früh und regelmäßig in jeder Map, ohne Fels, Abgrund und Schiene', () => {
  for (const { id, course } of MAPS) for (let s = 1; s <= 6; s++) {
    const w = new World(s, course); w.ensure(60000); const at = `${id} ${s}`;
    assert.ok(w.hangs.length >= 2 && w.hangs[0].x0 < 7000, `${at}: ${w.hangs.length}`);
    for (const h of w.hangs) assert.ok(![...w.rocks, ...w.gaps, ...w.rails, ...w.mounts].some(o => (o.x1 ?? o.x) > h.x0 && (o.x0 ?? o.x) < h.x1 + 300), at);
  }
});

test('Felsen liegen immer sichtbar auf der Piste', () => {
  for (const { id, course } of MAPS) for (let s = 1; s <= 8; s++) { const w = new World(s, course); w.ensure(120000); for (const k of w.rocks) assert.ok(Math.abs(w.groundAt(k.x) - k.y) < 6, `${id} ${s}: Fels bei ${k.x} schwebt`); }
});

test('Loopings: nur im Freizeitpark, regelmäßig, auf ebenem Boden und ohne Hindernisse', () => {
  for (const { id, course } of MAPS) for (let s = 1; s <= 6; s++) {
    const w = new World(s, course); w.ensure(80000); if (id !== 'rummel') { assert.equal(w.loops.length, 0); continue; }
    assert.ok(w.loops.length >= 6 && w.loops[0].x < 5000, `${s}: ${w.loops.length}`);
    for (const l of w.loops) { assert.ok(Math.abs(w.slopeAt(l.x) - l.k) < 0.02 && Math.abs(w.slopeAt(l.x + 170) - l.k) < 0.02, `${s}`); assert.ok(![...w.rocks, ...w.gaps, ...w.mounts, ...w.rails, ...w.decks].some(o => (o.x1 ?? o.x) > l.x - 500 && (o.x0 ?? o.x) < l.x + 500), `${s}: etwas im Weg`); }
  }
});
