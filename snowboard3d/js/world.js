// Endloser Berg aus einem Zufallswert. Kein DOM, keine Darstellung.
// x = Strecke bergab, y wächst nach unten, z = quer zur Piste (rechts positiv). 25 Einheiten sind 1 m.
// Der Berg besteht aus Abschnitten (Grat, Steilwand, Eisbruch …). Jeder hat seinen eigenen Querschnitt; sie gehen weich ineinander über.
// Im Eistunnel rollt sich die Piste zur Röhre auf: z läuft dann einmal rundherum, siehe place.js.
export const STEP = 10;
export const HALF = 260;   // übliche halbe Breite der Piste; je Abschnitt verschieden, siehe half()
export const SKIRT = 30;   // so breit laufen die Seiten einer Rampe aus
export const TUBE = 150;   // Halbmesser des Eistunnels
export const BAR = 56;       // so hoch über dem Schnee hängt die Griffstange eines wartenden Gliders
export const RING = TUBE * 2 * Math.PI, STRIP = RING / 2; // einmal rundherum, und halb
const DEEP = 80;    // so weit kommt man neben der Piste noch in den Tiefschnee
const START_X = -3000;
const START_SLOPE = 0.4;
const FREE_START = 1000;
const RUNOUT = 2400; // so weit trägt auch ein sehr schneller Sprung nicht in eine Spalte
const BLEND = 900;   // so lang ist der Übergang zwischen zwei Abschnitten
const LISTS = ['rocks', 'ramps', 'rails', 'coins', 'mounts', 'gaps', 'decor', 'gates', 'slicks', 'tunnels'];

/**
 * form: [halbe Breite, dann links und rechts je: Höhe am Pistenrand, Steigung dahinter (negativ = es geht hinunter), Reichweite, dann Zerklüftung, Wald]
 * mix: Gewichte der Bauteile, must: kommt in jedem Fall vor
 */
export const ZONES = {
  grat: { name: 'Gipfelgrat', form: [190, -16, -1.15, 7000, -16, -1.35, 7000, 1, 0], slope: [0.4, 0.46], mix: { rocks: 2.4, gate: 2, kicker: 1.8, roll: 0.9 } },
  wand: { name: 'Steilwand', form: [235, 26, 0.95, 1700, -14, -1.25, 7000, 1, 0], slope: [0.43, 0.5], mix: { kicker: 3.4, rocks: 2.6, gate: 1, rail: 1, roll: 0.8 }, turn: true },
  bruch: { name: 'Eisbruch', form: [265, 20, 0.6, 520, 20, 0.6, 520, 0.8, 0], slope: [0.37, 0.44], mix: { gap: 3, rocks: 2.2, kicker: 1, gate: 0.8, slick: 1 }, must: ['gap', 'gap'], ice: true, tunnel: true },
  schlucht: { name: 'Felsschlucht', form: [210, 40, 1.9, 1600, 40, 1.9, 1600, 1.2, 0], slope: [0.42, 0.5], mix: { rocks: 2.8, kicker: 3.2, gate: 1, rail: 1.2, roll: 0.8 } },
  gletscher: { name: 'Gletscher', form: [295, 16, 0.34, 300, 16, 0.34, 300, 0.45, 0], slope: [0.35, 0.42], mix: { slick: 2, roll: 1.4, gap: 2, kicker: 2.4, rail: 1, rocks: 1.2 }, must: ['slick'], ice: true, tunnel: true },
  wald: { name: 'Bergwald', form: [250, 14, 0.6, 950, 14, 0.6, 950, 0.5, 1], slope: [0.37, 0.44], mix: { rail: 2.4, rocks: 2, kicker: 2.8, gate: 1, roll: 0.8 }, must: ['rail'] },
};
const FIRST = [['grat', 7600], ['wand', 7400], ['bruch', 11500], ['schlucht', 8500], ['gletscher', 11500], ['wald', 9500]];

