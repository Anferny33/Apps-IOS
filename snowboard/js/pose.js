// Bewegliche Figur: Haltungen als Zahlen, dazwischen federn alle Gelenke. Kein DOM.
// Winkel: 0 zeigt nach unten, positiv nach hinten (links), negativ nach vorn (rechts).

export const THIGH = 8, SHIN = 6.7;

// hx, hy: Hüfte über dem Deck; ru/rl hinterer Arm (oben/unten), fu/fl vorderer Arm; Füße als x, y und Schuhdrehung
const base = { hx: -1, hy: -20, torso: 0.1, head: 0, ru: 1.05, rl: 1.5, fu: -0.85, fl: -1.35, rx: -12, ry: 0, ra: 0, fx: 11, fy: 0, fa: 0 };
export const POSES = {
  ride: base,
  air: { ...base, hx: 0, hy: -22.5, torso: 0, head: -0.06, ru: 2.2, rl: 2.6, fu: -2.15, fl: -2.6 },
  grab: { ...base, hx: -4, hy: -15.5, torso: 0.62, head: -0.12, ru: 1.9, rl: 1.6, fu: -0.35, fl: 0.25, rx: -9, fx: 9 },
  grind: { ...base, hy: -17.5, torso: 0.04, ru: 1.5, rl: 1.75, fu: -1.5, fl: -1.7 },
  sit: { ...base, hx: 0, hy: 0, torso: 0.12, head: -0.08, ru: -0.75, rl: -1.45, fu: -0.95, fl: -1.5, rx: 11, ry: 18, ra: -0.05, fx: 15, fy: 17, fa: -0.1 },
  cling: { ...base, hx: 0, hy: 0, torso: 0.3, head: -0.2, ru: -1.0, rl: -1.3, fu: -1.1, fl: -1.4, rx: 9, ry: 14, fx: 12, fy: 13 },
  hang: { ...base, hx: -1, hy: -21, torso: 0.16, head: -0.1, ru: 3.0, rl: 3.1, fu: -2.75, fl: -3.0, rx: -10, fx: 11 },
  surf: { ...base, hy: -17.5, torso: 0.14, ru: 1.35, rl: 1.7, fu: -1.25, fl: -1.6, rx: -9, fx: 8 },
  cast: { ...base, hx: -2, hy: -18.5, torso: 0.2, head: -0.1, ru: -1.15, rl: -1.5, fu: -1.3, fl: -1.65, rx: -12, fx: 10 }, // Eiszauber: beide Hände nach vorn
  // Tricks
  reach: { ...base, hx: -5, hy: -13.5, torso: 0.85, head: -0.45, ru: 2.5, rl: 2.9, fu: -0.15, fl: 0.2, rx: -10, fx: 10 },
  twist: { ...base, hx: 0, hy: -21, torso: 0.02, ru: 0.5, rl: -0.9, fu: -0.5, fl: 0.9, rx: -8, fx: 8 },
  super: { ...base, hx: -6, hy: -24, torso: 1.36, head: -1.1, ru: -0.75, rl: -1.45, fu: -1.0, fl: -1.5, rx: -31, ry: -21, ra: 1.4, fx: -30, fy: -27, fa: 1.4 },
  cool: { ...base, hx: -1, hy: -20, torso: -0.05, head: 0, ru: 2.3, rl: 3.0, fu: -1.9, fl: -2.9 },
  tornado: { ...base, hx: 0, hy: -22, torso: 0.02, ru: 2.6, rl: 2.95, fu: -2.6, fl: -2.95, rx: -6, ry: -3, fx: 6, fy: -3 },
  tuck: { ...base, hx: 1, hy: -15, torso: 0.85, head: 0.25, ru: 0.5, rl: -0.7, fu: -0.1, fl: 0.5, rx: -7, fx: 8 },
  hand: { ...base, hx: 0, hy: -24, torso: 0, head: 0, ru: 3.05, rl: 3.1, fu: -3.05, fl: -3.1, rx: -6, ry: -1, fx: 7, fy: -2 },
  juggle: { ...base, hx: 0, hy: -25, torso: -0.05, head: -0.35, ru: 2.5, rl: 2.9, fu: -2.5, fl: -2.9, rx: -8, ry: -6, fx: 8, fy: -7 },
  wings: { ...base, hx: 0, hy: -23, torso: 0.05, head: -0.1, ru: 1.75, rl: 1.7, fu: -1.75, fl: -1.7 },
  hop: { ...base, hx: 0, hy: -27, torso: 0.2, ru: 2.0, rl: 2.3, fu: -2.0, fl: -2.3, rx: -9, ry: -10, fx: 9, fy: -10 },
};
/** Haltung zu jedem Trick aus tricks.js. */
export const STUNT_POSE = { grab: 'reach', dreher: 'twist', schiene: 'twist', superman: 'super', wirbel: 'tornado', meteor: 'tuck', handstand: 'hand', kreisel: 'twist', jongleur: 'juggle', phoenix: 'wings' };
const KEYS = Object.keys(base);

export class Puppet {
  constructor(name = 'ride') { this.p = { ...POSES[name] }; this.v = Object.fromEntries(KEYS.map(k => [k, 0])); }

  /** Alle Gelenke federn auf die Haltung zu; `add` verschiebt einzelne Werte (Schwung, Stauchen, Wackeln). */
  update(name, dt, add = {}) {
    const to = POSES[name];
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      for (const k of KEYS) {
        const arm = k.length === 2 && 'ul'.includes(k[1]), stiff = arm ? 190 : 340, damp = arm ? 17 : 27; // Arme schwingen etwas nach
        this.v[k] += ((to[k] + (add[k] ?? 0) - this.p[k]) * stiff - this.v[k] * damp) * h;
        this.p[k] += this.v[k] * h;
      }
    }
    return this.p;
  }
}

/** Winkel von Ober- und Unterschenkel, damit das Bein von der Hüfte zum Knöchel reicht; bend = Seite des Knies. */
export function leg(hx, hy, ax, ay, bend) {
  const dx = ax - hx, dy = ay - hy, d = Math.min(THIGH + SHIN - 0.01, Math.max(Math.abs(THIGH - SHIN) + 0.01, Math.hypot(dx, dy)));
  const dir = Math.atan2(-dx, dy), a = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d));
  const thigh = dir - bend * a, kx = hx - Math.sin(thigh) * THIGH, ky = hy + Math.cos(thigh) * THIGH;
  return { thigh, kx, ky, shin: Math.atan2(-(ax - kx), ay - ky) };
}

/** Punkt auf der gefahrenen Spur (jüngster zuerst), `want` Einheiten hinter dem Anfang; null, solange sie zu kurz ist. */
export function trailPoint(path, want) {
  for (let k = 1, left = want; k < path.length; k++) {
    const a = path[k - 1], b = path[k], d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d >= left) { const t = d ? left / d : 0; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, a: a.a + (b.a - a.a) * t }; }
    left -= d;
  }
  return null;
}
