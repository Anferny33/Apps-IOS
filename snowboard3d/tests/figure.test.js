import test from 'node:test';
import assert from 'node:assert/strict';
import { POSES, POWER_POSE, KEYS, Puppet, knee, blend, upper } from '../js/figure.js';
import { POWERS } from '../js/game.js';

const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('Jede Haltung setzt jedes Gelenk', () => { for (const [n, p] of Object.entries(POSES)) for (const k of KEYS) assert.ok(Number.isFinite(p[k]), `${n}.${k}`); });

test('Die Figur kommt nach einem Stoß in der Haltung zur Ruhe, egal wie viele Bilder je Sekunde', () => {
  for (const fps of [30, 60, 120]) {
    const p = new Puppet('air'); p.kick(1);
    for (let i = 0; i < fps * 2; i++) p.update(POSES.ride, 1 / fps);
    for (const k of KEYS) assert.ok(Math.abs(p.p[k] - POSES.ride[k]) < 0.01, `${fps}: ${k} ${p.p[k]}`);
  }
});

test('Auch die härteste Landung drückt die Hüfte nicht in die Stiefel', () => {
  const p = new Puppet('ride'); let low = 1; p.kick(1.6);
  for (let i = 0; i < 60; i++) { p.update(POSES.ride, 1 / 60); low = Math.min(low, p.p.hy); }
  assert.ok(low >= 0.17, `${low}`); assert.ok(low < 0.24, `federt sichtbar: ${low}`);
});

test('Das Knie hält beide Beinlängen ein und zeigt nach vorn', () => {
  for (const y of [0.05, 0.09, 0.13, 0.16]) {
    const h = [0, y, 0], a = [0.02, 0, 0.03], { knee: k, stretch } = knee(h, a, 0.085, 0.08, [1, 0, 0]);
    assert.ok(Math.abs(dist(h, k) - 0.085 * stretch) < 1e-6 && Math.abs(dist(k, a) - 0.08 * stretch) < 1e-6, `${y}`); assert.ok(k[0] > 0);
  }
});

test('Reicht das Bein nicht bis zum Knöchel, wird es gestreckt statt abgerissen', () => {
  const { knee: k, stretch } = knee([0, 0.4, 0], [0, 0, 0], 0.085, 0.08, [1, 0, 0]);
  assert.ok(stretch > 2); assert.ok(k.every(Number.isFinite)); assert.ok(Math.abs(dist(k, [0, 0, 0]) - 0.08 * stretch) < 1e-6);
});

test('Mischen liefert an den Enden die Haltungen selbst', () => { assert.deepEqual(blend(POSES.toe, POSES.heel, 0), POSES.toe); assert.equal(blend(POSES.toe, POSES.heel, 1).hy, POSES.heel.hy); });

test('Superkräfte bestimmen Arme und Blick, die Beine lenken weiter', () => {
  for (const [power, pose] of Object.entries(POWER_POSE)) {
    assert.ok(POWERS[power], power); assert.ok(POSES[pose], pose);
    const p = upper(POSES.toe, POSES[pose]);
    for (const k of KEYS) assert.ok(Number.isFinite(p[k]), `${pose}.${k}`);
    for (const k of ['hy', 'hx', 'feet', 'bt']) assert.equal(p[k], POSES.toe[k]);
    for (const k of ['f1', 'r3', 'yaw']) assert.equal(p[k], POSES[pose][k]);
  }
});