export function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Stelle in der Röhre auf den kürzesten Wert bringen: −STRIP bis STRIP. */
export const around = z => z - RING * Math.round(z / RING);

const dice = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Weiches Rauschen, 0 bis 1. */
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), s = smooth(x - i), t = smooth(y - j);
  return (dice(i, j) * (1 - s) + dice(i + 1, j) * s) * (1 - t) + (dice(i, j + 1) * (1 - s) + dice(i + 1, j + 1) * s) * t;
}
/** Zerklüftetes Gelände: scharfe Rippen, 0 bis etwa 1. */
const crag = (x, z) => { let v = 0, a = 0.62, f = 1; for (let k = 0; k < 3; k++) { v += a * (1 - Math.abs(noise(x * f / 430 + k * 7.3, z * f / 310 + k * 3.1) * 2 - 1)); a *= 0.45; f *= 2.3; } return v; };

export class World {
  /** course.mounts: Yeti, Schneemobil, Enten und Glider kommen auf der Strecke vor; 'soon' zum Ausprobieren alle früh und öfter. */
  constructor(seed = 1, course = {}) {
    this.course = course;
    this.rng = createRng(seed);
    this.base = START_X / STEP; // Index des ersten gespeicherten Punkts
    this.heights = [0]; this.slopes = [-0.62]; this.h = 0; this.s = -0.62;
    for (const k of LISTS) this[k] = [];
    this.last = ''; this.path = 0; // wo die Ideallinie gerade verläuft
    this.lastLip = -Infinity; this.calm = Infinity; // ab hier ist ein Stück freie Bahn, dort bricht die Lawine los
    const soon = this.soon = course.mounts === 'soon', never = course.mounts ? 0 : Infinity;
    this.nextDuckX = this.nextMountX = 6200 + never; this.nextGliderX = (soon ? 10400 : 19000) + never; // der Glider erst nach dem freien Lauf, in dem die Lawine losbricht
    this.nextKind = this.rng() < 0.5 ? 'yeti' : 'snowmobile';
    this.plan = [...FIRST]; this.past = []; this.zones = []; this.knots = [];
    this.turnZone('grat', FIRST[0][1]); this.plan.shift();
    this.intro = soon ? ['duck', 'gate', 'mount', 'gate', 'mount', 'kicker', 'rocks'] : course.mounts ? ['gate', 'rocks', 'duck', 'kicker'] : ['gate', 'rocks', 'kicker'];
    // Gipfel: dahinter fällt der Berg steil ab, davor geht es sanft los
    this.emit(2500, -0.62); this.emit(380, 0.02); this.emit(160, 0.12); this.emit(520, START_SLOPE);
    const top = this.baseAt(0); for (let i = 0; i < this.heights.length; i++) this.heights[i] -= top; this.h -= top;
    this.emit(FREE_START - this.endX, START_SLOPE);
    this.coinLine(620, 8, 0, 60); this.path = 60;
    this.addDecor(-95, -75, 'cross', 1); this.scatter(START_X);
  }

  get endX() { return (this.base + this.heights.length - 1) * STEP; }

  // ---- Abfragen ----

  /** Höhe der Mittellinie ohne Rampen und Ränder. */
  baseAt(x) {
    const f = x / STEP - this.base, i = Math.floor(f);
    const a = this.heights[i], b = this.heights[i + 1];
    if (a == null) return null;
    if (f === i) return a;
    return b == null ? null : a + (b - a) * (f - i);
  }

  /** Querschnitt an dieser Stelle, zwischen den Abschnitten gemischt. */
  form(x) {
    if (x === this.formX) return this.formV;
    const k = this.knots; let i = k.length - 1;
    while (i > 0 && k[i].x > x) i--;
    const a = k[i], b = k[i + 1]; this.formX = x;
    if (!b || x <= a.x) return this.formV = a.f;
    const t = smooth((x - a.x) / (b.x - a.x)); return this.formV = a.f.map((v, n) => v + (b.f[n] - v) * t);
  }

