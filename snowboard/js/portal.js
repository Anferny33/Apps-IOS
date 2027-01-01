// Portale: Wer durch den leuchtenden Ring springt, fährt ein Stück durch eine andere Map. Dort gibt es keine Lawine und keine Abgründe, dafür viele Münzen.
// Die Oberfläche lädt die Bilder der anderen Map vorher und setzt dann `ready`; ohne sie erscheint kein Portal.
import { calm } from './gang.js';
import { mapOf } from './maps.js';
import { Beyond } from './world.js';

export const PORTAL = { ahead: 1500, high: 112, ring: 84, tries: 3, next: 1350, reach: 30 };

export class Portal {
  constructor(game) { this.game = game; this.ready = null; this.here = null; this.home = null; this.back = null; }
  /** Kommt das Portal als Nächstes? Dann lohnt es sich, die Bilder zu laden. */
  get soon() { const w = this.game.world; return !this.game.hidden && (w.foe === 'portal' || !!w.portals?.some(z => !z.done)); }

  place(from) {
    const w = this.game.world; let x = from;
    const clear = () => { w.ensure(x + 900); return !w.gaps.some(o => o.x1 > x - 400 && o.x0 < x + 300) && !w.rocks.some(o => Math.abs(o.x - x) < 230) && !w.rails.some(o => o.x1 > x - 200 && o.x0 < x + 200) && w.groundAt(x) != null; };
    for (let i = 0; i < 30 && !clear(); i++) x += 60;
    this.here.x = x; this.here.y = w.groundAt(x) - PORTAL.high; w.decor = w.decor.filter(d => Math.abs(d.x - x) > 130);
  }

  step(dt) {
    const g = this.game, r = g.rider, w = g.world;
    if (this.back && ((this.back.age += dt) > 5 || this.back.x < r.x - 1500)) this.back = null;
    if (g.hidden) return;
    if (!this.here) {
      const zone = w.portals?.find(z => !z.done && r.x > z.x0 - 200 && r.x < z.x1 - 2200); if (!zone || !this.ready || !calm(g)) return;
      zone.done = true; this.here = { zone, tries: 1, age: 0, to: this.ready }; this.place(r.x + PORTAL.ahead); g.emit('portalAhead', { to: this.ready, name: mapOf(this.ready).name });
    }
    const h = this.here; h.age += dt; if (r.x < h.x - PORTAL.reach) return;
    if (r.x < h.x + 40 && Math.abs(r.y - 30 - h.y) < PORTAL.ring && ['ground', 'air', 'grind'].includes(r.state) && r.mount !== 'glider' && g.line(r.x).y - r.y > 24) return this.enter(h.to);
    if (r.x < h.x + 120) return;
    if (h.tries++ < PORTAL.tries && h.x + PORTAL.next < h.zone.x1 + 600) { g.emit('portalMiss'); this.place(r.x + PORTAL.next); } else this.here = null;
  }

  enter(to) {
    const g = this.game, r = g.rider; this.here = null; this.ready = null; this.home = g.map; const there = new Beyond(r.x, mapOf(to).course, Math.round(r.x));
    g.goInside('portal', there); g.hidden.to = to; g.setPlace(to); g.stats.portals++; g.emit('portalIn', { to, name: mapOf(to).name });
  }

  /** Durch den großen Ring am Ende zurück nach Hause. */
  leave() {
    const g = this.game, r = g.rider, { outer } = g.hidden, x = g.clearing(outer, r.x), vx = Math.min(700, Math.max(540, r.vx)); g.hidden = null; g.world = outer; g.setPlace(this.home); r.x = x;
    const y = outer.groundAt(x); this.back = { x, y: y - PORTAL.high, age: 0 }; outer.decor = outer.decor.filter(d => Math.abs(d.x - x) > 150); g.drop(y - 90, vx); r.vy = outer.slopeAt(x) * vx - 260; g.avalanche.x = x - 1000;
    if (r.mount === 'racer') r.mount = null; g.boost = Math.min(4, g.boost + 1); g.trick('Weltenspringer', 300); g.emit('portalOut', { to: this.home });
  }
}
