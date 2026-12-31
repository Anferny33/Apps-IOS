// Verlauf der Piste von oben gesehen. Die Regeln rechnen auf einer geraden Strecke
// (x = Streckenmeter, z = quer dazu); hier wird sie in weite Kurven gelegt.
// Vorn ist -z, rechts ist +x, wie die Kamera in Three.js.
import { createRng } from './world.js';

const STEP = 10;
const FROM = -2000;
const STRAIGHT = 1300; // so lange geht es am Start geradeaus

export class Course {
  constructor(seed = 1) {
    this.rng = createRng(seed ^ 0x51ed270b);
    this.base = FROM / STEP;
    this.pts = [{ x: 0, z: -FROM, th: 0, k: 0 }];
    this.side = this.rng() < 0.5 ? -1 : 1;
    this.run(STRAIGHT - FROM, 0);
  }

  get endS() { return (this.base + this.pts.length - 1) * STEP; }

  ensure(s) { while (this.endS < s + 400) this.bend(); }

  /** Abwechselnd nach links und rechts, dazwischen kurze gerade Stücke. */
  bend() {
    const from = this.pts.at(-1).th, to = this.side * (0.25 + this.rng() * 0.7);
    this.side = -this.side;
    this.run(Math.max(700, Math.abs(to - from) * (1700 + this.rng() * 900)), to);
    if (this.rng() < 0.5) this.run(200 + this.rng() * 500, to);
  }

  run(len, to) {
    const n = Math.round(len / STEP), p = this.pts.at(-1), from = p.th;
    let { x, z } = p;
    for (let i = 1; i <= n; i++) {
      const t = i / n, m = t - 0.5 / n, mid = from + (to - from) * m * m * (3 - 2 * m);
      x += Math.sin(mid) * STEP; z -= Math.cos(mid) * STEP;
      this.pts.push({ x, z, th: from + (to - from) * t * t * (3 - 2 * t), k: (to - from) * 6 * t * (1 - t) / (n * STEP) });
    }
  }

  /** Mittellinie an einer Stelle: Lage x/z, Richtung th, Krümmung k (positiv = Rechtskurve). */
  at(s) {
    this.ensure(s);
    const f = Math.max(0, s / STEP - this.base), i = Math.floor(f), t = f - i, a = this.pts[i], b = this.pts[i + 1], mix = (u, v) => u + (v - u) * t;
    return { x: mix(a.x, b.x), z: mix(a.z, b.z), th: mix(a.th, b.th), k: mix(a.k, b.k) };
  }

  curve(s) { return this.at(s).k; }

  /** Punkt neben der Mittellinie; `side` positiv = rechts. */
  place(s, side = 0) {
    const p = this.at(s);
    return [p.x + Math.cos(p.th) * side, p.z + Math.sin(p.th) * side];
  }

  trim(s) {
    const cut = Math.floor(s / STEP) - this.base - 1;
    if (cut > 200) { this.pts.splice(0, cut); this.base += cut; }
  }
}
