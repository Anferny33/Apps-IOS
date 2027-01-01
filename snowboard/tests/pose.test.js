import test from 'node:test';
import assert from 'node:assert/strict';
import { POSES, Puppet, leg, trailPoint, THIGH, SHIN } from '../js/pose.js';

test('Das Bein reicht vom Hüftgelenk genau bis zum Knöchel, das Knie bleibt verbunden', () => {
  for (const [ax, ay] of [[4, 12], [-6, 9], [0, 13]]) for (const bend of [1, -1]) {
    const l = leg(0, 0, ax, ay, bend);
    assert.ok(Math.abs(Math.hypot(l.kx, l.ky) - THIGH) < 1e-6);
    assert.ok(Math.abs(l.kx - Math.sin(l.shin) * SHIN - ax) < 1e-6 && Math.abs(l.ky + Math.cos(l.shin) * SHIN - ay) < 1e-6);
  }
});

test('Unerreichbare Füße ergeben ein gestrecktes Bein statt eines Fehlers', () => {
  for (const [x, y] of [[0, 90], [0, 0], [-60, 3]]) assert.ok(Object.values(leg(0, 0, x, y, 1)).every(Number.isFinite));
});

test('Haltungswechsel laufen weich und kommen an, auch nach einem langen Aussetzer', () => {
  const p = new Puppet('ride'); let last = p.p.hy, jump = 0;
  for (let i = 0; i < 120; i++) { p.update('grab', 1 / 60); jump = Math.max(jump, Math.abs(p.p.hy - last)); last = p.p.hy; }
  assert.ok(jump < Math.abs(POSES.grab.hy - POSES.ride.hy) * 0.5, `Sprung ${jump}`);
  for (const k of Object.keys(POSES.grab)) assert.ok(Math.abs(p.p[k] - POSES.grab[k]) < 0.05, k);
  p.update('air', 30);
  assert.ok(Object.values(p.p).every(v => Math.abs(v) < 100));
});

test('Das Gefolge rutscht gleichmäßig, auch wenn Bildtakt und Tempo schwanken', () => {
  const path = [], steps = []; let x = 0, last = null;
  for (let i = 0; i < 300; i++) {
    const v = (400 + 150 * Math.sin(i / 40)) * (1 / 60) * (i % 2 ? 1.15 : 0.85);
    x += v; path.unshift({ x, y: x * 0.3, a: 0.3 });
    const p = trailPoint(path, 146);
    if (last && p) steps.push((p.x - last.x) / v);
    last = p;
  }
  assert.ok(Math.min(...steps) > 0.5 && Math.max(...steps) < 1.6, `${Math.min(...steps)} bis ${Math.max(...steps)}`);
  assert.equal(trailPoint([{ x: 0, y: 0, a: 0 }], 50), null);
});
