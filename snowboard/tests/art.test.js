import test from 'node:test';
import assert from 'node:assert/strict';
import { ATLAS, MAP_ATLAS } from '../js/atlas.js';
import * as art from '../js/art.js';
import { RUMMEL_ATLAS } from '../js/rummel-atlas.js';
import { POSES, STUNT_POSE } from '../js/pose.js';
import { TRICKS } from '../js/tricks.js';
import { BOARDS, HEROES } from '../js/progress.js';
import { MAPS } from '../js/maps.js';
import { SCHNEE_ATLAS } from '../js/schnee-atlas.js';
import { existsSync } from 'node:fs';
import { WEAR, FIT, RIM, seat } from '../js/wear.js';
import { WEAR_ATLAS } from '../js/wear-atlas.js';
import { FIGUREN_ATLAS, BALLON_ATLAS } from '../js/figuren-atlas.js';

/** Zeichenfläche, die nur mitschreibt, welche Ausschnitte benutzt werden. */
function recorder() {
  const used = [];
  const c = new Proxy({}, {
    get: (_, k) => k === 'drawImage' ? (_img, x, y, w, h, ...to) => used.push({ x, y, w, h, to }) : () => ({ addColorStop() {} }),
    set: () => true,
  });
  return { c, used };
}
const cuts = new Set([...Object.values(ATLAS), WEAR_ATLAS['ice-head']].map(s => `${s.x},${s.y},${s.w},${s.h}`));

test('Jede Figur in jeder Haltung und Größe findet ihr Bild im Bogen', () => {
  const { c, used } = recorder();
  for (let i = 0; i < 40; i++) { art.pine(c, 1, i * 37.5); art.rock(c, 1, i * 37.5); art.coin(c, i * 0.17); art.yeti(c, i * 0.09 - 1); }
  for (const [i, name] of Object.keys(POSES).entries()) {
    let neck; art.rider(c, POSES[name], { board: BOARDS[i % BOARDS.length].id, seated: name === 'sit', scarf: HEROES[0].scarf, tail: (_, n) => { neck = n; } });
    assert.ok(Number.isFinite(neck.x) && Number.isFinite(neck.y), name);
    for (const h of HEROES.filter(x => !FIGUREN_ATLAS[`${x.look}head`])) art.rider(c, POSES[name], { ...h, rocket: i * 0.05 });
  }
  for (let i = 0; i < 12; i++) assert.ok(art.duck(c, i * 0.37 - 2) < 0);
  art.herd(c, 1, 0.3);
  for (let i = 0; i < 8; i++) art.glider(c, i * 0.2);
  art.rider(c, POSES.ride, { launcher: 0.5 }); art.shell(c, 0.3); art.boom(c, 0.3);
  for (const h of HEROES.filter(x => !FIGUREN_ATLAS[`${x.look}head`])) art.sprite(c, `power-${h.power}`);
  art.canopy(c, 0.5); art.sprite(c, 'moon');
  art.iceBridge(c, { x0: 0, y0: 0, x1: 200, y1: 90 }, 0.5);
  art.yeti(c, null, 1); art.snowmobile(c, 1);
  for (const f of ['cabin', 'snowman', 'fence', 'warning']) art[f](c);
  for (let i = 0; i < 4; i++) { art.sprite(c, `puff${i}`); art.sprite(c, `cloud${i}`); }
  const scarf = new Set(HEROES.map(h => WEAR_ATLAS[`${h.scarf}-wrap`]).map(s => `${s.x},${s.y},${s.w},${s.h}`));
  assert.deepEqual(new Set(used.map(u => `${u.x},${u.y},${u.w},${u.h}`).filter(k => !scarf.has(k))), cuts);
  assert.ok(used.every(u => u.to.every(Number.isFinite)));
});

