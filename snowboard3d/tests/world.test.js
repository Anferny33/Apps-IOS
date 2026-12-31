import test from 'node:test';
import assert from 'node:assert/strict';
import { World, HALF, LIMIT, SKIRT } from '../js/world.js';

const FAR = 60000, seeds = [1, 2, 3, 4, 5, 6];
const built = (seed, x = FAR, course) => { const w = new World(seed, course); w.ensure(x); return w; };
const LISTS = ['rocks', 'ramps', 'rails', 'coins', 'mounts', 'gaps', 'decor'];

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
    assert.ok(mean > 0.2 && mean < 0.5, `Seed ${s}: ${mean}`);
    for (const k of LISTS) if (k !== 'mounts') assert.ok(w[k].length > 2, `Seed ${s}: ${k}`);
    for (const k of ['rocks', 'gaps', 'rails', 'ramps']) for (const o of w[k]) assert.ok((o.x ?? o.x0) > 700);
  }
});

test('Reittiere gibt es nur auf Wunsch', () => {
  assert.equal(built(1).mounts.length, 0);
  assert.deepEqual([...new Set(built(1, FAR, { mounts: true }).mounts.map(m => m.kind))].sort(), ['duck', 'glider', 'snowmobile', 'yeti']);
});

test('Listen sind sortiert, alles Fahrbare liegt auf der Piste, Bäume stehen daneben', () => {
  for (const s of seeds) {
    const w = built(s, FAR, { mounts: true });
    for (const k of ['rocks', 'coins', 'mounts', 'decor']) for (let i = 1; i < w[k].length; i++) assert.ok(w[k][i].x >= w[k][i - 1].x, k);
    for (const k of ['rocks', 'coins', 'mounts', 'ramps', 'rails']) for (const o of w[k]) assert.ok(Math.abs(o.z) <= HALF - 10, `${k}: ${o.z}`);
    for (const d of w.decor) { if (d.kind !== 'warning') assert.ok(Math.abs(d.z) > LIMIT + 90, // Äste ragen nicht vor die Kamera
      `${d.kind} ${d.z}`); assert.ok(Math.abs(w.groundAt(d.x, d.z) - d.y) < 1); }
    assert.ok(w.decor.some(d => d.z < 0) && w.decor.some(d => d.z > 0));
  }
});

test('Der Tiefschnee am Rand steigt an, und zwar ohne Kante', () => {
  const w = built(1);
  assert.equal(w.groundAt(200, HALF), w.groundAt(200, 0));
  assert.ok(w.groundAt(200, LIMIT) < w.groundAt(200, 0) - 20);
  for (let z = 0; z < 1000; z += 2) assert.ok(Math.abs(w.groundAt(200, z + 2) - w.groundAt(200, z)) < 2.6, `${z}`);
});

test('Rampen sind örtlich: In der Mitte geht es hoch, daneben bleibt die Piste glatt', () => {
  for (const s of seeds) for (const r of built(s).ramps) {
    const w = built(s, r.x1 + 200), off = Math.abs(r.z) < 60 ? HALF - 5 : -Math.sign(r.z) * 100;
    const rise = w.groundAt(r.x1, off) - w.groundAt(r.x1, r.z);
    assert.ok(rise > 45 && rise < 140, `Höhe ${rise}`);
    assert.ok(w.slopeAt(r.x1 - 5, r.z) < -0.15, 'Absprung zeigt nach oben');
    assert.ok(w.groundAt(r.x1 + 1, r.z) - w.groundAt(r.x1, r.z) > 40, 'hinter der Kante ist Luft');
    for (let x = r.x0; x < r.x1; x += 10) assert.ok(Math.abs(w.groundAt(x + 10, off) - w.groundAt(x, off)) < 9);
    // links oder rechts bleibt Platz zum Vorbeifahren
    assert.ok(Math.max(HALF - (r.z + r.w + SKIRT), HALF + (r.z - r.w - SKIRT)) > 60);
  }
});

test('Felsreihen lassen immer eine Gasse, die man aus der vorigen erreicht', () => {
  for (const s of seeds) {
    const w = built(s), rows = [];
    for (const k of w.rocks) { const r = rows.at(-1); if (r && k.x - r[0].x < 90) r.push(k); else rows.push([k]); }
    assert.ok(rows.length > 14);
    let open = null, lastX = 0;
    for (const row of rows) {
      const free = []; for (let z = -230; z <= 230; z += 5) if (row.every(k => Math.abs(k.z - z) > 24 * k.size + 22)) free.push(z);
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
      for (const o of [...w.rails, ...w.ramps]) assert.ok(r.x < o.x0 - 100 || r.x > o.x1 + 100);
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
  for (let s = 1; s <= 20; s++) { const w = built(s); for (const r of w.rails) for (const g of w.gaps) if (g.x0 > r.x0 && g.x0 < r.x1) {
    n++; assert.ok(g.x0 - r.x0 >= 590, `Seed ${s}: ${g.x0 - r.x0}`); assert.ok(g.x1 - g.x0 <= 270); assert.ok(r.x1 > g.x1 + 40);
  } }
  assert.ok(n > 20, `${n}`);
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
