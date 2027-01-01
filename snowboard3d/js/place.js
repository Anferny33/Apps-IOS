// Vom Streckenplan in den Raum: Die Regeln rechnen auf einer geraden Bahn (x längs, y nach unten, z quer).
// Hier wird sie in Kurven gelegt (course.js) und im Eistunnel zur Röhre aufgerollt. Ergebnis in Metern, y nach oben, vorn ist -z.
import { STRIP, TUBE } from './world.js';

export const S = 1 / 25;
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

export class Place {
  reset(world, course) { this.world = world; this.course = course; this.last = 0; }

  /** Höhe der Mittellinie, über Spalten hinweg gedacht. */
  base(x) {
    const w = this.world, y = w.baseAt(x); if (y != null) return this.last = y;
    const g = w.gaps.find(o => x >= o.x0 && x <= o.x1); return g ? g.y0 + (g.y1 - g.y0) * (x - g.x0) / (g.x1 - g.x0) : this.last;
  }

  /** Wie weit ist die Bahn an dieser Stelle aus der Waagerechten gedreht (Bogenmaß)? Im Tunnel einmal rundherum. */
  curl(x, z) { return z * this.world.roll(x) / TUBE; }
  /** Dasselbe mit der Querneigung des Geländes. */
  tilt(x, z) { const w = this.world; return this.curl(x, z) + Math.atan((w.side(x, z + 8, false) - w.side(x, z - 8, false)) / 16); }

  /** Punkt im Raum [x, y, z] in Metern. */
  at(x, y, z) {
    const c = this.course.at(x), q = this.world.roll(x); let side = z, down = y;
    if (q) { const k = q / TUBE, ang = z * k, base = this.base(x), up = base - y, s = Math.sin(ang), h = Math.cos(ang); side = s / k - s * up; down = base - (1 - h) / k - h * up; }
    return [(c.x + Math.cos(c.th) * side) * S, -down * S, (c.z + Math.sin(c.th) * side) * S];
  }

  /** Geländepunkt auf der Oberfläche; neben der aufgerollten Bahn schließt sich der Schnee über der Röhre. */
  skin(x, z) {
    const w = this.world, q = w.roll(x), a = Math.abs(z), base = this.base(x);
    if (!q || a <= STRIP) return this.at(x, base - w.side(x, z), z);
    const c = this.course.at(x), k = q / TUBE, ang = STRIP * k, o = a - STRIP, wide = smooth(q * 1.6);
    const rim = (1 - Math.cos(ang)) / k, side = Math.sign(z) * (Math.sin(ang) / k + o), hill = rim + 34 * (1 - Math.exp(-o / 60)) - o * o / (o + 260) * 0.55, far = w.sideRaw(x, z);
    const h = Math.max(hill, far) * wide + (rim * Math.exp(-o / 90) + far) * (1 - wide);
    return [(c.x + Math.cos(c.th) * side) * S, -(base - h) * S, (c.z + Math.sin(c.th) * side) * S];
  }
}
