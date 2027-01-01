import test from 'node:test';
import assert from 'node:assert/strict';
import { World, SKIRT, STRIP, TUBE, ZONES, BAR, around } from '../js/world.js';
import { Course } from '../js/course.js';
import { Place, S } from '../js/place.js';

const FAR = 60000, seeds = [1, 2, 3, 4, 5, 6];
const built = (seed, x = FAR, course) => { const w = new World(seed, course); w.ensure(x); return w; };
const LISTS = ['rocks', 'ramps', 'rails', 'coins', 'mounts', 'gaps', 'decor', 'gates', 'slicks', 'tunnels'];

test('Gleicher Zufallswert ergibt dieselbe Strecke', () => {
  const a = built(7), b = built(7, 100); b.ensure(FAR);
  for (let x = 0; x < FAR; x += 137) assert.equal(a.groundAt(x, 90), b.groundAt(x, 90));
  assert.deepEqual(a.rocks, b.rocks);
  assert.notEqual(built(8).groundAt(20005), a.groundAt(20005));
});

test('Es geht im Mittel bergab, jedes Element kommt vor, der Start ist frei', () => {
  for (const s of seeds) {
    const w = built(s); let end = FAR; while (w.groundAt(end) === null) end -= 10;
    const mean = (w.groundAt(end) - w.groundAt(0)) / end;
    assert.ok(mean > 0.3 && mean < 0.55, `Seed ${s}: ${mean}`);
    for (const k of LISTS) if (k !== 'mounts') assert.ok(w[k].length > ({ slicks: 0, tunnels: 0, gaps: 0, rails: 0 }[k] ?? 2), `Seed ${s}: ${k}`);
    for (const k of ['rocks', 'gaps', 'rails', 'ramps']) for (const o of w[k]) assert.ok((o.x ?? o.x0) > 700);
  }
});

test('Reittiere gibt es nur auf Wunsch', () => {
  assert.equal(built(1).mounts.length, 0);
  assert.deepEqual([...new Set(built(1, FAR, { mounts: true }).mounts.map(m => m.kind))].sort(), ['duck', 'glider', 'snowmobile', 'yeti']);
});

test('Reittiere stehen auf dem Schnee, der Glider schwebt in Griffhöhe; der freie Lauf vor der Lawine und der Tunnel bleiben leer', () => {
  for (const soon of [true, 'soon']) for (let s = 1; s < 16; s++) {
    const w = built(s, 90000, { mounts: soon });
    for (const m of w.mounts) {
      assert.ok(Math.abs(w.groundAt(m.x, m.z) - (m.kind === 'glider' ? BAR : 0) - m.y) < 1.5, `Seed ${s} ${m.kind} ${m.x}`);
      assert.ok(m.x < w.calm - 100 || m.x > w.calm + 2600, `${m.kind} im freien Lauf`); assert.equal(w.roll(m.x), 0);
    }
  }
});

test('Ein Glider löst kein gerade erst gefundenes Reittier ab, und unter dem Flug wartet keins', () => {
  for (const soon of [true, 'soon']) for (let s = 1; s < 16; s++) {
    const l = built(s, 120000, { mounts: soon }).mounts;
    l.forEach((m, i) => { const next = l[i + 1]; if (!next) return; assert.ok(next.x - m.x > 1100, `${m.kind} ${next.kind}`);
      if (m.kind === 'glider') assert.ok(next.x - m.x > 7000, `${s}: ${next.kind} ${next.x - m.x}`);
      if (next.kind === 'glider' && m.kind !== 'duck') assert.ok(next.x - m.x > 3400, `${s}: ${next.x - m.x}`); });
  }
});

test('Im ersten Stück wartet eine Ente, bald darauf ein großes Reittier, später der erste Glider', () => {
  for (let s = 1; s < 16; s++) {
    const l = built(s, 50000, { mounts: true }).mounts, first = k => l.find(m => k.includes(m.kind))?.x ?? Infinity;
    assert.ok(first(['duck']) < 7000 && first(['yeti', 'snowmobile']) < 17000 && first(['glider']) > 18000 && first(['glider']) < 33000, `Seed ${s}: ${l.map(m => m.kind + m.x)}`);
  }
});

