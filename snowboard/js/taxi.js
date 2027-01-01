// Tier-Taxi: Auf dem Schneemobil (oder was die Map dafür hat) winken Tiere am Rand. Wer vorbeifährt, nimmt sie mit.
// Jedes Tier an Bord fängt einen Sturz ab: Es hüpft herunter, und man fährt weiter.
import { calm } from './gang.js';

export const TAXI = { seats: 3, first: 750, gap: [1100, 700], calls: 3, coins: 2 };
export const TAXI_NAMES = { berg: 'Ente', vulkan: 'Salamander', wueste: 'Fuchs', stadt: 'Quietsche-Ente', rummel: 'Pony', gipfel: 'Schneehase', ski: 'Dackel', globus: 'Pinguin' };

export class Taxi {
  constructor(game, roll) { this.game = game; this.roll = roll; this.on = 0; this.guest = null; this.next = null; this.calls = 0; }
  get name() { return TAXI_NAMES[this.game.map] ?? TAXI_NAMES.berg; }
  clear() { if (this.on) this.game.emit('taxiOut', { lost: this.on, all: true }); this.on = 0; this.guest = null; this.next = null; this.calls = 0; }

  step() {
    const g = this.game, r = g.rider, w = g.world;
    if (this.guest && this.guest.x < r.x - 700) this.guest = null;
    if (r.mount !== 'snowmobile') { if (this.on || this.next != null) this.clear(); return; }
    if (this.next == null) { this.next = r.x + TAXI.first; this.calls = 0; }
    const free = this.on < TAXI.seats && !g.hidden && !g.above && !r.floor;
    if (free && !this.guest && this.calls < TAXI.calls && r.x + 900 > this.next && calm(g)) {
      const x = Math.max(this.next, r.x + 800); w.ensure(x + 500);
      const clear = !w.gaps.some(o => o.x1 > x - 160 && o.x0 < x + 200) && !w.rocks.some(o => Math.abs(o.x - x) < 110) && !w.rails.some(o => o.x1 > x - 80 && o.x0 < x + 80) && !w.vents?.some(o => Math.abs(o.x - x) < 300);
      if (clear) { this.guest = { x, y: w.groundAt(x), missed: false }; this.calls++; this.next = x + TAXI.gap[0] + this.roll() * TAXI.gap[1]; } else this.next = x + 130;
    }
    const t = this.guest; if (!t || t.missed || r.x < t.x - 26) return;
    if (r.x > t.x + 60 || t.y - r.y > 95 || !free) { t.missed = true; return; }
    this.guest = null; this.on++; g.stats.guests++; g.stats.coins += TAXI.coins; g.emit('taxiIn', { name: this.name, on: this.on, of: TAXI.seats, coins: TAXI.coins, first: !this.told }); this.told = true;
    if (this.on === TAXI.seats) { g.boost = Math.min(4, g.boost + 1); g.trick('Voll besetzt', 200); }
  }

  /** Ein Sturz auf dem Schneemobil: true, wenn ein Tier ihn abfängt. */
  save() {
    const g = this.game, r = g.rider; if (!this.on || r.mount !== 'snowmobile') return false;
    this.on--; Object.assign(r, { angle: Math.atan(g.slopeAt(r.x) ?? 0.3), spin: 0, rot: 0, flips: 0, state: 'air', floor: null, airTime: 0, jumped: true, vx: Math.max(r.vx, 380), invuln: Math.max(r.invuln, 1.2) });
    r.vy = g.line(r.x).k * r.vx - 260; r.speed = Math.max(r.speed, r.vx); g.armed = false; g.emit('taxiOut', { lost: 1, left: this.on }); return true;
  }
}
