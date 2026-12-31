import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/world.js';

const FAR = 60000;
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
    assert.ok(mean > 0.2 && mean < 0.5, `Seed ${s}: ${mean}`);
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
  assert.ok(w.heights.length < 3000);
});

test('Hinter jeder Schanze bleibt genug Auslauf vor dem nächsten Abgrund', () => {
  for (let s = 1; s <= 30; s++) {
    const w = built(s), lips = [];
    for (let i = 1; i < w.slopes.length; i++) if (w.slopes[i - 1] < -0.2 && w.slopes[i] > 0.3 && w.heights[i] != null) lips.push((w.base + i) * 10);
    assert.ok(lips.length > 5);
    for (const g of w.gaps) for (const l of lips) assert.ok(g.x0 < l || g.x0 - l >= 1690, `Seed ${s}: ${g.x0 - l}`);
  }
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