test('Jede weitere Map tauscht genau ihre eigenen Gegenstände aus', () => {
  for (const { id, look } of MAPS) {
    art.useTheme(id, look);
    const { c, used } = recorder(), own = id === 'rummel' ? RUMMEL_ATLAS : SCHNEE_ATLAS[id] ? SCHNEE_ATLAS[id] : MAP_ATLAS[id] ?? {};
    for (let i = 0; i < 40; i++) { art.pine(c, 1, i * 37.5); art.rock(c, 1, i * 37.5); }
    for (const f of ['cabin', 'snowman', 'fence', 'warning']) art[f](c);
    if (!SCHNEE_ATLAS[id]) for (let i = 0; i < 4; i++) art.sprite(c, `puff${i}`);
    if (look.lava) art.geyser(c, 0.4); if (['rummel', 'gipfel', 'ski', 'globus'].includes(id)) art.balloons(c);
    const key = s => `${s.x},${s.y},${s.w},${s.h}`, hit = new Set(used.map(key));
    for (const [n, s] of Object.entries(own)) assert.ok(hit.has(key(s)), `${id}: ${n} fehlt`);
    if (id !== 'berg') assert.equal(hit.size, Object.keys(own).length, id);
    for (const n of ['far', 'forest', 'snow']) assert.ok(existsSync(new URL(`../assets/${id === 'berg' ? '' : `${id}-`}${n}.webp`, import.meta.url)), `${id}-${n}`);
    assert.ok(existsSync(new URL(`../assets/map-${id}.webp`, import.meta.url)));
  }
  art.useTheme('berg', MAPS[0].look);
});

test('Jede Mütze liegt mit beiden Enden am Kopf auf: von vorn, grinsend und von hinten, nie schief oder viel zu groß', () => {
  for (const { id } of WEAR.filter(w => w.slot === 'hat')) for (const h of HEROES) for (const view of ['rim', 'cool', 'rear']) {
    const at = FIT[h.look][view], rim = RIM[id], name = `${id} ${h.id} ${view}`; assert.ok(rim && at, name);
    const s = seat(rim, at), put = (x, y) => [s.x + (x * Math.cos(s.turn) - y * Math.sin(s.turn)) * s.size, s.y + (x * Math.sin(s.turn) + y * Math.cos(s.turn)) * s.size];
    [...put(rim[0], rim[1]), ...put(rim[2], rim[3])].forEach((v, i) => assert.ok(Math.abs(v - at[i]) < 1e-6, name));
    assert.ok(s.size > 0.5 && s.size < 1.3 && Math.abs(Math.atan2(at[3] - at[1], at[2] - at[0])) < (view === 'cool' ? 0.01 : 0.16), `${name}: ${s.size}`);
  }
});

test('Kleidung passt auf jede Figur, und jedes Bild daraus wird gebraucht', () => {
  const { c, used } = recorder(), ids = slot => [undefined, ...WEAR.filter(w => w.slot === slot).map(w => w.id)];
  for (const h of HEROES) {
    assert.ok(FIT[h.look], h.name);
    for (const hat of ids('hat')) for (const goggles of ids('goggles')) art.rider(c, POSES.ride, { look: h.look, outfit: { hat, goggles } });
    for (const jacket of ids('jacket')) art.rider(c, POSES.ride, { look: h.look, outfit: { jacket } });
  }
  for (const h of HEROES) for (const hat of [undefined, ids('hat')[1]]) for (let q = 0; q <= 1; q += 0.1) art.rider(c, POSES.twist, { look: h.look, outfit: { hat }, stunt: { id: 'dreher', phase: q } });
  for (const h of HEROES) for (const hat of ids('hat')) for (const cool of [0.05, 0.35, 0.9]) art.rider(c, POSES.cool, { look: h.look, outfit: { hat }, cool });
  for (const id of [...HEROES.map(h => h.scarf), ...ids('scarf').slice(1)]) art.rider(c, POSES.ride, { scarf: id, tail: art.restTail(id) });
  const hit = new Set(used.map(u => `${u.x},${u.y},${u.w},${u.h}`));
  for (const [n, s] of Object.entries(WEAR_ATLAS)) if (n.endsWith('-tail')) { // in Scheiben gemalt: zusammen das ganze Bild, nie darüber hinaus
    const parts = used.filter(u => u.y === s.y && u.h === s.h && u.x >= s.x - 0.01 && u.x < s.x + s.w);
    assert.ok(parts.length && Math.abs(Math.min(...parts.map(u => u.x)) - s.x) < 0.01 && Math.abs(Math.max(...parts.map(u => u.x + u.w)) - s.x - s.w) < 0.01, n);
  } else assert.ok(hit.has(`${s.x},${s.y},${s.w},${s.h}`), `${n} wird nie gezeichnet`);
  for (const w of WEAR) assert.ok(WEAR_ATLAS[w.id] || WEAR_ATLAS[`${w.id}-torso`] || (WEAR_ATLAS[`${w.id}-wrap`] && WEAR_ATLAS[`${w.id}-tail`]), w.id);
  assert.ok(used.every(u => u.to.every(Number.isFinite)));
});