test('Im Testmodus kommt alles früh: erst Ente, Yeti und Schneemobil, gleich nach dem Lawinenabgang der Glider', () => {
  for (let s = 1; s < 16; s++) {
    const first = k => built(s, 20000, { mounts: 'soon' }).mounts.find(m => m.kind === k)?.x;
    assert.ok(first('duck') < 2200 && Math.max(first('yeti'), first('snowmobile')) < 8600 && first('glider') < 18500, `Seed ${s}: ${['duck', 'yeti', 'snowmobile', 'glider'].map(first)}`);
  }
});

test('Listen sind sortiert, alles Fahrbare liegt auf der Piste, Bäume stehen daneben', () => {
  for (const s of seeds) {
    const w = built(s, FAR, { mounts: true });
    for (const k of ['rocks', 'coins', 'mounts', 'decor']) for (let i = 1; i < w[k].length; i++) assert.ok(w[k][i].x >= w[k][i - 1].x, k);
    for (const k of ['rocks', 'coins', 'mounts', 'ramps', 'rails']) for (const o of w[k]) assert.ok(Math.abs(o.z) <= w.half(o.x ?? o.x0) + (k === 'rocks' ? 60 : -10), `${k} ${o.x ?? o.x0}: ${o.z}`);
    for (const d of w.decor) { if (!['warning', 'cross'].includes(d.kind)) assert.ok(Math.abs(d.z) > w.half(d.x) + 60, `${d.kind} ${d.z}`); assert.ok(Math.abs(w.groundAt(d.x, d.z) - d.y) < 1); }
    assert.ok(w.decor.some(d => d.z < 0) && w.decor.some(d => d.z > 0));
  }
});

test('Die ersten sechs Abschnitte zeigen alles, danach wiederholt sich nichts zu bald', () => {
  for (const s of seeds) {
    const z = built(s, 150000).zones.map(q => q.id); assert.deepEqual(z.slice(0, 6), ['grat', 'wand', 'bruch', 'schlucht', 'gletscher', 'wald']);
    for (let i = 3; i < z.length; i++) assert.ok(!z.slice(i - 3, i).includes(z[i]), `Seed ${s}: ${z}`);
    assert.ok(z.length > 12 && z.every(id => ZONES[id].name));
  }
});

test('Grat: beidseits Abgrund; Steilwand: eine Seite; Schlucht: Wände. Überall ohne Kante im Querschnitt', () => {
  for (const s of seeds) {
    const w = built(s, 90000), at = id => w.zones.find(z => z.id === id).x + 3000, down = x => [-1, 1].filter(e => w.drops(x, e)).length;
    assert.equal(down(2500), 2); assert.equal(down(at('wand')), 1); assert.equal(down(at('schlucht')), 0);
    assert.ok(w.side(2500, 900) < -500 && w.side(at('schlucht'), 700) > 500);
    for (const x of [2500, at('wand'), at('schlucht'), at('gletscher'), at('wald')]) for (let z = -1400; z < 1400; z += 2) assert.ok(Math.abs(w.side(x, z + 2) - w.side(x, z)) < 9, `${x} ${z}`);
  }
});

test('Der Eistunnel schließt sich zur Röhre; darin gibt es keine Spalten, und an Eisblöcken kommt man vorbei', () => {
  for (const s of seeds) {
    const w = built(s), pl = new Place(); pl.reset(w, new Course(s));
    for (const t of w.tunnels) {
      const x = Math.round((t.x0 + t.in + t.x1 - t.out) / 2); w.ensure(x + 2000); pl.course.at(x);
      assert.equal(w.roll(x), 1); assert.ok(Math.abs(w.half(x) - STRIP) < 1e-6); assert.equal(w.roll(t.x0 - 1), 0); assert.ok(['bruch', 'gletscher'].includes(w.zoneAt(x).id));
      for (const k of ['ramps', 'rails', 'gaps']) for (const o of w[k]) assert.ok((o.x1 ?? o.x) <= t.x0 + 100 || (o.x0 ?? o.x) >= t.x1 - 100, `Seed ${s}: ${k} im Tunnel`);
      const inside = w.rocks.filter(k => w.roll(k.x) === 1); for (const k of inside) assert.ok(inside.filter(o => Math.abs(o.x - k.x) < 200).reduce((n, o) => n + 2 * (24 * o.size + 22), 0) < STRIP, `Seed ${s}: kaum Platz bei ${k.x}`);
      const y = pl.base(x), a = pl.at(x, y, -STRIP), b = pl.at(x, y, STRIP), low = pl.at(x, y, 0);
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.01, 'Naht'); assert.ok(Math.abs(a[1] - low[1] - 2 * TUBE * S) < 0.01, 'Scheitel');
    }
  }
  assert.ok(Math.abs(around(STRIP + 10) + STRIP - 10) < 1e-9);
});