  /** Abschnitt an dieser Stelle. */
  zoneAt(x) { let z = this.zones[0]; for (const q of this.zones) if (q.x <= x) z = q; return z; }

  /** 0 = offene Piste, 1 = geschlossener Eistunnel; dazwischen rollt sich die Piste auf. */
  roll(x) {
    for (const t of this.tunnels) { if (t.x0 > x) break; if (x < t.x1) return Math.min(smooth((x - t.x0) / t.in), smooth((t.x1 - x) / t.out)); }
    return 0;
  }

  /** Halbe Breite der Piste. */
  half(x) { const q = Math.min(1, this.roll(x) * 3), h = this.form(x)[0]; return q ? h + (STRIP - h) * q : h; }

  /** Geht es auf dieser Seite (-1 links, 1 rechts) in die Tiefe? */
  drops(x, side) { return this.form(x)[side < 0 ? 2 : 5] < -0.6 && this.roll(x) < 0.05; }

  /** So weit nach außen kann man überhaupt kommen. */
  limit(x, side) { const q = this.roll(x); return q > 0.98 ? Infinity : this.drops(x, side) ? 1500 : Math.min(this.half(x) + DEEP * Math.max(0, 1 - q * 3), STRIP - 20); }

  /** Höhe des Geländes über der Mittellinie: Mulde, Wand oder Abgrund. `rough`: mit Zacken. Wo sich die Bahn aufrollt, ist sie selbst glatt. */
  side(x, z, rough = true) {
    const q = this.roll(x), fade = q ? 1 - smooth(q * 3) : 1;
    return fade ? fade * this.sideRaw(x, z, rough) : 0;
  }

  /** Dasselbe ohne Rücksicht auf den Tunnel. */
  sideRaw(x, z, rough = true) {
    const f = this.form(x), k = z < 0 ? 1 : 4, a = Math.abs(z), half = f[0], c = f[k];
    if (a <= half) return c * (a / half) ** 2;
    const o = a - half, e = o * o / (o + 70), h = f[k + 2];
    const v = c + 2 * c / half * 80 * (1 - Math.exp(-o / 80)) + Math.sign(f[k + 1]) * h * (1 - Math.exp(-Math.abs(f[k + 1]) * e / h));
    return rough && o > 40 ? v + f[7] * Math.min(1, (o - 40) / 260) * (24 + Math.min(o, 1100) * 0.13) * (crag(x, z) - 0.5) : v;
  }

  /** Zerklüftung an dieser Stelle, 0 bis etwa 1; auch für Eis an den Wänden. */
  rough(x, z) { return crag(x, z); }

  /** Höhe der Piste ohne den Querschnitt; null über einer Spalte. */
  levelAt(x, z = 0) { const y = this.baseAt(x); return y == null ? null : y - this.rampAt(x, z); }

  groundAt(x, z = 0) { const y = this.levelAt(x, z); return y == null ? null : y - this.side(x, z); }

  /** Steigung in Fahrtrichtung, positiv = bergab. */
  slopeAt(x, z = 0) {
    const f = x / STEP - this.base, i = Math.floor(f);
    const a = this.slopes[i] ?? START_SLOPE, b = this.slopes[i + 1] ?? a;
    return a + (b - a) * (f - i) - this.rampAt(x, z, true);
  }

  /** Höhe einer Rampe an dieser Stelle, mit `slope` ihre Steigung. Hinter der Kante ist sie zu Ende. */
  rampAt(x, z, slope = false) {
    for (const r of this.ramps) {
      if (r.x0 > x) break;
      const side = Math.abs(z - r.z);
      if (x > r.x1 || side >= r.w + SKIRT) continue;
      const t = Math.min(1, (x - r.x0) / r.len), f = side <= r.w ? 1 : 1 - smooth((side - r.w) / SKIRT);
      return f * r.k * (slope ? smooth(t) : r.len * (t ** 3 - t ** 4 / 2) + Math.max(0, x - r.x0 - r.len));
    }
    return 0;
  }

