// Der Wirbelsturm: Er saugt einen ein und trägt einen kreisend nach oben. Wer tippt, wenn er vorn nach rechts schwingt,
// springt mit viel Schwung heraus; sonst spuckt einen der Sturm oben irgendwo aus.
import { calm } from './gang.js';

export const STURM = { high: 430, time: 3.4, first: 0.9, slow: 160, fast: 430, near: 34, far: 118, spin: 7, window: 0.62, lock: 0.35 };
export const STURM_NAMES = { berg: 'Schneewirbel', vulkan: 'Feuerwirbel', wueste: 'Sandsturm-Wirbel', stadt: 'Blitzwirbel', rummel: 'Zuckerwirbel', gipfel: 'Polarlicht-Wirbel', ski: 'Party-Wirbel', globus: 'Glitzerwirbel' };
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Sturm {
  constructor(game) { this.game = game; this.here = null; this.met = 0; }
  get name() { return STURM_NAMES[this.game.map] ?? STURM_NAMES.berg; }
  /** Schwingt der Fahrer gerade vorn nach rechts? */
  get now() { const h = this.here; return !!h?.on && h.t > STURM.first && Math.sin(h.a) < -STURM.window; }
  get hint() { return 'Tippe, wenn du nach vorn schwingst!'; }

  step(dt) {
    const g = this.game, r = g.rider;
    if (!this.here) {
      const zone = g.world.storms?.find(z => !z.done && r.x > z.x0 && r.x < z.x1 - 2600); if (!zone || !calm(g)) return;
      zone.done = true; this.here = { zone, x: r.x + 1500, t: 0, a: 0, age: 0, on: false, over: false, lock: 0 }; g.emit('sturmAhead', { name: this.name, first: !this.met++ });
    }
    const h = this.here; h.age += dt; if (h.on) return;
    h.x += STURM.slow * dt; this.place(h);
    if (!h.over && r.x >= h.x - 24) {
      if (r.x > h.x + 90 || (r.state !== 'ground' && r.state !== 'air') || h.y - r.y > 330 || ['glider', 'racer'].includes(r.mount) || ['schirm', 'rakete', 'duese'].includes(g.active?.kind) || r.floor) { h.over = true; return; }
      if (r.state === 'air') { r.stunt = null; r.next = null; if (r.flips) g.scoreFlips(r.flips, false); g.settle(); }
      h.on = true; h.t = 0; h.a = Math.PI; h.up = h.y - r.y; h.dx = r.x - h.x; g.board2(this); g.emit('sturmIn');
    }
    if (h.x < r.x - 1200) this.here = null;
  }
  place(h) { const g = this.game; g.world.ensure(h.x + 700); const l = g.line(h.x); h.y = l.y; h.k = l.k; }

  ride(dt) {
    const g = this.game, r = g.rider, h = this.here;
    h.t += dt; h.lock = Math.max(0, h.lock - dt); h.x += STURM.fast * dt; this.place(h); h.a = (h.a + STURM.spin * dt * Math.min(1, 0.5 + h.t)) % TAU;
    const p = Math.min(1, h.t / STURM.time), rad = STURM.near + (STURM.far - STURM.near) * p, up = 16 + STURM.high * p ** 1.2, mix = Math.min(1, h.t * 4), px = r.x, py = r.y;
    r.x = h.x + h.dx * (1 - mix) + Math.cos(h.a) * rad * mix; r.y = h.y - (h.up * (1 - mix) + up * mix) + Math.sin(h.a) * -9; r.vx = (r.x - px) / dt; r.vy = (r.y - py) / dt; r.speed = STURM.fast;
    r.angle = Math.sin(h.a * 0.5 + h.t) * 0.5; h.front = Math.sin(h.a) < 0; r.invuln = Math.max(r.invuln, 0.2); g.avalanche.x = Math.min(g.avalanche.x, r.x - 600);
    if (h.t > STURM.time) this.spit(h);
  }
  push() {
    const g = this.game, r = g.rider, h = this.here; if (h.lock > 0) return; if (!this.now) { h.lock = STURM.lock; return; }
    const vx = 840, high = clamp(h.t / STURM.time, 0, 1); g.leave2({ vx, vy: h.k * vx - 520 - 260 * high }); h.on = false; h.over = true;
    for (let i = 1; i <= 14; i++) { const t = 0.12 + i * 0.075; g.world.coins.push({ x: r.x + vx * t, y: r.y - 26 + r.vy * t + g.gravity * t * t / 2, taken: false }); } g.world.coins.sort((a, b) => a.x - b.x);
    g.stats.storms++; g.boost = Math.min(4, g.boost + 1.2); g.trick('Sturmreiter', 200 + Math.round(high * 6) * 50); g.emit('sturmOut');
  }
  spit(h) { const g = this.game; g.leave2({ vx: 400, vy: h.k * 400 - 260 }); h.on = false; h.over = true; g.emit('sturmSpit'); }
}
