// Endlose, aus einem Zufallswert erzeugte Strecke. Kein DOM, keine Darstellung.
// x = Strecke bergab, y wächst nach unten, z = quer zur Piste (rechts positiv).
// 25 Einheiten sind 1 m.
export const STEP = 10;
export const HALF = 260;   // halbe Breite der gewalzten Piste
export const LIMIT = 340;  // weiter in den Tiefschnee kommt man nicht
export const SKIRT = 30;   // so breit laufen die Seiten einer Rampe aus
const START_X = -2000;
const START_SLOPE = 0.3;
const FREE_START = 900;
const RUNOUT = 1700; // so weit trägt auch ein sehr schneller Sprung nicht in einen Abgrund
const LISTS = ['rocks', 'ramps', 'rails', 'coins', 'mounts', 'gaps', 'decor'];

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

const smooth = t => t * t * (3 - 2 * t);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Höhe des Geländes neben der Piste: erst Tiefschnee, dahinter sanfte Buckel. */
export function bank(x, z) {
  const o = Math.abs(z) - HALF;
  if (o <= 0) return 0;
  if (o < 80) return o * o * 0.006;
  const f = o - 80, side = z < 0 ? 2.1 : 0;
  const near = 38.4 + 90 * (1 - Math.exp(-f / 95)) + Math.min(1, f / 220) * (26 * Math.sin(x * 0.0041 + side) + 16 * Math.sin(x * 0.0097 + z * 0.006 + side));
  // Weiter draußen: rechts wachsen bewaldete Hügel, links fällt es zum Tal ab
  const t = clamp((f - 260) / 1300, 0, 1), far = t * t * (3 - 2 * t);
  return near + far * (z < 0 ? -120 + 190 * Math.sin(x * 0.00117 + 1.1) : 230 + 210 * Math.sin(x * 0.00093));
}

