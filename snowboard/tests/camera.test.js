import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/game.js';
import { Renderer } from '../js/render.js';

const DT = 1 / 120;
/** Fährt über den ersten Geysir und zählt, wie lange die Piste unter dem Fahrer aus dem Bild ist. */
function blind(seed, speed, power) {
  const g = new Game({ seed, map: 'vulkan', power }); g.world.ensure(9000);
  const v = g.world.vents[0], r = g.rider, view = { w: 844, h: 390, moon: 0, updateCamera: Renderer.prototype.updateCamera };
  r.x = v.x - 200; r.y = g.world.groundAt(r.x); r.speed = speed; r.state = 'ground';
  let hidden = 0, flew = 0;
  for (let i = 0; i < 4 / DT; i++) {
    g.avalanche.x = r.x - 900; g.step(DT); view.updateCamera(g, DT, 'run');
    if (r.state === 'air') flew += DT;
    const ground = g.line(r.x).y;
    if (ground > view.cam.y + view.cam.viewH || r.y - 60 < view.cam.y) hidden += DT;
    if (flew > 1 && r.state !== 'air') break;
  }
  return { hidden, flew };
}

test('Nach einem Geysir bleiben Fahrer und Piste im Bild', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) for (const speed of [420, 650, 900]) {
    const { hidden, flew } = blind(seed, speed);
    assert.ok(flew > 1.3, `${seed}/${speed}: ${flew}`);
    assert.ok(hidden < 0.1, `${seed}/${speed}: ${hidden.toFixed(2)} s nicht zu sehen`);
  }
});