  gapAt(x) { return this.gaps.find(g => !g.ice && x > g.x0 && x < g.x1) ?? null; }

  /** Blankeis unter dieser Stelle; darauf wird man schneller. */
  slickAt(x, z) { return this.slicks.find(s => x > s.x0 && x < s.x1 && Math.abs(z - s.z) < s.w) ?? null; }

  /** Spalte mit einer Eisbrücke schließen. */
  freeze(g) {
    if (g.ice) return;
    g.ice = true;
    const i0 = Math.round(g.x0 / STEP) - this.base, i1 = Math.round(g.x1 / STEP) - this.base, k = (g.y1 - g.y0) / (g.x1 - g.x0);
    for (let i = Math.max(0, i0 + 1); i < i1; i++) { this.heights[i] = g.y0 + k * (i - i0) * STEP; this.slopes[i] = k; }
  }

  // ---- Erzeugung ----

  ensure(x) { while (this.endX < x + 400) this.addSegment(); }

  trim(x) {
    const cut = Math.floor(x / STEP) - this.base - 1;
    if (cut > 200) {
      this.heights.splice(0, cut);
      this.slopes.splice(0, cut);
      this.base += cut;
    }
    for (const k of LISTS) {
      const list = this[k];
      let n = 0;
      while (n < list.length && (list[n].x1 ?? list[n].x) < x) n++;
      if (n) list.splice(0, n);
    }
    while (this.knots.length > 2 && this.knots[1].x < x) { this.knots.shift(); this.formX = null; }
    while (this.zones.length > 1 && this.zones[1].x < x) this.zones.shift();
  }

  /** Gelände anhängen; die Steigung geht weich in `target` über. */
  emit(len, target) {
    const n = Math.max(1, Math.round(len / STEP)), from = this.s;
    for (let i = 1; i <= n; i++) {
      this.s = from + (target - from) * smooth(i / n);
      this.h += this.s * STEP;
      this.heights.push(this.h);
      this.slopes.push(this.s);
    }
  }

  range(a, b) { return a + (b - a) * this.rng(); }
  /** Übliche Steigung des Abschnitts. */
  tilt() { return this.range(...this.kind.slope); }
  get wide() { return this.kind.form[0]; }

  /** Neue Spur für das nächste Element, von der letzten aus gut erreichbar. */
  lane(reach = 190, room = 95) { const w = this.wide - room; return this.path = clamp(this.path + this.range(-reach, reach), -w, w); }

  /** Nächster Abschnitt: Der Querschnitt geht über BLEND hinweg in den neuen über. */
  turnZone(id, len) {
    const zone = this.kind = ZONES[id], x = this.zones.length ? this.endX : START_X; let f = [...zone.form];
    if (zone.turn && this.rng() < 0.5) f = [f[0], f[4], f[5], f[6], f[1], f[2], f[3], f[7], f[8]]; // gespiegelt: Wand mal links, mal rechts
    if (this.knots.length) this.knots.push({ x, f: this.knots.at(-1).f }, { x: x + BLEND, f }); else this.knots.push({ x, f });
    this.due = [...zone.must ?? []]; this.formX = null; this.zones.push({ x, id, name: zone.name }); this.past.push(id); if (this.past.length > 3) this.past.shift();
    this.zoneEnd = x + len + (this.zones.length > 1 ? 0 : -START_X); this.tunnelX = zone.tunnel ? x + len * 0.42 : Infinity;
  }

