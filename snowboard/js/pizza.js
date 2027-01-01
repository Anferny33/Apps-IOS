// Pizzabote: Erst die Tasche einsammeln, dann im Vorbeifahren jeder Hütte eine Pizza zuwerfen. Aus der richtigen Entfernung und mit viel Tempo gibt es mehr Trinkgeld.
import { calm } from './gang.js';

// first: Weg von der Tasche zur ersten Hütte, rund vier Sekunden; soon: ab hier kündigt sich eine Hütte an; far: ab hier kann man werfen
export const PIZZA = { ahead: 1150, first: 2700, gap: 1250, huts: 4, ammo: 5, soon: 2000, far: 900, best: [110, 340], tip: 3, more: 2, fast: 620, window: [34, 84] };

export class Pizza {
  constructor(game) { this.game = game; this.here = null; this.shots = []; this.met = 0; }
  get ammo() { return this.here?.on ? this.here.ammo : 0; }
  /** Die Hütte, die jetzt an der Reihe ist. */
  get target() { const g = this.game, r = g.rider; return this.here?.huts.find(h => !h.due && !h.fed && h.x > r.x - 50 && h.x - r.x < PIZZA.far) ?? null; }
  get ready() { return this.ammo > 0; }
  /** Die nächste Hütte, auch wenn sie noch nicht zu sehen ist. */
  get next() { const r = this.game.rider; return this.ready ? this.here.huts.find(h => !h.due && !h.fed && !h.missed && h.x > r.x - 50 && h.x - r.x < PIZZA.soon) ?? null : null; }

  place(from) {
    const w = this.game.world; let x = from;
    const clear = () => { w.ensure(x + 700); return !w.gaps.some(o => o.x1 > x - 150 && o.x0 < x + 150) && !w.rocks.some(o => Math.abs(o.x - x) < 90) && !w.rails.some(o => o.x1 > x - 120 && o.x0 < x + 120) && w.groundAt(x) != null; };
    for (let i = 0; i < 12 && !clear(); i++) x += 50;
    w.decor = w.decor.filter(d => Math.abs(d.x - x) > 170); return { x, y: w.groundAt(x) };
  }

  step(dt) {
    const g = this.game, r = g.rider, w = g.world; if (g.hidden) return;
    if (!this.here) {
      const zone = w.pizzas?.find(z => !z.done && r.x > z.x0 - 200 && r.x < z.x1 - 8500); if (!zone || !calm(g)) return;
      zone.done = true; this.here = { bag: this.place(r.x + PIZZA.ahead), on: false, ammo: 0, huts: [], fed: 0, tip: 0 }; g.emit('pizzaAhead', { first: !this.met++ });
    }
    const h = this.here;
    if (!h.on) {
      if (r.x < h.bag.x - 20) return;
      if (r.x > h.bag.x + 90 || g.line(r.x).y - r.y > 260) { if (r.x > h.bag.x + 90) this.here = null; return; }
      h.on = true; h.ammo = PIZZA.ammo; for (let i = 0, x = h.bag.x + PIZZA.first; i < PIZZA.huts; i++, x += PIZZA.gap) h.huts.push({ ...this.place(x), due: false, fed: 0, missed: false }); g.emit('pizzaBag', { n: PIZZA.huts });
    }
    for (const s of this.shots) { s.t += dt; if (s.t < s.time) continue; s.done = true; if (s.hut) this.feed(s); else g.emit('pizzaLost', { x: s.to.x, y: s.to.y }); } this.shots = this.shots.filter(s => !s.done);
    const t = this.target; if (t && !t.called && this.ready) { t.called = true; g.emit('pizzaNow', { first: t === h.huts[0] }); }
    for (const o of h.huts) { if (o.fed) o.fed += dt; if (!o.fed && !o.due && !o.missed && r.x > o.x + 60) { o.missed = true; g.emit('pizzaMiss', { x: o.x, y: o.y }); } }
    if (this.shots.length || h.huts.some(o => !o.fed && !o.missed)) return;
    if (!h.paid) { h.paid = true; h.ammo = 0; if (h.fed === PIZZA.huts) { g.stats.pizzas++; g.stats.coins += 10; g.boost = Math.min(4, g.boost + 1.4); g.trick('Pizzabote', 450); } else if (h.fed) g.trick('Lieferung', 90 * h.fed); g.emit('pizzaDone', { fed: h.fed, of: PIZZA.huts, tip: h.tip + (h.fed === PIZZA.huts ? 10 : 0) }); }
    if (h.huts.at(-1).x < r.x - 900) this.here = null;
  }

  throw() {
    const g = this.game, r = g.rider, h = this.here; if (!this.ready || g.over || r.state === 'crash') return false;
    const o = this.target, from = { x: r.x, y: r.y - 46 }; h.ammo--;
    if (o) { const d = o.x - r.x; o.due = true; this.shots.push({ hut: o, t: 0, time: 0.3 + Math.max(0, d) / 1500, from, to: { x: o.x + PIZZA.window[0], y: o.y + 26 - PIZZA.window[1] }, good: d >= PIZZA.best[0] && d <= PIZZA.best[1], fast: r.speed >= PIZZA.fast }); }
    else { const x = r.x + 520; this.shots.push({ hut: null, t: 0, time: 0.6, from, to: { x, y: g.line(x).y - 4 } }); }
    g.emit('pizzaThrow'); return true;
  }

  feed(s) {
    const g = this.game, h = this.here, tip = PIZZA.tip + (s.good ? PIZZA.more : 0) + (s.fast ? PIZZA.more : 0); s.hut.fed = 0.001; h.fed++; h.tip += tip; g.stats.coins += tip; g.trickPoints += 50 * g.mult;
    g.emit('pizzaFed', { x: s.to.x, y: s.to.y, tip, good: s.good, fast: s.fast, points: 50 * g.mult });
  }
}
