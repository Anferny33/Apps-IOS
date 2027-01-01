// Bewegliche Figur: Haltungen als Zahlen, dazwischen federn alle Gelenke. Kein DOM, kein Three.js.
// Längen in Figurhöhen, Winkel im Bogenmaß. „Vorn“ heißt zur Nase des Boards, „Zehen“ zur Bauchseite.

// hy: Hüfte über dem Deck · hx: Hüfte zu den Zehen · hz: Hüfte zur Nase · yaw/tw/look: Hüfte, Brust und Kopf nach vorn gedreht
// bend: Oberkörper nach vorn gebeugt · side: Oberkörper zur Nase geneigt · nod: Kopf senken (+) oder heben (−), gemessen am Horizont
// Arme f = vorderer, r = hinterer: Höhe und Richtung (0 seitlich, + nach vorn vor den Bauch) von Ober- (1, 2) und Unterarm (3, 4)
// feet: halber Abstand der Füße · bt/bp: Board quer drehen und Nase heben
const base = {
  hy: 0.27, hx: -0.01, hz: 0, yaw: 0.22, tw: 0.42, look: 0.78, bend: 0.34, side: 0.05, nod: 0.06,
  f1: -0.42, f2: 0.35, f3: -0.1, f4: 0.75, r1: -0.38, r2: -0.2, r3: 0.02, r4: 0.25, feet: 0.165, bt: 0, bp: 0,
};
export const POSES = {
  ride: base,
  toe: { ...base, hy: 0.235, hx: 0.045, bend: 0.62, tw: 0.3, nod: 0.05, f1: 0.12, f2: 0.35, f3: 0.3, f4: 0.5, r1: -0.75, r2: 0.55, r3: -0.95, r4: 0.7 },   // Rechtskurve auf den Zehen, Hand zum Schnee
  heel: { ...base, hy: 0.215, hx: -0.075, bend: 0.72, tw: 0.5, nod: 0.04, f1: 0.05, f2: 0.95, f3: 0.2, f4: 1.15, r1: 0.3, r2: 0.35, r3: 0.55, r4: 0.7 },     // Linkskurve: absitzen, Arme vor
  air: { ...base, hy: 0.235, bend: 0.3, nod: 0.12, f1: 0.45, f2: 0.1, f3: 0.75, f4: 0.3, r1: 0.55, r2: -0.1, r3: 0.95, r4: 0.1, bp: 0.12 },
  grab: { ...base, hy: 0.195, hx: 0.01, bend: 1.0, side: 0.22, tw: 0.15, nod: 0.2, f1: -1.05, f2: 0.9, f3: -1.3, f4: 0.8, r1: 0.8, r2: -0.35, r3: 1.15, r4: -0.3, feet: 0.15 },
  grind: { ...base, hy: 0.235, hx: -0.02, bend: 0.36, tw: 0.5, f1: 0.08, f2: 0.1, f3: 0.18, f4: 0.2, r1: 0.12, r2: -0.1, r3: 0.28, r4: 0, bt: 0.95 },
  crash: { ...base, hy: 0.23, hx: -0.03, bend: 0.5, tw: 0, look: 0.2, nod: 0.1, f1: 0.7, f2: 0.4, f3: 1.0, f4: 0.3, r1: 0.6, r2: 0.3, r3: 1.1, r4: 0.4 },
  stand: { ...base, hy: 0.298, bend: 0.1, yaw: 0.28, tw: 0.4, look: 0.42, nod: 0.02, side: 0, f1: -0.75, f2: 0.25, f3: -0.35, f4: 0.9, r1: -0.8, r2: 0.2, r3: -1.0, r4: 0.7, feet: 0.15 },
  // Superkräfte: Brust nach vorn gedreht, damit die Ausrüstung in Fahrtrichtung zeigt
  boost: { ...base, hy: 0.215, yaw: 0.72, tw: 0.68, look: 0.12, bend: 0.78, nod: -0.06, f1: -0.42, f2: -0.85, f3: -0.2, f4: -1.05, r1: -0.42, r2: -0.85, r3: -0.2, r4: -1.05 },   // Raketenschub: Arme nach hinten angelegt
  hang: { ...base, hy: 0.305, yaw: 0.72, tw: 0.66, look: 0.1, bend: 0.06, nod: 0.12, f1: 0.75, f2: 0.25, f3: 1.3, f4: 0.5, r1: 0.75, r2: 0.25, r3: 1.3, r4: 0.5, feet: 0.14, bp: 0.16 },   // Gleitschirm: an den Leinen
  leap: { ...base, hy: 0.2, yaw: 0.5, tw: 0.55, look: 0.3, bend: 0.16, nod: -0.12, f1: 0.2, f2: -0.15, f3: 0.5, f4: -0.2, r1: 0.25, r2: -0.25, r3: 0.55, r4: -0.3, bp: 0.1 },   // Mondsprung: schweben mit ausgebreiteten Armen
  sit: { ...base, hy: 0.3, yaw: 1.57, tw: 0, look: 0, bend: 0.3, side: 0, nod: 0.02, f1: -0.5, f2: 0.6, f3: -0.2, f4: 1.2, r1: -0.5, r2: 0.6, r3: -0.2, r4: 1.2 },   // im Sattel: schaut geradeaus; Hände, Füße und Hüfte hält das Reittier (mounts.js)
  dangle: { ...base, hy: 0.318, hx: 0, yaw: 0.9, tw: 0.62, look: 0.05, bend: 0.02, nod: 0.04, f1: 0.9, f2: 0.2, f3: 1.3, f4: 0.3, r1: 0.9, r2: 0.2, r3: 1.3, r4: 0.3, feet: 0.13, bp: 0.2 },   // hängt am Glider
  aim: { ...base, yaw: 0.68, tw: 0.66, look: 0.12, bend: 0.22, f1: 0.1, f2: 1.25, f3: 0.62, f4: 1.95, r1: -0.35, r2: 0.75, r3: 0.85, r4: 1.2 },   // Rocket Launcher: Rohr auf der Schulter
  roar: { ...base, hy: 0.22, yaw: 0.72, tw: 0.68, look: 0.1, bend: 0.02, nod: -0.42, f1: 0.05, f2: -0.45, f3: 0.6, f4: -0.1, r1: 0.05, r2: -0.45, r3: 0.6, r4: -0.1 },   // Brüller: Brust raus, Arme auf
};
/** Haltung zu jeder Superkraft. Beim Lenken bestimmen Beine und Rumpf die Kurve, Arme und Blickrichtung die Kraft. */
export const POWER_POSE = { rakete: 'boost', schirm: 'hang', mond: 'leap', werfer: 'aim', bruell: 'roar' };
const UPPER = ['yaw', 'tw', 'look', 'nod', 'f1', 'f2', 'f3', 'f4', 'r1', 'r2', 'r3', 'r4'];
export const upper = (legs, arms) => ({ ...legs, ...Object.fromEntries(UPPER.map(k => [k, arms[k]])) });
export const KEYS = Object.keys(base);
const ARM = new Set(['f1', 'f2', 'f3', 'f4', 'r1', 'r2', 'r3', 'r4']);

