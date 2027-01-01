// Der Riesenwal der Gletscherwelt: Er bricht vor dem Fahrer durchs Eis und verschluckt ihn. Im Bauch liegen Schätze, am Ende pustet er ihn oben wieder hinaus.
import { calm } from './gang.js';
import { Cave } from './world.js';

export const WAL = { ahead: 1700, warn: 1000, up: 620, rise: 0.55, mouth: 120, high: 320, blow: 980, lead: 1100 };

export class Wal {
  constructor(game) { this.game = game; this.here = null; this.out = null; }

  step(dt) {
    const g = this.game, r = g.rider, w = g.world;
    if (this.out && ((this.out.age += dt) > 6 || this.out.x < r.x - 1500)) this.out = null;
    if (g.hidden) return;
    if (!this.here) {
      const zone = w.whales?.find(z => !z.done && r.x > z.x0 - 200 && r.x < z.x1 - 2400); if (!zone || !calm(g)) return;
      zone.done = true; const x = r.x + WAL.ahead; w.ensure(x + 1200); this.here = { x, y: w.groundAt(x), age: 0, up: 0, told: false };
      w.decor = w.decor.filter(d => Math.abs(d.x - x) > 330); w.coins = w.coins.filter(c => Math.abs(c.x - x) > 260);
    }
    const h = this.here, d = h.x - r.x;
    if (!h.told && d < WAL.warn) { h.told = true; g.emit('walAhead'); }
    if (d < WAL.up) { if (!h.up) g.emit('walUp', { x: h.x, y: h.y }); h.up = Math.min(1, h.up + dt / WAL.rise); }
    if (d > WAL.mouth) return;
    if (d > -60 && h.up > 0.5 && ['ground', 'air'].includes(r.state) && r.mount !== 'glider' && g.line(r.x).y - r.y < WAL.high) { this.here = null; return this.swallow(); }
    if (d < -700) this.here = null; // drüber hinweggeflogen
  }

  swallow() {
    const g = this.game, r = g.rider, cave = new Cave(r.x, Math.round(r.x)); cave.gate = null; cave.spout = { x: cave.exit, y: cave.groundAt(cave.exit) };
    g.goInside('wal', cave); g.stats.whales++; g.emit('walIn');
  }

  /** Durch das Blasloch hinaus. */
  blow() {
    const g = this.game, r = g.rider, { outer } = g.hidden, x = g.clearing(outer, r.x); g.hidden = null; g.world = outer; r.x = x;
    const y = outer.groundAt(x), vx = 560; this.out = { x, y, age: 0 }; outer.decor = outer.decor.filter(d => Math.abs(d.x - x) > 260);
    g.drop(y - 110, vx); r.vy = outer.slopeAt(x) * vx - WAL.blow; g.avalanche.x = x - WAL.lead; r.invuln = Math.max(r.invuln, 1.6);
    for (let i = 1; i <= 18; i++) { const t = 0.1 + i * 0.085; outer.coins.push({ x: x + vx * t, y: r.y - 26 + r.vy * t + g.gravity * t * t / 2, taken: false }); } outer.coins.sort((a, b) => a.x - b.x);
    g.boost = Math.min(4, g.boost + 1); g.trick('Wal-Ausflug', 300); g.emit('walOut');
  }
}