export class World {
  /** course.mounts: Yeti, Schneemobil, Enten und Glider kommen auf der Strecke vor. */
  constructor(seed = 1, course = {}) {
    this.course = course;
    this.rng = createRng(seed);
    this.base = START_X / STEP; // Index des ersten gespeicherten Punkts
    this.heights = [START_X * START_SLOPE];
    this.slopes = [START_SLOPE];
    this.h = START_X * START_SLOPE;
    this.s = START_SLOPE;
    for (const k of LISTS) this[k] = [];
    this.last = '';
    this.path = 0; // wo die Ideallinie gerade verläuft
    this.lastLip = -Infinity;
    const never = course.mounts ? 0 : Infinity;
    this.nextMountX = 4200 + never;
    this.nextDuckX = 2500 + never;
    this.nextGliderX = 9000 + never;
    this.nextKind = this.rng() < 0.5 ? 'yeti' : 'snowmobile';
    this.intro = ['kicker', 'rocks', 'rail', 'kicker'];
    this.emit(-START_X + FREE_START, START_SLOPE);
    this.coinLine(420, 8, 0, 60);
    this.path = 60;
    this.scatter(START_X);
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

  groundAt(x, z = 0) {
    const y = this.baseAt(x);
    return y == null ? null : y - bank(x, z) - this.rampAt(x, z);
  }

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

  gapAt(x) {
    return this.gaps.find(g => !g.ice && x > g.x0 && x < g.x1) ?? null;
  }

  /** Abgrund mit einer Eisbrücke schließen. */
  freeze(g) {
    if (g.ice) return;
    g.ice = true;
    const i0 = Math.round(g.x0 / STEP) - this.base, i1 = Math.round(g.x1 / STEP) - this.base, k = (g.y1 - g.y0) / (g.x1 - g.x0);
    for (let i = Math.max(0, i0 + 1); i < i1; i++) { this.heights[i] = g.y0 + k * (i - i0) * STEP; this.slopes[i] = k; }
  }

  // ---- Erzeugung ----

  ensure(x) {
    while (this.endX < x + 400) this.addSegment();
  }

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

  /** Neue Spur für das nächste Element, von der letzten aus gut erreichbar. */
  lane(reach = 190) {
    return this.path = clamp(this.path + this.range(-reach, reach), -165, 165);
  }

  addSegment() {
    const from = this.endX;
    const hard = Math.min(1, from / 60000);
    const kind = this.pick(from, hard);
    this.last = kind;
    this[kind](hard);
    for (const c of this.coins) { // Münzen nie im Schnee vergraben
      const g = c.x >= from ? this.groundAt(c.x, c.z) : null;
      if (g != null && c.y > g - 24) c.y = g - 24;
    }
    for (const k of this.rocks) if (k.x >= from - 30) k.y = this.groundAt(k.x, k.z) ?? k.y;
    for (const k of ['rocks', 'coins']) this[k].sort((a, b) => a.x - b.x);
    this.scatter(from);
  }

  pick(x, hard) {
    if (this.intro.length) return this.intro.shift() + 'Segment';
    if (x > this.nextMountX) return 'mountSegment';
    if (x > this.nextGliderX) return 'gliderSegment';
    if (x > this.nextDuckX) return 'duckSegment';
    const w = [
      ['rollSegment', 2.2 - hard],
      ['kickerSegment', 3],
      ['rocksSegment', 2.6 + 1.5 * hard],
      ['railSegment', 2],
      ['gapSegment', x > 5000 ? 0.9 + 1.4 * hard : 0],
    ].filter(([k, v]) => v > 0 && k !== this.last && !(k === 'gapSegment' && this.last === 'kickerSegment'));
    let r = this.rng() * w.reduce((s, e) => s + e[1], 0);
    for (const [k, v] of w) if ((r -= v) <= 0) return k;
    return w[0][0];
  }

  rollSegment() {
    const n = 2 + Math.floor(this.rng() * 2);
    for (let i = 0; i < n; i++) {
      this.emit(this.range(180, 300), this.range(0.5, 0.72));
      const from = this.path;
      if (this.rng() < 0.75) this.coinLine(this.endX - 260, 9, from, this.lane(140));
      this.emit(this.range(150, 210), this.range(-0.2, -0.06)); // Welle, über die man abhebt
      this.emit(60, 0.5);
    }
    this.emit(160, 0.36);
  }

  /** Rampe in einer Spur; daneben kommt man am Boden vorbei. Dahinter wird es steil, damit man weich landet. */
  kickerSegment(hard) {
    const big = this.rng() < 0.25 + 0.3 * hard, len = big ? 260 : 190, k = big ? 0.72 : 0.58;
    const from = this.path, z = this.lane();
    this.emit(220, 0.46);
    this.coinLine(this.endX - 190, 5, from + (z - from) * 0.4, z);
    this.emit(80, 0.36);
    const x0 = this.endX;
    this.emit(len + 40, 0.36);
    const x1 = this.endX;
    this.ramps.push({ x0, x1, len, k, z, w: big ? 84 : 70, big });
    this.coinArc(x1, this.groundAt(x1, z), 0.36 - k, 7, this.rng() < 0.5 ? 380 : 0, z);
    this.lastLip = x1;
    this.emit(big ? 300 : 210, 0.62);
    this.emit(big ? 320 : 250, 0.34);
    this.emit(180, 0.32);
  }

  /** Reihen aus Felsen, durch die immer eine freie Gasse führt. Die Münzen zeigen sie. */
  rocksSegment(hard) {
    this.emit(300, this.range(0.26, 0.4));
    const n = 2 + Math.floor(this.rng() * (1.6 + 1.6 * hard));
    for (let i = 0; i < n; i++) {
      const free = this.lane(150), x = this.endX, few = 1 + Math.floor(this.rng() * (1.8 + 2 * hard));
      const spots = [-215, -108, 0, 108, 215].map(z => z + this.range(-20, 20)).filter(z => Math.abs(z - free) > 82);
      for (let j = 0; j < few && spots.length; j++) this.addRock(x + this.range(-25, 25), spots.splice(Math.floor(this.rng() * spots.length), 1)[0]);
      if (this.rng() < 0.75) this.coinLine(x - 90, 5, free);
      this.emit(this.range(420, 540), this.range(0.24, 0.42));
    }
    this.emit(120, 0.32);
  }

  railSegment(hard) {
    this.emit(200, 0.3);
    const n = 1 + Math.floor(this.rng() * 2.2);
    for (let i = 0; i < n; i++) {
      const slope = this.s, x0 = this.endX + 40, cut = hard > 0.12 && this.rng() < 0.45 && x0 + 600 - this.lastLip >= RUNOUT, len = Math.round(cut ? this.range(980, 1240) : this.range(380, 760)), z = this.lane(i ? 110 : 170);
      const y0 = this.h + slope * 40 - 50, y1 = y0 + slope * len;
      this.rails.push({ x0, y0, x1: x0 + len, y1, z });
      if (this.rng() < 0.75) for (let c = 80; c < len - 40; c += 62) this.addCoin(x0 + c, y0 + slope * c - 30, z);
      if (cut) { // Schiene über einem Abgrund; wer sie verfehlt, landet noch davor und kann springen
        this.emit(640, slope);
        this.addGap(260, 0, slope);
        this.emit(Math.max(60, x0 + len - this.endX), slope);
      } else this.emit(40 + len, slope);
      this.emit(i < n - 1 ? 260 : 360, slope);
    }
    this.emit(120, 0.32);
  }

  gapSegment(hard) {
    const missing = RUNOUT - 460 - (this.endX - this.lastLip);
    if (missing > 0) this.emit(missing + STEP, 0.34);
    this.emit(260, 0.42);
    this.emit(160, -0.14);
    this.emit(40, this.s);
    const width = this.range(170, 220) + 100 * hard, z = this.lane(100);
    for (const side of [-1, 1]) this.addDecor(this.endX - 290, side * (HALF + 20), 'warning', 1);
    this.coinArc(this.endX, this.h, this.s, 7, 540, z);
    this.addGap(width, this.range(45, 85), 0.5);
    this.emit(380, 0.34);
  }

  mountSegment() {
    this.emit(260, 0.28);
    this.mounts.push({ x: this.endX, y: this.h, z: this.lane(), kind: this.nextKind, taken: false });
    this.nextKind = this.rng() < 0.75 ? (this.nextKind === 'yeti' ? 'snowmobile' : 'yeti') : this.nextKind;
    this.nextMountX = this.endX + this.range(5500, 9000);
    this.nextDuckX = Math.max(this.nextDuckX, this.endX + 1800); // nicht direkt hintereinander
    this.emit(300, 0.34);
  }

  /** Eine Gruppe Enten; auf eine springt man auf, die anderen rutschen hinterher. */
  duckSegment() {
    this.emit(180, 0.42);
    this.mounts.push({ x: this.endX, y: this.h, z: this.lane(), kind: 'duck', taken: false });
    this.nextDuckX = this.endX + this.range(3200, 5600);
    this.emit(300, 0.55); // steil genug, dass die Rutschpartie Tempo bringt
  }

  /** Ein Glider wartet in der Luft, gerade so hoch, dass ein normaler Sprung hineinführt. */
  gliderSegment() {
    this.emit(300, 0.3);
    const z = this.lane();
    this.mounts.push({ x: this.endX, y: this.h - 135, z, kind: 'glider', taken: false });
    for (let i = 1; i < 5; i++) this.addCoin(this.endX - 40 - i * 34, this.groundAt(this.endX - 40 - i * 34, z) - 120 + i * 22, z);
    this.nextGliderX = this.endX + this.range(9000, 14000);
    this.nextDuckX = Math.max(this.nextDuckX, this.endX + 1800);
    this.emit(320, 0.32);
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

  addRock(x, z) { this.rocks.push({ x, y: this.groundAt(x, z) ?? this.h, z, hit: false, size: this.range(0.85, 1.25) }); }

  addCoin(x, y, z) { this.coins.push({ x, y, z, taken: false }); }

  addDecor(x, z, kind, size) { this.decor.push({ x, y: this.groundAt(x, z), z, kind, size }); }

  /** Münzen auf dem Schnee, von einer Spur in die andere. */
  coinLine(x, n, z, to = z) {
    for (let i = 0; i < n; i++) {
      const at = z + (to - z) * smooth(n > 1 ? i / (n - 1) : 0), g = this.groundAt(x + i * 46, at) ?? this.h + this.s * (x + i * 46 - this.endX);
      this.addCoin(x + i * 46, g - 26, at);
    }
  }

  /** Münzen entlang einer Flugbahn mit Absprungtempo 500 und Sprungimpuls `jump`. */
  coinArc(x, y, slope, n, jump, z) {
    const vx = 500, vy = slope * vx - jump, T = (jump ? 0.95 : 0.55) / n;
    for (let i = 1; i <= n; i++) {
      const t = i * T;
      this.addCoin(x + vx * t, y - 26 + vy * t + 650 * t * t, z);
    }
  }

  scatter(from) {
    const added = [];
    for (let x = from + this.range(5, 60); x < this.endX - 10; x += this.range(14, 62)) {
      const side = this.rng() < 0.5 ? -1 : 1, z = side * (LIMIT + 110 + 540 * this.rng() ** 1.6);
      const y = this.groundAt(x, z), r = this.rng();
      if (y == null) continue;
      const kind = r < 0.955 ? 'pine' : r < 0.968 ? 'cabin' : r < 0.984 ? 'snowman' : 'boulder';
      const at = kind === 'cabin' ? z + side * 70 : z; // Hütten sind breit und dürfen nicht in die Piste ragen
      added.push({ x, y: this.groundAt(x, at), z: at, kind, size: this.range(0.75, 1.55) });
    }
    this.decor.push(...added);
    this.decor.sort((a, b) => a.x - b.x);
  }
}
