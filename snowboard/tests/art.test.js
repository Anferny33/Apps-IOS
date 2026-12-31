import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS } from '../js/atlas.js';
import * as art from '../js/art.js';
import { POSES } from '../js/pose.js';
import { BOARDS, HEROES } from '../js/progress.js';

/** Zeichenfläche, die nur mitschreibt, welche Ausschnitte benutzt werden. */
function recorder() {
  const used = [];
  const c = new Proxy({}, {
    get: (_, k) => k === 'drawImage' ? (_img, x, y, w, h, ...to) => used.push({ x, y, w, h, to }) : () => ({ addColorStop() {} }),
    set: () => true,
  });
  return { c, used };
}
const cuts = new Set(Object.values(ATLAS).map(s => `${s.x},${s.y},${s.w},${s.h}`));

test('Jede Figur in jeder Haltung und Größe findet ihr Bild im Bogen', () => {
  const { c, used } = recorder();
  for (let i = 0; i < 40; i++) { art.pine(c, 1, i * 37.5); art.rock(c, 1, i * 37.5); art.coin(c, i * 0.17); art.yeti(c, i * 0.09 - 1); }
  for (const [i, name] of Object.keys(POSES).entries()) {
    const neck = art.rider(c, POSES[name], { board: BOARDS[i % BOARDS.length].id, seated: name === 'sit' });
    assert.ok(Number.isFinite(neck.x) && Number.isFinite(neck.y), name);
    for (const h of HEROES) art.rider(c, POSES[name], { ...h, rocket: i * 0.05 });
  }
  for (let i = 0; i < 12; i++) assert.ok(art.duck(c, i * 0.37 - 2) < 0);
  art.herd(c, 1, 0.3);
  for (let i = 0; i < 8; i++) art.glider(c, i * 0.2);
  art.rider(c, POSES.ride, { launcher: 0.5 }); art.shell(c, 0.3); art.boom(c, 0.3);
  for (const h of HEROES) art.sprite(c, `power-${h.power}`);
  art.canopy(c, 0.5); art.sprite(c, 'moon');
  art.iceBridge(c, { x0: 0, y0: 0, x1: 200, y1: 90 }, 0.5);
  art.yeti(c, null, 1); art.snowmobile(c, 1);
  for (const f of ['cabin', 'snowman', 'fence', 'warning']) art[f](c);
  for (let i = 0; i < 4; i++) { art.sprite(c, `puff${i}`); art.sprite(c, `cloud${i}`); }
  assert.deepEqual(new Set(used.map(u => `${u.x},${u.y},${u.w},${u.h}`)), cuts);
  assert.ok(used.every(u => u.to.every(Number.isFinite)));
});

test('Die Ausschnitte überlappen sich nicht', () => {
  const all = Object.entries(ATLAS);
  for (const [a, p] of all) for (const [b, q] of all) {
    if (a < b) assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `${a} und ${b}`);
  }
});

test('Gespiegelte Bilder werden wirklich gespiegelt', () => {
  const calls = [];
  const c = new Proxy({}, { get: (_, k) => (...a) => calls.push([k, ...a]), set: () => true });
  art.sprite(c, 'launcher', -0.5, 0.5);
  assert.deepEqual(calls.find(x => x[0] === 'scale'), ['scale', -1, 1]);
  assert.ok(calls.find(x => x[0] === 'drawImage').at(-2) > 0, 'keine negative Breite');
});