  addSegment() {
    const from = this.endX;
    const hard = Math.min(1, from / 90000);
    if (from >= this.zoneEnd) {
      if (this.calm === Infinity) { this.calm = from; this.emit(2600, 0.44); }
      const [id, len] = this.plan.shift() ?? [this.fresh(), this.range(7500, 11500)];
      this.turnZone(id, len); this.emit(BLEND + 100, this.tilt()); this.path = clamp(this.path, 95 - this.wide, this.wide - 95); this.last = '';
    } else {
      const kind = this.pick(from, hard);
      this.last = kind;
      this[`${kind}Segment`](hard); if (['roll', 'gate', 'slick', 'kicker'].includes(kind)) this.border(from);
    }
    for (const c of this.coins) { // Münzen nie im Schnee vergraben
      const g = c.x >= from ? this.groundAt(c.x, c.z) : null;
      if (g != null && c.y > g - 24) c.y = g - 24;
    }
    for (const k of this.rocks) if (k.x >= from - 30) k.y = this.groundAt(k.x, k.z) ?? k.y;
    for (const k of ['rocks', 'coins']) this[k].sort((a, b) => a.x - b.x);
    this.scatter(from);
  }

  fresh() { const l = Object.keys(ZONES).filter(k => !this.past.includes(k)); return l[Math.floor(this.rng() * l.length)]; }

  pick(x, hard) {
    if (this.intro.length) return this.intro.shift();
    if (x > this.tunnelX) { this.tunnelX = Infinity; return 'tunnel'; }
    if (x >= this.nextGliderX) return 'glider';
    if (x >= this.nextMountX) return 'mount';
    if (x >= this.nextDuckX) return 'duck';
    if (this.due.length && this.last !== 'kicker' && this.last !== this.due[0]) return this.due.shift();
    const w = Object.entries(this.kind.mix).filter(([k]) => k !== this.last && !(k === 'gap' && this.last === 'kicker')).map(([k, v]) => [k, v * (k === 'rocks' ? 1 + 0.5 * hard : k === 'roll' ? 1 - 0.4 * hard : 1)]);
    let r = this.rng() * w.reduce((s, e) => s + e[1], 0);
    for (const [k, v] of w) if ((r -= v) <= 0) return k;
    return w[0][0];
  }

  rollSegment() {
    const n = 2 + Math.floor(this.rng() * 2);
    for (let i = 0; i < n; i++) {
      this.emit(this.range(260, 400), this.range(0.56, 0.72));
      const from = this.path;
      if (this.rng() < 0.75) this.coinLine(this.endX - 380, 9, from, this.lane(140), 62);
      this.emit(this.range(200, 280), this.range(-0.04, 0.1)); // Welle, über die man abhebt
      this.emit(80, 0.56);
    }
    this.emit(420, this.tilt());
  }

  /** Rampen in einer Spur; daneben kommt man am Boden vorbei. Dahinter wird es steil, damit man weich landet. */
  kickerSegment(hard) {
    const n = 1 + Math.floor(this.rng() * 2);
    for (let i = 0; i < n; i++) {
      const big = this.rng() < 0.3 + 0.3 * hard, len = big ? 290 : 210, k = big ? 0.74 : 0.6;
      const from = this.path, z = this.lane(190, 115);
      this.emit(300, 0.48);
      this.coinLine(this.endX - 290, 5, from + (z - from) * 0.4, z, 62);
      this.emit(110, 0.4);
      const x0 = this.endX;
      this.emit(len + 40, 0.4);
      const x1 = this.endX;
      this.ramps.push({ x0, x1, len, k, z, w: big ? 80 : 68, big });
      this.coinArc(x1, this.groundAt(x1, z), 0.4 - k, 7, this.rng() < 0.5 ? 380 : 0, z);
      this.lastLip = x1;
      this.emit(big ? 520 : 360, 0.68);
      if (this.rng() < 0.45) this.gates.push({ x: this.endX, z, w: 92, done: false }); // im Flug hindurch
      this.emit(big ? 520 : 420, 0.42);
      this.emit(big ? 380 : 260, this.tilt());
    }
  }

