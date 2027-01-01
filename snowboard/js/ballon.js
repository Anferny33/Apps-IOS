// Ballon-Hüpfen: Fünf Heißluftballons stehen hintereinander am Himmel. Wer auf den ersten springt, federt von einem zum nächsten.
// Dazwischen ist Zeit für Saltos und Tricks; nur gerade ankommen muss man, sonst rutscht man ab und landet auf der Piste.
import { calm } from './gang.js';

export const BALLON = { count: 5, gap: 640, tops: [92, 215, 300, 360, 400], size: [0.56, 0.9, 0.95, 1, 1.05], first: 1500, time: 1.25, arc: 175, tilt: 1.05, coins: 2 }; // Abstand, Höhe der Kuppen über der Piste, Größe; Flugzeit und Bogen zwischen zweien, so schief darf man ankommen

const TAU = Math.PI * 2, wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };

export class Ballons {
  constructor(game) { this.game = game; this.here = null; this.met = 0; }
  /** Hüpft man gerade? */
  get flying() { return this.here?.phase === 'fly'; }
  top(i) { const h = this.here, x = h.x + i * BALLON.gap; return { x, y: this.game.line(x).y - BALLON.tops[i] - Math.sin(h.age * 1.4 + i * 1.3) * (i ? 5 : 0) }; }

  step(dt) {
    const g = this.game, r = g.rider;
    if (!this.here) {
      const zone = g.world.balloons?.find(z => !z.done && r.x > z.x0 - 200 && r.x < z.x1 - 5300); if (!zone || !calm(g)) return;
      zone.done = true; this.here = { zone, x: r.x + BALLON.first, i: -1, t: 0, age: 0, phase: 'wait', hit: BALLON.tops.map(() => 9) }; g.world.ensure(this.here.x + BALLON.gap * BALLON.count + 900); g.emit('ballonAhead', { first: !this.met++ });
    }
    const h = this.here; h.age += dt; h.hit = h.hit.map(v => v + dt);
    if (h.phase === 'fly') return this.fly(dt, h);
    if (h.phase === 'wait' && r.state === 'air' && !r.floor && !r.plunge && !['glider', 'racer'].includes(r.mount) && !g.floating) {
      const b = this.top(0); if (Math.abs(r.x - b.x) < 58 && r.y > b.y - 60 && r.y < b.y + 78) {
        if (r.mount) { g.emit('dismount', { kind: r.mount, by: 'ballon' }); r.mount = null; r.herd = false; r.belly = 0; g.taxi?.clear(); }
        h.phase = 'fly'; this.bounce(h, 0);
      }
    }
    if (h.x + BALLON.gap * (BALLON.count - 1) < r.x - 1200) this.here = null;
  }

  /** Aufkommen auf Ballon i und gleich weiter zum nächsten. */
  bounce(h, i) {
    const g = this.game, r = g.rider;
    if (r.stunt) { if (r.stunt.left <= 0.08) r.done.push(r.stunt.id); r.stunt = null; }
    if (r.flips || r.done.length) g.judge(Math.abs(wrap(r.angle)) < 0.5);
    if (r.flips) g.scoreFlips(r.flips, true); g.settle();
    h.i = i; h.t = 0; h.hit[i] = 0; h.from = { x: r.x, y: r.y };
    Object.assign(r, { angle: wrap(r.angle) * 0.4, spin: 0, rot: 0, flips: 0, airTime: 0, jumped: true, ghost: false, puffs: 0 }); g.armed = false;
    g.stats.coins += BALLON.coins; g.emit('ballonHop', { i, coins: BALLON.coins });
    if (i < BALLON.count - 1) return;
    const k = g.line(r.x).k, vx = 820; h.phase = 'gone'; Object.assign(r, { state: 'air', vx, speed: vx, vy: k * vx - 560 });
    for (let n = 1; n <= 14; n++) { const t = 0.12 + n * 0.08; g.world.coins.push({ x: r.x + vx * t, y: r.y - 26 + r.vy * t + g.gravity * t * t / 2, taken: false }); } g.world.coins.sort((a, b) => a.x - b.x);
    g.stats.balloons++; g.boost = Math.min(4, g.boost + 1.4); r.invuln = Math.max(r.invuln, 1); g.trick('Ballon-Hüpfer', 450); g.emit('ballonDone');
  }

  /** Zwischen zwei Ballons: Die Bahn steht fest, drehen darf man sich frei. */
  fly(dt, h) {
    const g = this.game, r = g.rider; if (r.state !== 'air') { h.phase = 'gone'; return; }
    h.t += dt; const p = Math.min(1, h.t / BALLON.time), b = this.top(h.i + 1);
    r.x = h.from.x + (b.x - h.from.x) * p; r.y = h.from.y + (b.y - h.from.y) * p - Math.sin(p * Math.PI) * BALLON.arc;
    r.vx = (b.x - h.from.x) / BALLON.time; r.vy = ((b.y - h.from.y) - Math.cos(p * Math.PI) * Math.PI * BALLON.arc) / BALLON.time; r.speed = r.vx; r.invuln = Math.max(r.invuln, 0.1);
    g.avalanche.x = Math.min(g.avalanche.x, r.x - 600); if (p < 1) return;
    if (Math.abs(wrap(r.angle - 0.1)) > BALLON.tilt || r.stunt && r.stunt.left > 0.08) return this.slip(h);
    this.bounce(h, h.i + 1);
  }

  slip(h) {
    const g = this.game, r = g.rider; h.phase = 'gone'; h.hit[h.i + 1] = 0; r.stunt = null; r.done = []; g.armed = false;
    Object.assign(r, { angle: 0.2, spin: 0, rot: 0, flips: 0, vx: 480, speed: 480, vy: g.line(r.x).k * 480 - 120, invuln: Math.max(r.invuln, 1) }); g.emit('ballonSlip');
  }
}