test('Im Raum gibt es nirgends Sprünge, auch nicht beim Einrollen', () => {
  for (const s of [1, 2, 3]) {
    const w = built(s), pl = new Place(); pl.reset(w, new Course(s)); const t = w.tunnels[0];
    for (const z of [-700, -460, -200, 0, 150, 400, 900]) { let p = null; for (let x = t.x0 - 300; x < t.x1 + 300; x += 10) { if (w.gapAt(x)) { p = null; continue; } const q = pl.skin(x, z); if (p) assert.ok(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 4.5, `Seed ${s} ${x} ${z}: ${Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])}`); p = q; } }
  }
});

test('Tore und Blankeis liegen auf der Piste, und kein Fels steht im Tor', () => {
  for (const s of seeds) { const w = built(s);
    for (const g of w.gates) { assert.ok(Math.abs(g.z) + g.w <= w.half(g.x) + 20, `${g.z}`); assert.ok(!w.rocks.some(k => Math.abs(k.x - g.x) < 60 && Math.abs(k.z - g.z) < g.w - 30), `Seed ${s} ${g.x}`); }
    for (const g of w.slicks) assert.ok(Math.abs(g.z) + g.w <= w.half(g.x0) + 20 && g.x1 > g.x0 + 200);
  }
});

test('Nach dem Gipfel kommt bald ein freies Stück, auf dem die Lawine losbrechen kann', () => {
  for (let s = 1; s <= 30; s++) { const w = built(s, 30000); assert.ok(w.calm > 3000 && w.calm < 16000, `Seed ${s}: ${w.calm}`); assert.ok(!w.gaps.some(g => g.x1 > w.calm && g.x0 < w.calm + 2000)); }
});

test('Rampen sind örtlich: In der Mitte geht es hoch, daneben bleibt die Piste glatt', () => {
  for (const s of seeds) for (const r of built(s).ramps) {
    const w = built(s, r.x1 + 200), half = w.half(r.x1), off = r.z > 0 ? r.z - r.w - SKIRT - 5 : r.z + r.w + SKIRT + 5;
    const rise = w.rampAt(r.x1, r.z);
    assert.ok(rise > 45 && rise < 140, `Höhe ${rise}`);
    assert.ok(w.slopeAt(r.x1 - 5, r.z) < -0.15, 'Absprung zeigt nach oben');
    assert.ok(w.groundAt(r.x1 + 1, r.z) - w.groundAt(r.x1, r.z) > 40, 'hinter der Kante ist Luft');
    for (let x = r.x0; x < r.x1; x += 10) assert.ok(Math.abs(w.groundAt(x + 10, off) - w.groundAt(x, off)) < 9);
    // links oder rechts bleibt Platz zum Vorbeifahren
    assert.ok(Math.max(half - (r.z + r.w + SKIRT), half + (r.z - r.w - SKIRT)) > 60);
  }
});

test('Felsreihen lassen immer eine Gasse, die man aus der vorigen erreicht', () => {
  for (const s of seeds) {
    const w = built(s), rows = [];
    for (const k of w.rocks) { const r = rows.at(-1); if (r && k.x - r[0].x < 90) r.push(k); else rows.push([k]); }
    assert.ok(rows.length > 14);
    let open = null, lastX = 0;
    for (const row of rows) {
      const free = []; const edge = w.half(row[0].x) - 30; for (let z = -edge; z <= edge; z += 5) if (row.every(k => Math.abs(k.z - z) > 24 * k.size + 22)) free.push(z);
      assert.ok(free.length * 5 >= 60, `Seed ${s}, ${row[0].x}: nur ${free.length * 5} breit`);
      const dx = row[0].x - lastX;
      if (open && dx < 700) assert.ok(free.some(z => open.some(o => Math.abs(o - z) < dx * 0.4)), `Seed ${s}, ${row[0].x}: Gasse nicht erreichbar`);
      open = free; lastX = row[0].x;
    }
  }
});