  /** Reihen aus Felsen oder Eisblöcken, durch die immer eine freie Gasse führt. Die Münzen zeigen sie. */
  rocksSegment(hard) {
    this.emit(420, this.tilt());
    const n = 2 + Math.floor(this.rng() * (1.9 + 1.8 * hard)), w = this.wide - 42, step = w / 2;
    for (let i = 0; i < n; i++) {
      const free = this.lane(150), x = this.endX, few = 1 + Math.floor(this.rng() * (2 + 2 * hard));
      const spots = [-w, -step, 0, step, w].map(z => z + this.range(-16, 16)).filter(z => Math.abs(z - free) > 86);
      for (let j = 0; j < few && spots.length; j++) this.addRock(x + this.range(-25, 25), spots.splice(Math.floor(this.rng() * spots.length), 1)[0]);
      if (this.rng() < 0.75) this.coinLine(x - 120, 5, free, free, 60);
      this.emit(this.range(600, 780), this.tilt());
    }
    this.emit(160, this.tilt());
  }

  /** Einzelne Brocken am Rand der Piste: knapp vorbeifahren bringt Punkte. Die Ideallinie bleibt frei. */
  border(from) {
    for (let x = from + this.range(260, 620); x < this.endX - 200; x += this.range(420, 820)) {
      const side = this.rng() < 0.5 ? -1 : 1, z = side * this.range(this.wide * 0.62, this.wide - 24), near = (o, pad) => x > (o.x0 ?? o.x) - 140 && x < (o.x1 ?? o.x) + pad;
      const coin = this.coins.some(c => Math.abs(c.x - x) < 90 && Math.abs(c.z - z) < 90);
      if (!coin && !this.ramps.some(o => near(o, 1300) && Math.abs(o.z - z) < o.w + 120) && ![...this.gates, ...this.slicks].some(o => near(o, 140) && Math.abs(o.z - z) < o.w + 50) && !this.rocks.some(o => Math.abs(o.x - x) < 380)) this.addRock(x, z);
    }
  }

  /** Tore aus Wimpelketten; wer hindurchfährt, bekommt Punkte. */
  gateSegment(hard) {
    this.emit(300, this.tilt());
    const n = 1 + Math.floor(this.rng() * 2.4);
    for (let i = 0; i < n; i++) {
      const from = this.path, z = this.lane(i ? 200 : 130, 105), x = this.endX;
      this.gates.push({ x, z, w: 92, done: false });
      if (i && hard > 0.05 && Math.abs(z - from) > 130) { this.addRock(x - 290, from); this.coinLine(x - 180, 3, from + (z - from) * 0.6, z, 60); } else this.coinLine(x - 300, 5, from, z, 60);
      this.emit(this.range(620, 760), this.tilt());
    }
  }

  /** Blankeis: eine glatte Bahn, die schneller macht. */
  slickSegment() {
    this.emit(260, this.tilt());
    const n = 1 + Math.floor(this.rng() * 2);
    for (let i = 0; i < n; i++) {
      const from = this.path, z = this.lane(170, 110), x0 = this.endX, len = this.range(520, 820);
      this.coinLine(x0 - 260, 4, from, z, 60); this.slicks.push({ x0, x1: x0 + len, z, w: 62, done: false });
      this.emit(len + this.range(420, 560), this.tilt());
    }
  }

  railSegment(hard) {
    this.emit(320, 0.4);
    const n = 1 + Math.floor(this.rng() * 2.2);
    for (let i = 0; i < n; i++) {
      const slope = this.s, x0 = this.endX + 40, cut = hard > 0.12 && this.kind.ice && this.rng() < 0.45 && x0 + 900 - this.lastLip >= RUNOUT, len = Math.round(cut ? this.range(1300, 1560) : this.range(520, 980)), z = this.lane(i ? 110 : 170);
      const y0 = this.h + slope * 40 - 50, y1 = y0 + slope * len;
      this.rails.push({ x0, y0, x1: x0 + len, y1, z });
      if (this.rng() < 0.75) for (let c = 80; c < len - 40; c += 78) this.addCoin(x0 + c, y0 + slope * c - 30, z);
      if (cut) { // Schiene über einer Spalte; wer sie verfehlt, landet noch davor und kann springen
        this.emit(940, slope);
        this.addGap(260, 0, slope);
        this.emit(Math.max(60, x0 + len - this.endX), slope);
      } else this.emit(40 + len, slope);
      this.emit(i < n - 1 ? 420 : 520, slope);
    }
    this.emit(160, this.tilt());
  }