/** Mischt zwei Haltungen. */
export const blend = (a, b, t) => Object.fromEntries(KEYS.map(k => [k, a[k] + (b[k] - a[k]) * t]));

export class Puppet {
  constructor(name = 'ride') { this.p = { ...POSES[name] }; this.v = Object.fromEntries(KEYS.map(k => [k, 0])); }

  /** Alle Gelenke federn auf `to` zu; `add` verschiebt einzelne Werte (Schwung, Atmen, Wackeln). */
  update(to, dt, add = {}) {
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      for (const k of KEYS) {
        const stiff = ARM.has(k) ? 170 : 260, damp = ARM.has(k) ? 15 : 25; // Arme schwingen etwas nach
        this.v[k] += ((to[k] + (add[k] ?? 0) - this.p[k]) * stiff - this.v[k] * damp) * h; this.p[k] += this.v[k] * h;
      }
    }
    this.p.hy = Math.max(0.17, Math.min(0.325, this.p.hy));
    return this.p;
  }

  /** Stoß auf die Knie: Landung positiv, Absprung negativ. */
  kick(k) { this.v.hy -= k * 1.5; this.v.bend += k * 4.5; this.v.f1 -= k * 6; this.v.r1 -= k * 6; }
}

/**
 * Knie zwischen Hüfte h und Knöchel a. l1, l2: Längen von Ober- und Unterschenkel, pole: Richtung, in die das Knie zeigt.
 * Reicht das Bein nicht, wird es gestreckt. Liefert { knee, stretch }.
 */
export function knee(h, a, l1, l2, pole) {
  const d = [a[0] - h[0], a[1] - h[1], a[2] - h[2]], len = Math.hypot(...d) || 1e-6, stretch = Math.max(1, len / ((l1 + l2) * 0.985)), p = l1 * stretch, q = l2 * stretch;
  const u = d.map(v => v / len), along = Math.max(-p, Math.min(p, (p * p - q * q + len * len) / (2 * len))), off = Math.sqrt(Math.max(0, p * p - along * along));
  const k = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2], n = pole.map((v, i) => v - u[i] * k), m = Math.hypot(...n) || 1;
  return { knee: h.map((v, i) => v + u[i] * along + n[i] / m * off), stretch };
}
