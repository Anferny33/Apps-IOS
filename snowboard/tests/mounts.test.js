import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { MAPS } from '../js/maps.js';
import { MOUNT_ATLAS } from '../js/mounts-atlas.js';
import { MOUNT_NAMES, Game } from '../js/game.js';
import { SFX, sampleFor } from '../js/samples.js';
import { World } from '../js/world.js';

const KINDS = ['duck', 'yeti', 'snowmobile', 'glider'], others = MAPS.map(m => m.id).filter(id => id !== 'berg');

test('Reittiere: jede Map hat eigene Namen und Geräusche', () => {
  for (const k of KINDS) {
    assert.equal(new Set(MAPS.map(m => MOUNT_NAMES[m.id][k])).size, MAPS.length, k);
    const sounds = MAPS.map(m => sampleFor({ type: 'mount', kind: k }, m.id));
    assert.equal(new Set(sounds).size, MAPS.length, k); for (const s of sounds) assert.ok(s in SFX && existsSync(new URL(`../sounds/${s}.mp3`, import.meta.url)), s);
  }
});

test('Reittiere: jede weitere Map hat alle Bilder mit Sitz und Laufbildern', () => {
  for (const id of others) {
    const a = MOUNT_ATLAS[id]; assert.ok(existsSync(new URL(`../assets/mounts-${id}.webp`, import.meta.url)));
    for (const n of ['yetiWave', 'duck0', 'duck1', 'duck2', 'duckCall', 'duckWave', 'sled', 'glider0', 'glider1', 'glider2']) assert.ok(a[n], `${id} ${n}`);
    for (let i = 0; i < a.yeti0.frames; i++) assert.ok(a[`yeti${i}`], `${id} ${i}`);
    assert.equal(a.sled.seat.length, 2); assert.equal(a.sled.lamp.length, 2); for (let i = 0; i < 3; i++) assert.equal(a[`duck${i}`].back.length, 2);
  }
});

test('Maps fahren sich verschieden: weite Sprünge in der Wüste, viel Hochbahn in der Neonstadt', () => {
  const game = map => new Game({ seed: 1, map });
  assert.ok(game('wueste').gravity < game('berg').gravity);
  assert.ok(game('stadt').feel.rail > game('berg').feel.rail && game('vulkan').feel.pace > 1);
  const count = (id, what) => { let n = 0; for (let s = 1; s <= 6; s++) { const w = new World(s, MAPS.find(m => m.id === id).course); w.ensure(120000); n += w[what].filter(o => !o.cloud).length; } return n; };
  assert.ok(count('stadt', 'towers') > 1.3 * count('wueste', 'towers')); assert.ok(count('vulkan', 'leaps') > 1.3 * count('stadt', 'leaps'));
  assert.ok(count('berg', 'decks') > 1.3 * count('stadt', 'decks'));
});
