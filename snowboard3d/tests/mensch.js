// Testfahrer, der sich wie ein Anfänger mit dem Daumen verhält: sieht alles etwas verspätet,
// zielt ungenau, bewegt den Finger nur so schnell wie ein Mensch und macht keine Flips.
// Dient dazu, Lenkung und Lawine auf Schwierigkeit zu prüfen; der Bot in bot.js fährt dafür zu gut.
import { createRng } from '../js/world.js';
import { Touch } from '../js/input.js';
import { aim } from './bot.js';

const THINK = 0.14, SPEED = 520; // Sekunden zwischen zwei Entschlüssen, Fingertempo in Punkten je Sekunde

export function runHuman(game, seconds, { seed = 1, delay = 0.3, aimError = 22, slip = 0.1, scale } = {}) {
  const rng = createRng(seed * 7919 + 13), gauss = () => (rng() + rng() + rng() - 1.5) * 1.6, touch = new Touch(() => game), log = { time: 0, hits: 0, deep: 0, wobble: 0, turns: 0 };
  if (scale) touch.scale = scale;
  const later = [], past = []; let x = 300, want = 300, next = 0, target = 0, err = 0, side = 0, tapUntil = 0, t = 0;
  touch.down(1, x, 200, 0);
  for (let i = 0; i < seconds * 120 && !game.over; i++, t += 1 / 120) {
    const r = game.rider; past.push([r.z, r.vz, x]); if (past.length > delay * 120) past.shift();
    if (t >= next) { // neu hinschauen und entscheiden
      next = t + THINK * (0.7 + rng() * 0.6); if (rng() < 0.25) err = gauss() * aimError;
      if (rng() > slip) later.push([t + delay, aim(game) + err]);
      const gap = game.world.gaps.find(g => !g.ice && g.x0 > r.x);
      if (gap && r.state === 'ground' && gap.x0 - r.x < r.vx * (delay + 0.34)) later.push([t + Math.max(0.05, (gap.x0 - r.x) / r.vx - 0.17 + gauss() * 0.05), 'sprung']);
    }
    while (later.length && later[0][0] <= t) { const [, what] = later.shift(); if (what === 'sprung') { if (!tapUntil && r.state === 'ground') { touch.down(2, 600, 200, t * 1000); tapUntil = t + 0.08; } } else target = what; }
    later.sort((a, b) => a[0] - b[0]);
    if (tapUntil && t >= tapUntil) { touch.up(2, t * 1000); tapUntil = 0; }
    const [z, vz, fx] = past[0]; // was er gerade sieht, ist schon einen Moment alt
    want = touch.scale ? fx + (target - z - vz * 0.12) / touch.scale : touch.steer?.x0 + Math.max(-1, Math.min(1, (target - z - vz * 0.12) / 95)) * touch.reach;
    const step = SPEED / 120, before = x; x += Math.max(-step, Math.min(step, want - x)) + gauss() * 0.15;
    if (i % 2 === 0) touch.move(1, x, 200);
    if (Math.sign(r.vz) !== side && Math.abs(r.vz) > 40) { side = Math.sign(r.vz); log.turns++; }
    log.deep += Math.abs(r.z) > 262 ? 1 / 120 : 0; log.wobble += Math.abs(r.vz) / 120;
    touch.update(); game.step(1 / 120); for (const e of game.drainEvents()) if (e.type === 'hit') log.hits++;
  }
  log.time = t; return log;
}
