import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { World, Cave } from '../js/world.js';
import { GEMS, pickGem } from '../js/gems.js';
import { MAPS, mapOf } from '../js/maps.js';

test('Fünf Farben, 5 bis 25 Münzen wert; je wertvoller, desto seltener', () => {
  assert.deepEqual(GEMS.map(g => g.value), [5, 10, 15, 20, 25]); assert.equal(new Set(GEMS.map(g => g.color)).size, 5);
  const n = [0, 0, 0, 0, 0]; for (let i = 0; i < 1000; i++) n[pickGem(i / 1000)]++; assert.ok(n.every((v, i) => v > 0 && (!i || v < n[i - 1])), n.join());
});

test('Auf jeder Map liegen Edelsteine verstreut, erreichbar und nicht zu dicht', () => {
  for (const { id } of MAPS) for (let seed = 1; seed <= 4; seed++) {
    const w = new World(seed, mapOf(id).course); w.ensure(100000); const gems = w.coins.filter(c => c.gem != null);
    assert.ok(gems.length >= 8 && gems.length <= 22, `${id}: ${gems.length}`);
    for (let i = 1; i < gems.length; i++) assert.ok(gems[i].x - gems[i - 1].x > 4300); for (const c of gems) assert.ok(w.groundAt(c.x) - c.y < 400);
  }
  assert.ok(new Cave(5000, 1).coins.filter(c => c.gem != null).length === 3, 'im geheimen Ort liegen drei');
});

test('Ein Edelstein bringt seinen Wert', () => {
  GEMS.forEach((s, gem) => { const g = new Game({ seed: 1 }); for (let i = 0; i < 60; i++) g.step(1 / 120); g.world.coins.length = 0; const coins = g.stats.coins; g.world.coins.push({ x: g.rider.x + 8, y: g.rider.y - 26, taken: false, gem }); g.step(1 / 120); assert.equal(g.stats.coins, coins + s.value); assert.equal(g.stats.gems, 1); assert.ok(g.drainEvents().some(e => e.type === 'gem' && e.value === s.value)); });
});
