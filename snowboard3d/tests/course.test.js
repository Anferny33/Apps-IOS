import test from 'node:test';
import assert from 'node:assert/strict';
import { Course } from '../js/course.js';

const FAR = 60000, seeds = [1, 2, 3, 4, 5, 6];
const built = s => { const c = new Course(s); c.ensure(FAR); return c; };

test('Am Start liegt der Fahrer im Ursprung und blickt geradeaus', () => {
  const p = new Course(3).at(0);
  assert.ok(Math.hypot(p.x, p.z) < 1e-6 && p.th === 0 && p.k === 0);
  const [x, z] = new Course(3).place(100, 40);
  assert.ok(Math.abs(x - 40) < 1e-6 && Math.abs(z + 100) < 1e-6, 'rechts ist +x, vorn ist -z');
});

test('Gleicher Zufallswert ergibt dieselben Kurven, egal in welchen Stücken gebaut wird', () => {
  const a = built(7), b = new Course(7); for (let s = 0; s <= FAR; s += 777) b.ensure(s);
  for (let s = 0; s < FAR; s += 501) assert.deepEqual(a.at(s), b.at(s));
  assert.notDeepEqual(built(8).at(20000), a.at(20000));
});

test('Die Piste windet sich, dreht aber nie um, und Kurven sind weit genug für den Rand daneben', () => {
  for (const s of seeds) {
    const c = built(s); let left = 0, right = 0;
    for (let x = 0; x < FAR; x += 20) {
      const p = c.at(x);
      assert.ok(Math.abs(p.th) < 1.05, `Seed ${s}: ${p.th}`);
      assert.ok(Math.abs(p.k) < 1 / 1050, `Seed ${s}: Radius ${1 / Math.abs(p.k)}`);
      if (p.k > 4e-4) right++; if (p.k < -4e-4) left++;
    }
    assert.ok(left > 100 && right > 100, `Seed ${s}: ${left} links, ${right} rechts`);
  }
});

test('Streckenmeter bleiben in 3D gleich lang und der Verlauf hat keine Sprünge', () => {
  const c = built(2); let last = c.at(0);
  for (let s = 10; s < 20000; s += 10) {
    const p = c.at(s), d = Math.hypot(p.x - last.x, p.z - last.z);
    assert.ok(Math.abs(d - 10) < 0.05, `${s}: ${d}`);
    assert.ok(Math.abs(p.th - last.th) < 0.02);
    last = p;
  }
});

test('Aufräumen ändert den Verlauf vor uns nicht', () => {
  const c = built(4), p = c.at(59000); c.trim(58000);
  assert.deepEqual(c.at(59000), p); assert.ok(c.pts.length < 800);
});
