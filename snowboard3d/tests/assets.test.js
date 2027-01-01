// Modelle und Dateien: vollständig, in sich stimmig und innerhalb der Grenzwerte
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import DATA from '../assets/modelle.js';
import RIDES from '../assets/reittiere.js';
import { HEROES } from '../js/heroes.js';

const root = new URL('../', import.meta.url).pathname;
const FIGURES = Object.fromEntries(await Promise.all(HEROES.map(async h => [h.id, (await import(`../assets/${h.id}.js`)).default])));
const MOUNTS = { yeti: 6000, snowmobile: 6000, duck: 1600, glider: 5000 }; // Dreiecke höchstens; von den Enten fahren bis zu sieben mit
const raw = s => Buffer.from(s, 'base64');

test('Jedes Netz ist vollständig und verweist nur auf eigene Ecken', () => {
  for (const name of ['tanne0', 'tanne1', 'tanne2', 'fels', 'huette', 'huette1', ...Object.keys(FIGURES), ...Object.keys(MOUNTS)]) {
    const d = DATA[name] ?? FIGURES[name] ?? RIDES[name]; assert.ok(d, name);
    const i = raw(d.i), idx = new Uint16Array(i.buffer, i.byteOffset, i.length / 2);
    assert.equal(raw(d.p).length, d.n * 6, name + ' Punkte'); assert.equal(raw(d.u).length, d.n * 4, name + ' Bildlage'); assert.equal(raw(d.d).length, d.n * 3, name + ' Richtungen');
    assert.equal(idx.length % 3, 0, name); assert.ok(idx.every(k => k < d.n), name + ' Verweise');
  }
});

test('Jede Figur bleibt beim Dreiecksziel, und jede Ecke hängt ganz an ihren Knochen', () => {
  for (const [name, d] of Object.entries(FIGURES)) {
    const b = raw(d.b), w = raw(d.w);
    assert.ok(raw(d.i).length / 6 <= 12000, name);
    assert.equal(b.length, d.n * 4); assert.equal(w.length, d.n * 4);
    for (let k = 0; k < d.n; k++) { const sum = w[k * 4] + w[k * 4 + 1] + w[k * 4 + 2] + w[k * 4 + 3]; assert.ok(Math.abs(sum - 255) <= 2, `${name}, Ecke ${k}: ${sum}`); }
    assert.ok(b.every(k => k < 13), name); assert.equal(d.neck.length, 5);
  }
});

test('Jedes Reittier bleibt beim Dreiecksziel, und jede Ecke hängt ganz an seinen Gelenken', () => {
  assert.deepEqual(Object.keys(RIDES).sort(), Object.keys(MOUNTS).sort());
  for (const [name, d] of Object.entries(RIDES)) {
    const b = raw(d.b), w = raw(d.w);
    assert.ok(raw(d.i).length / 6 <= MOUNTS[name], name); assert.equal(b.length, d.n * 4); assert.equal(w.length, d.n * 4);
    for (let k = 0; k < d.n; k++) { const sum = w[k * 4] + w[k * 4 + 1] + w[k * 4 + 2] + w[k * 4 + 3]; assert.ok(Math.abs(sum - 255) <= 2, `${name}, Ecke ${k}: ${sum}`); }
    assert.ok(b.every(k => k < d.bones.length), name); assert.ok(existsSync(`${root}assets/ritt-${name}.webp`), name);
  }
});

test('Alle Figuren haben dieselben Gelenke in derselben Reihenfolge, damit jede Haltung für alle passt', () => {
  const names = FIGURES.kind.bones.map(b => b[0]);
  for (const [name, d] of Object.entries(FIGURES)) {
    assert.deepEqual(d.bones.map(b => b[0]), names, name);
    const at = Object.fromEntries(d.bones.map(([n, x, y]) => [n, [x, y]]));
    assert.ok(at.hips[1] < at.chest[1] && at.chest[1] < at.head[1] && at.armL[0] > 0 && at.armR[0] < 0 && at.thighL[1] > at.shinL[1] && at.shinL[1] > at.footL[1], name);
  }
});

test('Zum Start lädt nur eine Figur, die übrigen erst bei der Auswahl', () => {
  for (const f of readdirSync(root + 'js')) for (const h of HEROES) assert.ok(!readFileSync(`${root}js/${f}`, 'utf8').includes(`assets/${h.id}.`), `${f} bindet ${h.id} fest ein`);
});

test('Alles zusammen bleibt weit unter 15 MB Download und kommt ohne GLB-Dateien aus', () => {
  let sum = statSync(root + 'index.html').size + statSync(root + 'style.css').size;
  for (const dir of ['js', 'assets', 'vendor']) for (const f of readdirSync(root + dir)) { sum += statSync(`${root}${dir}/${f}`).size; assert.ok(!/\.(glb|gltf|wasm)$/.test(f), f); }
  assert.ok(sum < 6e6, (sum / 1e6).toFixed(1) + ' MB');
  const look = ['look', 'effects', 'view', 'rider', 'terrain', 'props', 'gear', 'powers', 'mounts'].map(f => readFileSync(`${root}js/${f}.js`, 'utf8')).join('\n');
  const there = readdirSync(root + 'assets');
  for (const [, n] of look.matchAll(/picture\('([a-z]+)'/g)) assert.ok(there.includes(n + '.webp'), n);
});