  gapSegment(hard) {
    const missing = RUNOUT - 620 - (this.endX - this.lastLip);
    if (missing > 0) this.emit(missing + STEP, 0.4);
    const n = 1 + Math.floor(this.rng() * (this.kind === ZONES.bruch ? 2.3 : 1.2));
    for (let i = 0; i < n; i++) {
      this.emit(380, 0.5);
      this.emit(200, 0.04);
      this.emit(40, this.s);
      const width = this.range(220, 300) + 110 * hard, z = this.lane(100), x0 = this.endX;
      for (const side of [-1, 1]) this.addDecor(x0 - 420, side * (this.wide + 18), 'warning', 1);
      this.coinArc(x0, this.h - this.side(x0, z), this.s, 7, 540, z);
      this.addGap(width, this.range(70, 120), 0.6);
      this.emit(620, this.tilt()); if (i < n - 1) this.emit(560, this.tilt());
    }
  }

  /** Die Piste rollt sich zu einer Eisröhre auf. Münzen führen an der Wand hoch und über die Decke. */
  tunnelSegment(hard) {
    this.emit(360, 0.4);
    const x0 = this.endX, IN = 900, OUT = 800, n = 2 + (this.rng() < 0.5 ? 1 : 0), each = 1500, x1 = x0 + IN + 200 + n * each + OUT;
    this.emit(x1 - x0, 0.4); this.tunnels.push({ x0, x1, in: IN, out: OUT });
    this.coinLine(x0 + 120, 6, this.path, 0, 70); let dir = this.rng() < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++, dir = -dir) {
      const from = x0 + IN + 220 + i * each; for (let k = 0; k < 20; k++) this.addCoin(from + k * 56, this.baseAt(from + k * 56) - 26, around(dir * RING * smooth(k / 19 * 0.94 + 0.03)));
      if (i && hard > 0.25) for (const z of [(this.rng() < 0.5 ? -1 : 1) * this.range(130, 190), STRIP + this.range(-60, 60)]) this.addRock(from - 130, around(z)); // die Linie der Münzen bleibt frei
    }
    this.path = 0; this.emit(700, this.tilt());
  }

  /** Reittier hinstellen; y liegt auf dem Schnee, beim Glider an der Griffstange. */
  place(kind, z) { this.mounts.push({ x: this.endX, y: this.groundAt(this.endX, z) - (kind === 'glider' ? BAR : 0), z, kind, taken: false }); }

  mountSegment() {
    this.emit(360, 0.36);
    this.place(this.nextKind, this.lane());
    this.nextKind = this.nextKind === 'yeti' ? 'snowmobile' : 'yeti';
    this.nextMountX = this.endX + (this.soon ? this.range(4500, 6500) : this.range(9500, 15000));
    this.nextDuckX = Math.max(this.nextDuckX, this.endX + 2600); // nicht direkt hintereinander
    this.nextGliderX = Math.max(this.nextGliderX, this.endX + 3800);
    this.emit(420, 0.4);
  }

  /** Eine Gruppe Enten; auf eine springt man auf, die anderen rutschen hinterher. */
  duckSegment() {
    this.emit(260, 0.46);
    this.place('duck', this.lane());
    this.nextDuckX = this.endX + (this.soon ? this.range(3600, 5200) : this.range(6000, 10000)); this.nextMountX = Math.max(this.nextMountX, this.endX + 1400); this.nextGliderX = Math.max(this.nextGliderX, this.endX + 1400);
    this.emit(420, 0.6); // steil genug, dass die Rutschpartie Tempo bringt
  }

  /** Ein Glider schwebt so tief, dass man unter ihm durchfährt und die Stange greift. Münzen führen hin. */
  gliderSegment() {
    this.emit(420, 0.36);
    const from = this.path, z = this.lane(); this.place('glider', z);
    this.coinLine(this.endX - 400, 6, from, z, 62);
    this.nextGliderX = this.endX + (this.soon ? this.range(12000, 15000) : this.range(24000, 34000));
    this.nextDuckX = Math.max(this.nextDuckX, this.endX + 7200); this.nextMountX = Math.max(this.nextMountX, this.endX + 7200); // unter dem Flug wartet nichts
    this.emit(460, 0.38);
  }

  addGap(width, drop, landingSlope) {
    const n = Math.round(width / STEP), x0 = this.endX, y0 = this.h;
    const natural = Math.max(0, landingSlope) * n * STEP * (drop ? 0 : 1);
    for (let i = 1; i < n; i++) { this.heights.push(null); this.slopes.push(landingSlope); }
    this.h = y0 + drop + natural;
    this.s = landingSlope;
    this.heights.push(this.h);
    this.slopes.push(this.s);
    this.gaps.push({ x0, y0, x1: this.endX, y1: this.h, counted: false });
  }

  addRock(x, z) { this.rocks.push({ x, y: this.groundAt(x, z) ?? this.h, z, hit: false, size: this.range(0.9, 1.45), ice: !!this.kind.ice }); }

  addCoin(x, y, z) { this.coins.push({ x, y, z, taken: false }); }

  addDecor(x, z, kind, size) { this.decor.push({ x, y: this.groundAt(x, z), z, kind, size }); }

  /** Münzen auf dem Schnee, von einer Spur in die andere. */
  coinLine(x, n, z, to = z, gap = 54) {
    for (let i = 0; i < n; i++) {
      const at = z + (to - z) * smooth(n > 1 ? i / (n - 1) : 0), g = this.groundAt(x + i * gap, at) ?? this.h + this.s * (x + i * gap - this.endX);
      this.addCoin(x + i * gap, g - 26, at);
    }
  }

  /** Münzen entlang einer Flugbahn mit Absprungtempo 720 und Sprungimpuls `jump`. */
  coinArc(x, y, slope, n, jump, z) {
    const vx = 720, vy = slope * vx - jump, T = (jump ? 0.95 : 0.55) / n;
    for (let i = 1; i <= n; i++) {
      const t = i * T;
      this.addCoin(x + vx * t, y - 26 + vy * t + 650 * t * t, z);
    }
  }

  /** Was neben der Piste steht: im Wald Tannen und Hütten, im Eis blaue Blöcke, sonst Felsen. */
  scatter(from) {
    const added = [];
    for (let x = from + this.range(5, 60); x < this.endX - 10;) {
      const f = this.form(x), wood = f[8], side = this.rng() < 0.5 ? -1 : 1, wide = this.half(x), deep = this.drops(x, side), z = side * (wide + DEEP + 60 + (wood > 0.5 ? 620 : 420) * this.rng() ** 1.5), y = this.groundAt(x, z), r = this.rng(), ice = this.zoneAt(x).id === 'bruch' || this.zoneAt(x).id === 'gletscher';
      const near = x; x += wood > 0.3 ? this.range(14, 58) / wood : this.range(140, 420);
      if (y == null || deep || this.roll(near) > 0 || near < 0) continue;
      const kind = wood > 0.5 ? (r < 0.955 ? 'pine' : r < 0.968 ? 'cabin' : r < 0.984 ? 'snowman' : 'boulder') : ice ? 'serac' : 'boulder';
      const at = kind === 'cabin' ? z + side * 70 : z; // Hütten sind breit und dürfen nicht in die Piste ragen
      added.push({ x: near, y: this.groundAt(near, at), z: at, kind, size: this.range(0.75, 1.55) * (kind === 'serac' ? 1.5 : 1) });
    }
    this.decor.push(...added);
    this.decor.sort((a, b) => a.x - b.x);
  }
}
