// Gondel-Schwingen: An drei Gondeln hängt eine Schaukel. Hinspringen, schwingen und beim Schwung nach vorn loslassen, dann fliegt man zur nächsten.
import { calm } from './gang.js';

export const GONDEL = { count: 3, gap: 430, cable: 330, cabin: 105, rope: 118, ride: 400, wide: 1, beat: 3.2, from: 0.3, hold: 2, fly: 0.75, arm: 58 }; // Höhe des Seils, Schaukel unter der Gondel, Tempo, Ausschlag und Takt, ab diesem Winkel zählt das Loslassen, höchstens so viele Schwünge, Griffhöhe
const TAU = Math.PI * 2;

export class Gondel {
  constructor(game) { this.game = game; this.here = null; this.met = 0; }
  get now() { const h = this.here; return h?.phase === 'swing' && this.good(h); }
  get hint() { return 'Loslassen beim Schwung nach vorn: tippen!'; }
  good(h) { const s = this.theta(h); return s > GONDEL.from && Math.cos(h.t * GONDEL.beat) < 0; } // erst nach hinten ausholen, dann nach vorn
  theta(h) { return -GONDEL.wide * Math.sin(h.t * GONDEL.beat); }
  /** Mitte der Schaukelstange unter Gondel i. */
  bar(i, th = 0) { const c = this.cab(i); return { x: c.x + Math.sin(th) * GONDEL.rope, y: c.y + GONDEL.cabin + Math.cos(th) * GONDEL.rope }; }
  cab(i) { const g = this.game, x = this.here.x + i * GONDEL.gap; return { x, y: g.line(x).y - GONDEL.cable }; }

  step(dt) {
    const g = this.game, r = g.rider;
    if (!this.here) {
      const zone = g.world.swings?.find(z => !z.done && r.x > z.x0 - 200 && r.x < z.x1 - 4600); if (!zone || !calm(g)) return;
      zone.done = true; this.here = { zone, x: r.x + 1450, i: 0, t: 0, phase: 'wait', good: 0, done: false }; g.world.ensure(this.here.x + 1600); g.emit('gondelAhead', { first: !this.met++ });
    }
    const h = this.here; if (h.phase === 'swing' || h.phase === 'fly') return;
    if (h.phase === 'gone') { h.x += GONDEL.ride * dt * 0.6; g.world.ensure(h.x + 1600); }
    else if (['ground', 'air'].includes(r.state) && r.mount !== 'glider' && r.mount !== 'racer' && !r.floor && r.state === 'air') {
      const b = this.bar(0); if (Math.abs(r.x - b.x) < 46 && r.y - GONDEL.arm - b.y < 70 && r.y - GONDEL.arm - b.y > -100) {
        r.stunt = null; r.next = null; if (r.flips) g.scoreFlips(r.flips, false); g.settle();
        if (r.mount) { g.emit('dismount', { kind: r.mount, by: 'gondel' }); r.mount = null; r.herd = false; r.belly = 0; }
        h.phase = 'swing'; h.t = 0; h.i = 0; g.board2(this); g.emit('gondelGrab', { i: 0 });
      }
    }
    if (h.x + GONDEL.gap * 2 < r.x - 900 || h.x > r.x + 3200) this.here = null;
  }

  ride(dt) {
    const g = this.game, r = g.rider, h = this.here, px = r.x, py = r.y;
    h.x += GONDEL.ride * dt; g.world.ensure(h.x + 1600); h.t += dt; g.avalanche.x = Math.min(g.avalanche.x, r.x - 600);
    if (h.phase === 'fly') { // von Schaukel zu Schaukel
      const p = Math.min(1, h.t / GONDEL.fly), b = this.bar(h.i, 0), a = { x: h.x + h.off.x, y: this.cab(h.i - 1).y + h.off.y };
      r.x = a.x + (b.x - a.x) * p; r.y = a.y + (b.y + GONDEL.arm - a.y) * p - Math.sin(p * Math.PI) * 95; r.angle = -p * TAU;
      if (p >= 1) { h.phase = 'swing'; h.t = 0; r.angle = 0; g.emit('gondelGrab', { i: h.i }); }
    } else {
      const th = this.theta(h), b = this.bar(h.i, th); r.x = b.x; r.y = b.y + GONDEL.arm; r.angle = -th * 0.55;
      if (h.t > GONDEL.hold * TAU / GONDEL.beat) return this.drop(false);
    }
    r.vx = (r.x - px) / dt; r.vy = (r.y - py) / dt; r.speed = GONDEL.ride + 80; r.invuln = Math.max(r.invuln, 0.2);
  }
  push() {
    const g = this.game, r = g.rider, h = this.here; if (h.phase !== 'swing' || h.t < 0.35) return;
    if (!this.good(h)) return this.drop(true);
    h.good++; g.stats.coins += 3; g.emit('gondelSwing', { i: h.i, coins: 3 });
    if (h.i < GONDEL.count - 1) { const c = this.cab(h.i); h.off = { x: r.x - h.x, y: r.y - c.y }; h.i++; h.phase = 'fly'; h.t = 0; return; }
    const k = g.line(r.x).k, vx = 860; h.phase = 'gone'; g.leave2({ vx, vy: k * vx - 640 });
    for (let i = 1; i <= 14; i++) { const t = 0.12 + i * 0.075; g.world.coins.push({ x: r.x + vx * t, y: r.y - 26 + r.vy * t + g.gravity * t * t / 2, taken: false }); } g.world.coins.sort((a, b) => a.x - b.x);
    g.stats.swings++; g.boost = Math.min(4, g.boost + 1.4); g.trick('Gondel-Akrobat', 450); g.emit('gondelDone');
  }
  /** Zu früh, zu spät oder abgerutscht: Es geht einfach hinunter auf die Piste. */
  drop(early) { const g = this.game, h = this.here; h.phase = 'gone'; g.leave2({ vx: 470, vy: g.line(g.rider.x).k * 470 - 60 }); if (h.good) g.trick('Gondel-Schwung', 100 * h.good); g.emit('gondelDrop', { early }); }
}