test('Felsen stehen auf festem Boden mit Abstand zu Abgründen, Rampen und Schienen', () => {
  for (const s of seeds) {
    const w = built(s);
    for (const r of w.rocks) {
      assert.ok(Math.abs(w.groundAt(r.x, r.z) - r.y) < 1);
      for (const g of w.gaps) assert.ok(r.x < g.x0 - 60 || r.x > g.x1 + 350, 'Fels zu nah am Abgrund');
      for (const o of [...w.rails, ...w.ramps]) assert.ok(r.x < o.x0 - 100 || r.x > o.x1 + 100 || Math.abs(r.z - o.z) > (o.w ?? 0) + 100);
    }
  }
});

test('Schienen liegen über dem Boden und sind per Sprung erreichbar', () => {
  for (const s of seeds) { const w = built(s); for (const r of w.rails) {
    for (let x = r.x0; x <= r.x1; x += 10) { const g = w.groundAt(x, r.z); if (g !== null) assert.ok(g - (r.y0 + (r.y1 - r.y0) * (x - r.x0) / (r.x1 - r.x0)) > 20); }
    assert.ok(w.groundAt(r.x0, r.z) - r.y0 < 85);
  } }
});

test('Wer eine Schiene über einem Abgrund verfehlt, landet noch davor und kann springen', () => {
  let n = 0;
  for (let s = 1; s <= 60; s++) { const w = built(s); for (const r of w.rails) for (const g of w.gaps) if (g.x0 > r.x0 && g.x0 < r.x1) {
    n++; assert.ok(g.x0 - r.x0 >= 590, `Seed ${s}: ${g.x0 - r.x0}`); assert.ok(g.x1 - g.x0 <= 270); assert.ok(r.x1 > g.x1 + 40);
  } }
  assert.ok(n > 3, `${n}`);
});

test('Abgründe gehen über die ganze Breite und haben vorher genug Auslauf hinter Rampen', () => {
  for (let s = 1; s <= 20; s++) { const w = built(s); for (const g of w.gaps) {
    const mid = (g.x0 + g.x1) / 2;
    for (const z of [-900, -300, 0, 300, 900]) assert.equal(w.groundAt(mid, z), null);
    assert.equal(w.gapAt(mid), g); assert.equal(w.gapAt(g.x0 - 50), null);
    for (const r of w.ramps) assert.ok(g.x0 < r.x1 || g.x0 - r.x1 >= 1690, `Seed ${s}: ${g.x0 - r.x1}`);
  } }
});

test('Münzen schweben nie im Schnee', () => {
  for (const s of seeds) { const w = built(s); for (const c of w.coins) { const g = w.groundAt(c.x, c.z); assert.ok(g === null || c.y <= g - 20, `${c.y} ${g}`); } }
});

test('Aufräumen gibt Speicher frei, ohne die Strecke vor uns zu ändern', () => {
  const w = built(4), y = w.groundAt(50005, 50), k = w.slopeAt(50005, 50);
  w.trim(50000);
  assert.equal(w.groundAt(50005, 50), y); assert.equal(w.slopeAt(50005, 50), k);
  for (const l of LISTS) for (const o of w[l]) assert.ok((o.x1 ?? o.x) >= 50000);
  assert.ok(w.heights.length < 3000);
});

test('Münzen führen nie in einen Felsen, auch nicht im Eistunnel und vor Toren', () => {
  for (let s = 1; s <= 40; s++) {
    const w = built(s, 90000);
    for (const k of w.rocks) for (const c of w.coins) if (Math.abs(c.x - k.x) < 70 && c.y > k.y - 90) assert.ok(Math.abs(w.roll(k.x) === 1 ? around(c.z - k.z) : c.z - k.z) > 24 * k.size + 14, `Seed ${s} ${k.x | 0}: ${(c.z - k.z) | 0}`);
    for (const t of w.tunnels) for (const k of w.rocks) if (w.roll(k.x) === 1 && Math.abs(k.z) < 300) assert.ok(Math.abs(k.z) > 110, `Seed ${s}: Block ${k.z} auf der Linie der Münzen`);
  }
});

test('Der Rand wandert am Tunneleingang stetig, niemand wird zur Seite versetzt', () => {
  for (const s of seeds) { const w = built(s); for (const t of w.tunnels) for (const e of [-1, 1]) for (let x = t.x0 - 300; x < t.x1 + 300; x += 5) { const a = w.limit(x, e), b = w.limit(x + 5, e); if (a < 1000 && b < 1000) assert.ok(a - b < 6, `Seed ${s} ${x}: ${a} → ${b}`); } }
});