test('Jeder Trick hat eine Haltung und lässt sich in jeder Phase zeichnen', () => {
  const { c, used } = recorder();
  for (const { id } of TRICKS) { assert.ok(POSES[STUNT_POSE[id]], id); for (let p = 0; p <= 1; p += 0.05) { art.rider(c, POSES[STUNT_POSE[id]], { board: 'klassik', stunt: { id, phase: p } }); } }
  assert.ok(used.every(u => u.to.every(Number.isFinite)));
});

test('Die Ausschnitte überlappen sich nicht', () => {
  for (const all of [ATLAS, WEAR_ATLAS, ...Object.values(MAP_ATLAS)].map(Object.entries)) for (const [a, p] of all) for (const [b, q] of all) {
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

test('Drehung: beginnt und endet von vorn, zeigt dazwischen den Rücken und wird nie zur Linie', () => {
  for (const q of [0, 1]) { const w = art.whirl(q); assert.deepEqual([w.face, w.back, Math.round(w.flat)], [1, false, 1]); }
  assert.ok(art.whirl(0.5).back); const seen = new Set();
  for (let q = 0; q <= 1; q += 0.01) { const w = art.whirl(q); assert.ok(Math.abs(w.flat) >= 0.28 && w.wide >= 0.83); seen.add(`${w.face}${w.back}`); }
  assert.equal(seen.size, 4);
});

test('Geheime Figuren: alle Teile, jede Haltung, jede Mütze; Ballon auf jeder Map', () => {
  const { c, used } = recorder(), own = new Set(Object.values(FIGUREN_ATLAS).map(s => `${s.x},${s.y},${s.w},${s.h}`)), secret = HEROES.filter(h => FIGUREN_ATLAS[`${h.look}head`]);
  assert.equal(secret.length, 9); assert.ok(existsSync(new URL('../assets/figuren.webp', import.meta.url)));
  for (const h of secret) {
    assert.ok(FIT[h.look], h.id); if (h.secret) { assert.ok(h.riddle && h.price === Infinity); assert.ok(MAPS.some(m => m.id === h.secret.map)); } else assert.ok(h.price < 5000);
    for (const pose of Object.values(POSES)) for (const hat of [undefined, 'hat-cowboy']) for (const cool of [0, 0.4]) for (const back of [false, true]) art.rider(c, pose, { look: h.look, scarf: h.scarf, outfit: { hat }, cool, back });
  }
  for (const h of secret) { art.sprite(c, `power-${h.power}`); art.sprite(c, `${h.look}rear`); } art.sprite(c, 'schneeball'); art.sprite(c, 'glocke'); art.sprite(c, 'feder'); art.rider(c, POSES.air, { look: 'robo-', jet: { t: 1, full: true } }); art.rider(c, POSES.wings, { look: 'ikarus-', wings: { open: 1, beat: 0.5 } });
  const seen = new Set(used.map(u => `${u.x},${u.y},${u.w},${u.h}`)); for (const k of own) assert.ok(seen.has(k), k);
  for (const { id } of MAPS) { assert.ok(BALLON_ATLAS[id].ballon.w > 100); assert.ok(existsSync(new URL(`../assets/ballon-${id}.webp`, import.meta.url))); }
});
