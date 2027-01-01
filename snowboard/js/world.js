// Endlose, aus einem Seed erzeugte Strecke. Kein DOM, keine Darstellung.
// 25 Einheiten = 1 m, y zeigt nach unten, Steigung = dy/dx (positiv = bergab).

import { pickGem, GEM_GAP } from './gems.js';

export const STEP = 10;
const START_X = -2000;
const START_SLOPE = 0.3;
const FREE_START = 900;
/** Schwung, mit dem ein Geysir nach oben wirft. */
export const GEYSER = 1080;
const RUNOUT = 1700; // so weit trägt auch ein sehr schneller Sprung nicht in einen Abgrund
const LISTS = ['mouths', 'gangs', 'raupen', 'storms', 'swings', 'ufos', 'balloons', 'pizzas', 'portals', 'whales', 'rocks', 'rails', 'coins', 'mounts', 'gaps', 'decor', 'vents', 'shows', 'obelisks', 'decks', 'leaps', 'floors', 'towers', 'huts', 'plunges', 'kickers', 'hangs', 'banks', 'loops', 'toys'];
/** Tiefer Fall: Höhe der Klippe, Tempo zur Seite und höchstes Falltempo; die Münzen hängen genau auf dieser Bahn. */
export const PLUNGE = { depth: 4200, vx: 520, vmax: 950, g: 900 };
/** Fallstrecke t Sekunden nach der Kante. */
export const plunged = t => { const t1 = PLUNGE.vmax / PLUNGE.g; return t < t1 ? PLUNGE.g * t * t / 2 : PLUNGE.vmax * (t - t1 / 2); };
/** Absprungrampe vor einer großen Schlucht: Mindesttempo und Schwung nach oben. */
/** Looping: mögliche Radien und wie weit man dabei nach vorn kommt. */
export const LOOP = { r: [150, 175, 205], shift: 170 };
export const LEAP = { vx: 660, vy: 960 };
/** Zweite Ebene: Tiefe der Höhle unter der Piste, Dicke ihrer Decke. */
export const DEPTH = 340, ROOF = 66;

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

/** Schanzen im Freeride: Tempo beim Abheben und Neigung, auf die die Flugzeit gerechnet ist. */
export const KICK = { min: 640, max: 780, slope: 0.42 };
const FREE_LAND = 1.1;

/** Die geheimen Kräfte nutzen die Paradestrecke, die am besten zu ihnen passt. */
const SHOW_LIKE = { kugel: 'rakete', glut: 'werfer', griff: 'schirm', duese: 'schirm', feder: 'mond', bahn: 'schirm', glocke: 'werfer', flug: 'schirm', werk: 'rakete' };
const GANG_RUN = { gang: 11000, raupe: 12500, storm: 4600, swing: 6200, ufo: 9500, balloon: 7400, pizza: 10400, portal: 6200, whale: 3600 }; // Länge der Reviere; 1000 sind etwa anderthalb Sekunden
const FOE_GAP = [24000, 14000]; // so viel gewöhnliche Strecke liegt mindestens zwischen zwei Überraschungen, plus Zufall: rund 35 bis 60 Sekunden
const FOE_LIST = { gang: 'gangs', raupe: 'raupen', storm: 'storms', swing: 'swings', ufo: 'ufos', balloon: 'balloons', pizza: 'pizzas', portal: 'portals', whale: 'whales' };
/** Strecke für Freeride: dieselbe Map, aber nur Schanzen, Schienen, Schluchten, Hochwege und tiefe Fälle; keine Felsen, Reittiere und Höhlen. */
export const freeCourse = course => ({ ...course, free: true, deck: null, huts: false, secret: null, canyon: true, tower: true, plunge: true, often: { ...course.often, tower: 1.7, plunge: 1.3 }, intro: ['park', 'hang', 'park'], rail: { min: 420, max: 760, more: 0.6, cutFrom: 2 } });

export class World {
  /** course: Eigenheiten einer Map aus maps.js; ohne Angaben entsteht der Schneeberg. power: Superkraft der Figur, für ihre Paradestrecken. */
  constructor(seed = 1, course = {}, power = null, gang = false) {
    this.course = course; this.power = power;
    this.nextShowX = power ? gang === 'neu' ? 6500 : 15000 : Infinity;
    // Kraftorte: zwei von drei Abschnitten für die Superkraft, im Entwickler-Modus jeder
    this.orte = power && gang === true ? 3 : power && gang === 'neu' ? 1 : 0; this.ortTurn = 0; this.ortNext = Math.floor(createRng(seed * 41 + 9)() * 3);
    this.lastFlight = -Infinity; this.quiet = 0;
    // Eigener Würfel, damit die übrige Strecke dieselbe bleibt; nicht jeder Lauf hat einen geheimen Eingang
    const luck = createRng(seed * 31 + 7);
    this.nextSecretX = course.secret && luck() < 0.7 ? 20000 + luck() * 20000 : Infinity;
    this.deckLuck = createRng(seed * 17 + 3);
    this.nextHutX = course.huts ? 12000 + this.deckLuck() * 6000 : Infinity;
    this.nextPlungeX = course.plunge ? 28000 + this.deckLuck() * 16000 : Infinity;
    this.nextCloudX = course.hang || course.free ? 14000 + this.deckLuck() * 7000 : Infinity;
    this.nextLoopX = course.loops ? 9000 : Infinity; this.nextCatX = course.katze ? gang === 'neu' ? 5000 : 11000 : Infinity;
    // foes: true = alle in zufälliger Reihenfolge, sonst nur die genannte Überraschung (Namen wie in GANG_RUN)
    const when = createRng(seed * 13 + 5); this.gangLuck = when; this.foes = gang === 'neu' ? true : gang; this.bag = gang === 'neu' ? ['portal', 'pizza', ...(course.whale ? ['whale'] : [])] : []; // 'neu': zuerst die neuesten, für den Entwickler-Modus, und dichter hintereinander; ein Portal überspringt etwa 8000
    this.fresh = this.bag.length;  this.foe = this.nextFoe(); this.nextGangX = gang ? 7000 + when() * 9000 : Infinity;
    this.nextTowerX = course.tower ? 7500 + this.deckLuck() * 2500 : Infinity;
    this.nextCanyonX = course.canyon ? 14000 + this.deckLuck() * 5000 : Infinity;
    this.gemLuck = createRng(seed * 23 + 11); this.nextGemX = course.free ? Infinity : 2500 + this.gemLuck() * 3000;
    this.nextDeckX = course.deck ? 10000 + this.deckLuck() * 3000 : Infinity;
    this.rng = createRng(seed);
    this.base = START_X / STEP; // Index des ersten gespeicherten Punkts
    this.heights = [START_X * START_SLOPE];
    this.slopes = [START_SLOPE];
    this.h = START_X * START_SLOPE;
    this.s = START_SLOPE;
    for (const k of LISTS) this[k] = [];
    this.last = '';
    this.lastLip = -Infinity;
    this.nextMountX = 4200;
    this.nextDuckX = 0; this.nextHangX = course.hang || course.free ? 9000 : Infinity;
    this.nextGliderX = 9000;
    if (course.free) {
      this.nextMountX = this.nextDuckX = this.nextGliderX = Infinity; this.odd = 0;
      this.nextCanyonX = 5000 + this.deckLuck() * 3000; this.nextTowerX = 12000 + this.deckLuck() * 4000; this.nextPlungeX = 24000 + this.deckLuck() * 9000;
    }
    this.nextKind = this.rng() < 0.5 ? 'yeti' : 'snowmobile';
    this.intro = [...(course.intro ?? ['kicker', 'rocks', ...(course.hang ? ['hang'] : []), 'duck', 'rail', 'kicker', 'glider'])];
    if (gang && when() < 0.45) this.intro.splice(this.intro.indexOf('duck') + 1 + Math.floor(when() * 2), 0, 'gang'); // mal kommt sie früh, mal spät
    this.emit(-START_X + FREE_START, START_SLOPE);
    this.coinLine(420, 8);
    this.scatter(START_X);
  }

  get endX() { return (this.base + this.heights.length - 1) * STEP; }

  // ---- Abfragen ----

  groundAt(x) {
    const f = x / STEP - this.base, i = Math.floor(f);
    const a = this.heights[i], b = this.heights[i + 1];
    if (a == null) return null;
    if (f === i) return a;
    return b == null ? null : a + (b - a) * (f - i);
  }

  slopeAt(x) {
    const f = x / STEP - this.base, i = Math.floor(f);
    const a = this.slopes[i] ?? START_SLOPE, b = this.slopes[i + 1] ?? a;
    // An einer Schanzenkante springt die Steigung, dort wird nicht gemittelt.
    if (Math.abs(b - a) > 0.4) return a;
    return a + (b - a) * (f - i);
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

  addSegment() {
    const from = this.endX;
    const hard = Math.min(1, from / 60000);
    const kind = this.pick(from, hard);
    this.last = kind;
    this[kind](hard);
    for (const c of this.coins) { // Münzen nie im Schnee vergraben
      const g = c.x >= from ? this.groundAt(c.x) : null;
      if (g != null && c.y > g - 24) c.y = g - 24;
    }
    this.hideGem(from);
    for (const k of ['rocks', 'coins']) this[k].sort((a, b) => a.x - b.x);
    this.scatter(from);
  }

  /** Ab und zu wird eine Münze zum Edelstein; die wertvollen hängen dort, wo man springen muss. */
  hideGem(from) {
    if (from < this.nextGemX) return;
    let kind = pickGem(this.gemLuck()), list; const high = c => (this.groundAt(c.x) ?? -Infinity) - c.y, least = [0, 40, 70, 80, 80];
    do list = this.coins.filter(c => c.x >= from && c.gem == null && high(c) >= least[kind] && high(c) < 400); while (!list.length && --kind >= 0); // hängt nichts hoch genug, wird es ein einfacherer
    if (!list.length) return;
    const c = list[Math.floor(this.gemLuck() * list.length)]; c.gem = kind; this.nextGemX = c.x + GEM_GAP[0] + this.gemLuck() * GEM_GAP[1];
  }

  pick(x, hard) {
    if (this.intro.length) return this.intro.shift() + 'Segment';
    if (x > this.nextSecretX && x - this.lastFlight > 6500) { this.nextSecretX = Infinity; return 'secretSegment'; }
    if (x > this.quiet && x - this.lastFlight > 6500) { // Besonderes: was am längsten überfällig ist; danach erst einmal normale Piste
      const due = [['katze', this.nextCatX - (x < 60000 ? 7000 : 0)], ['gang', this.nextGangX - (this.fresh > 0 ? 60000 : 6000)], ['plunge', this.nextPlungeX], ['hut', this.nextHutX], ['tower', this.nextTowerX], ['cloud', this.nextCloudX], ['canyon', this.nextCanyonX], ['deck', this.nextDeckX], ['show', this.nextShowX - (this.orte ? 9000 : 0)]].filter(d => x > d[1] && (d[0] !== 'gang' || x > this.nextGangX) && (d[0] !== 'show' || x > this.nextShowX) && (d[0] !== 'katze' || x > this.nextCatX)).sort((a, b) => a[1] - b[1])[0];
      if (due) return `${due[0]}Segment`;
    }
    if (x > this.nextLoopX && x - this.lastFlight > 3000) return 'loopSegment';
    if (x > this.nextHangX && x - this.lastFlight > 6500) return 'hangSegment';
    if (x > this.nextMountX) return 'mountSegment';
    if (x > this.nextGliderX) return 'gliderSegment';
    if (x > this.nextDuckX) return 'duckSegment';
    if (this.course.free) { // Schanzen und Schienen im Wechsel, dazu die Eigenheit der Map
      const own = this.course.weights ?? {}, list = [['parkSegment', 8], ['railSegment', 1], ['geyserSegment', own.geyserSegment ? 2 : 0], ['duneSegment', own.duneSegment ? 2 : 0]].filter(([k, v]) => v && (k === 'parkSegment' || k !== this.last));
      let r = this.rng() * list.reduce((s, e) => s + e[1], 0);
      for (const [k, v] of list) if ((r -= v) <= 0) return k;
      return list[0][0];
    }
    const own = this.course.weights ?? {};
    const w = [
      ['rollSegment', 2.4 - hard],
      ['kickerSegment', 3],
      ['rocksSegment', 2 + 1.5 * hard],
      ['railSegment', 2.2],
      ['gapSegment', x > (this.course.gapFrom ?? 5000) ? 1 + 1.6 * hard : 0],
      ['geyserSegment', 0],
      ['duneSegment', 0], ['boxSegment', 0], ['drumSegment', 0], ['ringSegment', 0],
    ].map(([k, v]) => [k, v ? v * (own[k] ?? 1) : k === 'gapSegment' ? 0 : own[k] ?? 0]).filter(([k, v]) => v > 0 && k !== this.last && !(k === 'rocksSegment' && this.last === 'hangSegment') && !(k === 'gapSegment' && ['kickerSegment', 'geyserSegment'].includes(this.last)));
    let r = this.rng() * w.reduce((s, e) => s + e[1], 0);
    for (const [k, v] of w) if ((r -= v) <= 0) return k;
    return w[0][0];
  }

  rollSegment() {
    const n = 2 + Math.floor(this.rng() * 2);
    for (let i = 0; i < n; i++) {
      this.emit(this.range(180, 300), this.range(0.5, 0.72));
      if (this.rng() < 0.6) this.coinLine(this.endX - 150, 5);
      this.emit(this.range(160, 260), this.range(-0.08, 0.14));
    }
    this.emit(160, 0.32);
  }

  /** Welche Überraschung als Nächstes kommt: erst alle einmal in zufälliger Reihenfolge, dann neu gemischt. */
  nextFoe() {
    if (typeof this.foes === 'string') return this.foes;
    if (!this.bag.length) { this.bag = Object.keys(GANG_RUN).filter(k => k !== 'whale' || this.course.whale); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(this.gangLuck() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } if (this.bag[0] === this.foe) this.bag.push(this.bag.shift()); }
    return this.bag.shift();
  }

  /** Revier von Schneeball-Gang, Pistenraupe und den anderen Überraschungen: lange, ruhige Wellen ohne Hindernisse, damit man sich ganz auf die Bälle konzentrieren kann. */
  gangSegment() {
    const x0 = this.endX;
    this.emit(200, 0.36);
    for (let i = 0; this.endX < x0 + GANG_RUN[this.foe]; i++) {
      this.emit(this.range(420, 560), this.range(0.46, 0.55)); if (i % 2) this.coinLine(this.endX - 260, 5);
      this.emit(this.range(380, 480), this.range(0.24, 0.32));
    }
    this.emit(200, 0.32); this[FOE_LIST[this.foe]].push({ x0, x1: this.endX }); this.foe = this.nextFoe();
    this.nextGangX = this.endX + (this.fresh-- > 1 ? 12000 : FOE_GAP[0] + this.gangLuck() * FOE_GAP[1]); this.rest();
  }

  kickerSegment(hard) {
    const big = this.rng() < 0.25 + 0.3 * hard;
    this.emit(big ? 320 : 180, big ? 0.72 : 0.5);
    this.emit(big ? 260 : 190, big ? -0.42 : -0.3);
    this.emit(40, this.s);
    this.coinArc(this.endX, this.h, this.s, 7, this.rng() < 0.5 ? 380 : 0);
    this.lastLip = this.endX;
    this.s = big ? 0.85 : 0.7;
    this.emit(big ? 420 : 300, 0.34);
    this.emit(180, 0.32);
  }

  /** Freeride: Linie aus Schanzen, großer Tisch und Riesenschanze im Wechsel oder eine Schiene mit Schanze am Ende. */
  parkSegment() {
    // air: Flugzeit in Sekunden; die Landung ist so lang wie der Flug, danach kommt gleich die nächste Schanze
    const jump = (down, up, lip, air) => {
      this.emit(down, 0.68); const x0 = this.endX + up * 0.35; this.emit(up, -lip); this.emit(50, this.s);
      const x = this.endX, y = this.h, vx = 700, g = 325; this.kickers.push({ x0, x1: x, y, air });
      for (let i = 1; i <= 12; i++) { const t = air * i / 13; this.addCoin(x + vx * t, y - 26 + (KICK.slope * vx - g * air) * t + g * t * t); }
      this.lastLip = x; this.s = 0.95; this.emit(KICK.max * air * FREE_LAND, 0.42);
    };
    const kind = this.rng();
    if (kind < 0.4) for (let i = 0, n = 2 + Math.floor(this.rng() * 2); i < n; i++) jump(this.range(320, 380), this.range(250, 290), 0.58, 2);
    else if (kind < 0.62) { jump(360, 270, 0.58, 2); jump(420, 330, 0.7, 2.4); }
    else if (kind < 0.84) { jump(520, 380, 0.84, 2.9); jump(360, 270, 0.58, 2); } // Riesenschanze
    else {
      this.emit(160, 0.32);
      const slope = this.s, x0 = this.endX + 40, len = 480, y0 = this.h + slope * 40 - 50;
      this.rails.push({ x0, y0, x1: x0 + len, y1: y0 + slope * len }); for (let c = 80; c < len; c += 124) this.addCoin(x0 + c, y0 + slope * c - 30);
      this.emit(40 + len, slope); this.emit(180, 0.34); jump(380, 290, 0.62, 2.3);
    }
  }

  /** Vulkan: ein Geysir wirft den Fahrer hoch, danach bleibt die Piste lange frei. */
  geyserSegment() {
    this.emit(260, 0.3);
    const x = this.endX, slope = this.s;
    this.vents.push({ x, y: this.h });
    this.lastLip = x + 400; // man fliegt weiter als über eine Schanze
    this.emit(700, 0.36);
    this.emit(900, 0.34);
    this.coinArc(x, this.groundAt(x), slope, 15, GEYSER, 1.6);
  }

  /** Wüste: hohe Dünen hintereinander, manche mit scharfer Kante. */
  /** Schneekugel: Schachtelteufel, der einen in hohem Bogen durch ein Glockenspiel wirft; dahinter freie Piste zum Landen. */
  boxSegment() { this.emit(240, 0.36); this.toys.push({ kind: 'box', x: this.endX, y: this.h }); this.emit(200, 0.36); this.emit(1950, 0.44); this.coinLine(this.endX - 420, 7); this.lastLip = this.endX - 500; this.emit(160, 0.32); }
  /** Vier Trommeln hintereinander, eine federt zur nächsten. */
  drumSegment() {
    this.emit(260, 0.3); const row = this.endX, of = 4;
    for (let i = 0; i < of; i++) { this.toys.push({ kind: 'drum', x: this.endX, y: this.h, row, i, of }); this.emit(i < of - 1 ? 620 : 300, 0.3); if (i < of - 1) this.coinArc(this.endX - 560, this.groundAt(this.endX - 560) - 60, 0.3, 5, 520, 0.95); }
    this.emit(1000, 0.42); this.coinLine(this.endX - 380, 6); this.lastLip = this.endX - 500; this.emit(140, 0.32);
  }
  /** Große Schanze mit drei Zuckerringen in der Luft. */
  ringSegment() { this.emit(340, 0.7); this.emit(240, -0.36); this.emit(40, this.s); this.toys.push({ kind: 'ramp', x: this.endX - STEP, y: this.groundAt(this.endX - STEP) }); this.lastLip = this.endX; this.coinArc(this.endX, this.h, this.s, 6, 380); this.s = 0.85; this.emit(500, 0.5); this.emit(1000, 0.4); this.emit(160, 0.32); }
  /** Lange, ruhige Wellen: Hier schaut die Riesenkatze herein und rüttelt an der Kugel. */
  katzeSegment() {
    const x0 = this.endX; for (let i = 0; i < 6; i++) { this.emit(460, 0.5); this.emit(440, 0.26); } this.emit(200, 0.32);
    this.toys.push({ kind: 'katze', x0, x1: this.endX }); this.nextCatX = this.endX + (this.orte === 1 ? 11000 : 21000 + this.deckLuck() * 9000); this.rest();
  }

  duneSegment(hard) {
    const n = 2 + Math.floor(this.rng() * 2);
    for (let i = 0; i < n; i++) {
      this.emit(this.range(340, 440), this.range(0.68, 0.84));
      this.emit(this.range(260, 340), this.range(-0.32, -0.2));
      if (this.rng() < 0.55) {
        this.emit(40, this.s);
        this.coinArc(this.endX, this.h, this.s, 7, this.rng() < 0.5 ? 380 : 0);
        this.s = 0.8;
        this.emit(360, 0.5);
      } else { this.coinLine(this.endX - 150, 5); this.emit(220, 0.5); }
      this.lastLip = this.endX;
    }
    this.emit(200, 0.32);
  }

  rocksSegment(hard) {
    this.emit(300, this.range(0.26, 0.4));
    const n = 1 + Math.floor(this.rng() * (1.6 + 1.6 * hard));
    for (let i = 0; i < n; i++) {
      this.addRock(this.endX);
      if (this.rng() < 0.25 + 0.4 * hard) { this.emit(60, this.s); this.addRock(this.endX); }
      if (this.rng() < 0.7) this.coinArc(this.endX - 200, this.groundAt(this.endX - 200), this.s, 6, 540);
      this.emit(this.range(520, 640), this.range(0.24, 0.42));
    }
  }

  railSegment(hard) {
    this.emit(200, 0.3);
    const { min = 380, max = 760, more = 0, cutFrom = 0.12, cut: often = 0.45 } = this.course.rail ?? {};
    const n = 1 + Math.floor(this.rng() * 2.2 + more);
    for (let i = 0; i < n; i++) {
      const slope = this.s, x0 = this.endX + 40, len = Math.round(this.range(min, max));
      const y0 = this.h + slope * 40 - (this.course.rail?.high ?? 50), y1 = y0 + slope * len;
      this.rails.push({ x0, y0, x1: x0 + len, y1 });
      if (this.rng() < 0.75) for (let c = 80; c < len - 40; c += 62) this.addCoin(x0 + c, y0 + slope * c - 30);
      const cut = hard > cutFrom && this.rng() < often && this.endX + 200 - this.lastLip >= RUNOUT;
      if (cut) {
        // Schiene über einem Abgrund
        this.warn(x0 - 230); // früh genug, um noch auf die Schiene zu springen
        this.emit(200, slope);
        this.addGap(Math.min(300, len - 240), 0, slope);
        this.emit(Math.max(60, x0 + len - this.endX), slope);
      } else this.emit(40 + len, slope);
      this.emit(i < n - 1 ? 230 : 360, slope);
    }
    this.emit(120, 0.32);
  }

  gapSegment(hard) {
    const missing = RUNOUT - 460 - (this.endX - this.lastLip);
    if (missing > 0) this.emit(missing + STEP, 0.34);
    this.emit(260, 0.42);
    this.emit(160, -0.14);
    this.emit(40, this.s);
    const width = this.range(170, 220) + 100 * hard;
    this.warn(this.endX - 290);
    this.coinArc(this.endX, this.h, this.s, 7, 540);
    this.addGap(width, this.range(45, 85), 0.5);
    this.emit(380, 0.34);
  }

  /** Paradestrecke: Ladesymbol, etwas Anlauf, dann ein Abschnitt, der zur Superkraft passt. Auch ohne sie mit normalen Sprüngen fahrbar. */
  showSegment(hard) {
    if (this.orte && (this.orte === 1 || this.ortTurn++ % 3 < 2)) return this.ortSegment();
    this.emit(260, 0.32);
    const show = { x: this.endX, y: this.h - 62, x0: 0, x1: 0, kind: this.power, taken: false, used: false, begun: false, done: false };
    this.emit(620, 0.34);
    show.x0 = this.endX;
    this[`${SHOW_LIKE[this.power] ?? this.power}Show`](hard);
    show.x1 = this.endX;
    this.shows.push(show);
    this.emit(420, 0.33);
    this.nextShowX = this.endX + (this.range(21000, 27000)) * this.gap('show');
    this.rest();
  }

  /** Kraftort: Ladesymbol, Anlauf, dann ruhige Piste ohne Hindernisse, auf der Brücke, Burgtor oder Riese stehen (ort.js). Unten entlang führt immer ein einfacher Weg mit ein paar Münzen. */
  ortSegment() {
    const ort = ['bruecke', 'tor', 'riese'][this.ortNext++ % 3]; this.emit(260, 0.34);
    const show = { x: this.endX, y: this.h - 62, x0: 0, x1: 0, y0: 0, kind: this.power, ort, taken: false, used: false, begun: false, done: false };
    this.emit(480, 0.36); this.emit(200, ort === 'bruecke' ? 0.16 : ort === 'riese' ? 0.2 : 0.3); show.x0 = this.endX; show.y0 = this.h;
    if (ort === 'bruecke') { this.emit(160, 0.8); this.emit(280, 0.8); this.emit(200, 0.4); this.emit(1620, 0.4); } else if (ort === 'riese') { this.emit(2100, 0.2); } else { this.emit(1380, 0.3); this.emit(160, 0.1); this.emit(540, 0.1); this.emit(160, 0.3); }
    show.x1 = this.endX; for (const u of [700, 1300]) this.coinLine(show.x0 + u, 6);
    this.shows.push(show); this.emit(1300, 0.36); this.lastLip = Math.max(this.lastLip, this.endX - 600);
    this.nextShowX = this.endX + (this.orte === 1 ? 9000 : this.range(21000, 27000) * this.gap('show')); this.rest();
  }

  /**
   * Zwei Ebenen: ein flacher See (oder Kruste, Treibsand, Glasdach) mit zwei brüchigen Stellen, darunter eine Höhle.
   * Oben geht es als gewöhnliche Piste weiter bis zu einer Klippe; dort endet die Decke, und beide Wege treffen sich.
   */
  deckSegment(hard) {
    const lift = this.course.deck.lift; // Vulkan: keine Klippe, ein Geysir wirft einen wieder hinauf
    this.emit(260, 0.5); this.emit(80, 0.07);
    const x0 = this.endX, deck = { x0, x1: 0, lake: x0 + 1250, thin: [], below: null, lift: 0, seen: false };
    this.emit(1250, 0.07);
    for (const at of [300, 850]) {
      deck.thin.push({ x0: x0 + at, x1: x0 + at + 180, touched: 0, broken: null });
      this.coinArc(x0 + at - 130, this.groundAt(x0 + at - 130), 0.07, 6, JUMP_ARC, 0.8); // der Bogen zeigt: drüberspringen
    }
    this.emit(200, 0.4);
    for (let i = 0; i < 5; i++) { this.emit(this.range(300, 340), this.range(0.48, 0.58)); if (i % 2) this.coinLine(this.endX - 200, 5); this.emit(this.range(240, 280), this.range(0.12, 0.2)); }
    this.emit(300, 0.32);
    deck.x1 = this.endX;
    if (lift) { this.emit(1700, 0.36); deck.lift = deck.x1; }
    deck.below = new Below(deck, this, hard);
    if (!lift) {
      const y = deck.below.groundAt(deck.x1 + STEP) - 0.32 * STEP;
      this.coinArc(this.endX, this.h, 0.32, 9, 0, 0.85);
      this.h = y; this.s = 0.32; // die Klippe: der nächste Punkt liegt schon unten
      this.emit(900, 0.36);
      this.lastLip = deck.x1 + 600;
    }
    this.decks.push(deck);
    this.nextDeckX = this.endX + (21000 + this.deckLuck() * 6000) * this.gap('deck');
    this.rest();
  }

  /** Eigenheit der Map: Faktor auf den Abstand bis zum nächsten Abschnitt dieser Art. */
  gap(kind) { return (this.course.often?.[kind] ?? 1) * (this.foes ? 1.35 : 1); } // mit Überraschungen kommt das übrige Besondere seltener, sonst wird es zu viel

  /** Nach einem besonderen Abschnitt: Platz zum Durchatmen, dann gewöhnliche Piste mit Reittieren und Hindernissen. */
  rest(free = 900) {
    this.quiet = this.endX + 1600;
    this.nextMountX = Math.max(this.nextMountX, this.endX + free); this.nextDuckX = Math.max(this.nextDuckX, this.endX + free); this.nextGliderX = Math.max(this.nextGliderX, this.endX + 1500);
  }

  /** Raketenhütte: dahinter eine eigene Rennstrecke ohne Abgründe, lang genug für die ganze Fahrt im Raketenschlitten. */
  hutSegment() {
    this.emit(340, 0.32); this.emit(80, 0.24);
    const x = this.endX + 90; this.emit(260, 0.24);
    this.huts.push({ x, y: this.groundAt(x), done: false });
    this.emit(300, 0.36); this.lastLip = this.endX;
    for (let i = 0; i < 6; i++) {
      this.emit(this.range(340, 400), this.range(0.44, 0.52)); const from = this.endX - 300;
      for (let c = 0; c < 8; c++) this.addCoin(from + c * 58, (this.groundAt(from + c * 58) ?? this.h) - 28);
      if (i % 2) { this.emit(20, this.s); this.addRock(this.endX); this.emit(70, this.s); this.addRock(this.endX); } // zum Zertrümmern
      this.emit(this.range(360, 440), this.range(0.2, 0.28));
    }
    this.emit(1500, 0.34);
    this.nextHutX = this.endX + (28000 + this.deckLuck() * 12000) * this.gap('hut'); this.rest();
  }

  /** Tiefer Fall: Die Piste endet an einer riesigen Klippe; unten geht es einfach weiter. */
  plungeSegment() {
    this.emit(300, 0.4); this.emit(260, 0.3);
    const x = this.endX, y = this.h; this.warn(x - 330);
    this.h = y + PLUNGE.depth; this.s = 0.34; // der nächste Punkt liegt schon unten
    this.emit(6200, 0.34);
    const p = { x, y, foot: this.groundAt(x + 20), done: false }; this.plunges.push(p);
    for (let i = 0; i < 70; i++) { // Münzketten auf der Fallbahn, immer sechs mit einer Lücke
      const t = 0.35 + i * 0.062, cx = x + PLUNGE.vx * t, cy = y + plunged(t) - 26;
      if (i % 8 < 6 && cy < this.groundAt(cx) - 160) this.addCoin(cx, cy);
    }
    this.coins.sort((a, b) => a.x - b.x);
    this.lastLip = x + 3400;
    this.nextPlungeX = this.endX + (42000 + this.deckLuck() * 22000) * this.gap('plunge'); this.rest();
  }

  /** Loopings: Abfahrt mit Schwungpfeilen, dann ein bis drei Loopings hintereinander, am Ende eine kleine Schanze. */
  loopSegment(hard) {
    this.emit(Math.max(260, 1500 - (this.endX - this.lastLip)), 0.4); this.emit(340, 0.62); this.emit(240, 0.16); this.emit(120, 0.16);
    const n = this.loops.length ? 1 + Math.floor(this.rng() * (1.6 + 1.2 * hard)) : 1;
    for (let i = 0; i < n; i++) {
      const r = LOOP.r[Math.min(2, Math.floor(this.rng() * 3))], coins = [];
      for (let a = 0.7; a < 5.7; a += 0.36) if (Math.abs(a - Math.PI) > 0.3) coins.push({ a, taken: false });
      this.loops.push({ x: this.endX, y: this.h, r, k: this.s, first: !i, coins, done: false, star: false });
      this.emit(LOOP.shift + 260, this.s);
    }
    this.emit(200, 0.5); this.emit(190, -0.3); this.emit(40, this.s); this.coinArc(this.endX, this.h, this.s, 7, 380); this.lastLip = this.endX; this.s = 0.7; this.emit(420, 0.34);
    this.nextLoopX = this.endX + this.range(4500, 7500);
  }

  /** Wolken-Surfen: Die Rampe wirft jeden hinauf, dann geht es über weiche Wolken mit kurzen Sprüngen dazwischen. Darunter bleibt die Piste frei. */
  cloudSegment() {
    this.emit(420, 0.7); this.emit(250, -0.34); this.emit(40, this.s);
    const x = this.endX, y = this.h, k = 0.3, bank = { x0: x, x1: 0, cloud: true, done: false, told: false };
    this.leaps.push({ x: x - 12, y, done: false, cloud: true }); this.lastLip = x; this.s = 0.6; this.emit(320, 0.36);
    const list = [], add = (x0, y0, len) => { const f = { x0, y0, x1: x0 + len, y1: y0 + k * len, tower: bank }; list.push(f); return f; };
    let p = add(x + 400, y - 250, 1350);
    for (const [gap, len] of [[190, 760], [200, 720], [200, 800]]) p = add(p.x1 + gap, p.y1 + k * gap + 30, len);
    p.last = true; bank.x1 = p.x1;
    while (this.endX < p.x1 + 200) { this.emit(this.range(260, 320), this.range(0.4, 0.46)); this.emit(this.range(220, 260), this.range(0.27, 0.32)); }
    this.lastLip = p.x1 + 500; this.emit(1000, 0.36);
    for (const f of list) { // Münzen in kleinen Bögen auf den Wolken und über den Lücken
      for (let q = f.x0 + (f === list[0] ? 700 : 110), i = 0; q < f.x1 - 50; q += 52, i++) this.addCoin(q, f.y0 + k * (q - f.x0) - 30 - Math.abs(Math.sin(i * 0.52)) * 46);
      if (!f.last) this.coinArc(f.x1 - 40, f.y1, k, 5, 540, 0.75);
    }
    this.floors.push(...list); this.floors.sort((a, c) => a.x0 - c.x0); this.banks.push(bank);
    this.nextCloudX = this.endX + 24000 + this.deckLuck() * 9000; this.rest();
  }

  /** Steilhang: hinter einer Kuppe fällt die Piste lange steil ab. Wer an der Kuppe springt, segelt drei bis vier Sekunden mit dem Hang. */
  hangSegment() {
    this.emit(300, 0.5); this.emit(260, 0.02);
    const x0 = this.endX, y = this.h, len = this.range(1700, 2500), steep = this.range(1.1, 1.3);
    this.emit(230, steep); this.emit(len + 190, steep); this.emit(520, 0.3); const x1 = this.endX;
    this.hangs.push({ x0: x0 - 40, x1, y });
    if (this.course.free) this.kickers.push({ x0: x0 - 150, x1: x0 + 8, y, air: 2 });
    for (const [t, up] of [[0.9, 0], [1.7, 50]]) { // Münzringe auf der Flugbahn eines Sprungs an der Kuppe
      const cx = x0 + 40 + 680 * t, cy = y - 40 - up - 540 * t + 390 * t * t;
      for (let i = 0; i < 10; i++) this.addCoin(cx + Math.cos(i * Math.PI / 5) * 58, cy + Math.sin(i * Math.PI / 5) * 58);
    }
    for (let i = 0; i < 9; i++) this.addCoin(x1 - 1100 + i * 40, this.groundAt(x1 - 1100 + i * 40) - 26); // unten am Hang für alle anderen
    this.nextHangX = x1 + this.range(14000, 19000); this.lastLip = x1; this.emit(700, 0.32); // unten ist man schnell: erst einmal freie Bahn
  }

  /**
   * Hochweg: vier Plattformen über der Piste, erreichbar mit einem Sprung an der Schanze. Dazwischen Lücken;
   * wer danebentritt, landet auf der Piste. Über der zweiten liegt ein kurzer Bonusweg (top).
   */
  towerSegment() {
    this.emit(280, 0.55); this.emit(200, -0.22); this.emit(40, this.s);
    const lip = this.endX, y = this.h, tower = { x0: lip, x1: 0, told: false, done: false };
    this.lastLip = lip; this.s = 0.6; this.emit(320, 0.38);
    const k = 0.31, floors = [];
    const add = (x0, y0, len, more = {}) => { const f = { x0, y0, x1: x0 + len, y1: y0 + k * len, tower, ...more }; floors.push(f); return f; };
    let p = add(lip + 190, y - 88, 760);
    for (const [gap, len] of [[180, 900], [190, 800], [200, 760]]) p = add(p.x1 + gap, p.y1 + k * gap + 36, len);
    p.last = true; tower.x1 = p.x1;
    const b = floors[1]; add(b.x0 + 330, b.y0 + k * 330 - 88, 620, { top: true });
    while (this.endX < p.x1 + 200) { this.emit(this.range(260, 320), this.range(0.42, 0.48)); this.emit(this.range(220, 260), this.range(0.26, 0.31)); }
    this.lastLip = p.x1 + 500; this.emit(900, 0.36);
    // Münzen: ein Bogen zeigt den Sprung hinauf, dann der Weg oben, der Bonusweg in zwei Reihen und der Schlusssprung
    this.coinArc(lip, y, -0.2, 7, 540, 0.8);
    for (const f of floors) {
      const at = x => f.y0 + k * (x - f.x0);
      for (let x = f.x0 + (f === floors[0] ? 330 : 120); x < f.x1 - 60; x += f.top ? 42 : 62) { this.addCoin(x, at(x) - 28); if (f.top) this.addCoin(x + 20, at(x) - 62); }
      if (!f.top && !f.last) this.coinArc(f.x1 - 40, at(f.x1 - 40), k, 5, 540, 0.75);
    }
    this.coinArc(p.x1, p.y1, k, 10, 540, 1.25);
    this.addRock(floors[2].x0 + 330);
    floors.sort((a, c) => a.x0 - c.x0); this.floors.push(...floors); this.towers.push(tower);
    this.nextTowerX = this.endX + (26000 + this.deckLuck() * 9000) * this.gap('tower');
    this.rest();
  }

  /** Große Schlucht: Die Rampe am Rand katapultiert einen hinüber, gut anderthalb Sekunden Flug mit Münzen am Himmel. */
  canyonSegment(hard) {
    const missing = RUNOUT - 690 - (this.endX - this.lastLip);
    if (missing > 0) this.emit(missing + STEP, 0.34);
    this.emit(420, 0.74); this.emit(260, -0.34); this.emit(40, this.s);
    const x = this.endX, y = this.h; this.warn(x - 290);
    this.leaps.push({ x: x - 12, y, done: false });
    this.addGap(840 + 140 * hard, 200, 0.5);
    this.gaps.at(-1).big = true;
    this.lastLip = x + 1000;
    for (const [n, high] of [[13, 26], [7, 96]]) for (let i = 0; i < n; i++) { // Bogen auf der Flugbahn, darüber ein kurzer für Mutige
      const t = 0.2 + (i + (13 - n) / 2) * 0.1; this.addCoin(x + LEAP.vx * t, y - high - LEAP.vy * t + 650 * t * t);
    }
    this.emit(520, 0.44); this.emit(1100, 0.34);
    this.nextCanyonX = this.endX + (17000 + this.deckLuck() * 8000) * this.gap('canyon');
    this.rest();
  }

  /** Stelle, an der gerade kein Schnee liegt, sondern See, Kruste, Treibsand oder Glas. */
  lakeAt(x) { return this.decks.find(d => x > d.x0 && x < d.lake) ?? null; }

  /** Versteckter Eingang der Map: unauffällig, aber mit einem Zeichen. */
  secretSegment(hard) {
    const kind = this.course.way ?? this.course.secret;
    if (kind === 'berg') { // ein Abgrund, in dem es glitzert
      const missing = RUNOUT - 460 - (this.endX - this.lastLip);
      if (missing > 0) this.emit(missing + STEP, 0.34);
      this.showGap(230 + 40 * hard, g => { g.secret = true; });
    } else if (kind === 'vulkan') { this.geyserSegment(); this.vents.at(-1).secret = true; } // blauer Dampf
    else if (kind === 'wueste') { // kleine Schanze vor einem Obelisken
      this.emit(300, 0.55); this.emit(170, -0.16); this.emit(40, this.s); this.s = 0.62;
      const x = this.endX + 210; this.emit(460, 0.4); this.emit(420, 0.34);
      this.obelisks.push({ x, y: this.groundAt(x), done: false });
    } else { // goldene Schiene
      this.emit(220, 0.3);
      const slope = this.s, x0 = this.endX + 40, len = 700, y0 = this.h + slope * 40 - 50;
      this.rails.push({ x0, y0, x1: x0 + len, y1: y0 + slope * len, secret: true });
      this.emit(40 + len, slope); this.emit(500, 0.34);
    }
  }

  /** Felsgasse: alle paar Meter ein Fels, dazwischen durchgehend Münzen. */
  raketeShow() {
    for (let i = 0; i < 4; i++) {
      const x = this.endX; this.addRock(x);
      if (i === 2) { this.emit(60, this.s); this.addRock(this.endX); }
      this.emit(680, 0.36 + (i % 2) * 0.06);
      for (let c = x + 90; c < this.endX - 40; c += 52) this.addCoin(c, this.groundAt(c) - 28);
    }
  }

  /** Drei Abgründe kurz hintereinander, die Münzen liegen auf Höhe der Eisbrücken. */
  eisShow(hard) {
    const missing = RUNOUT - 460 - (this.endX - this.lastLip);
    if (missing > 0) this.emit(missing + STEP, 0.34);
    for (let i = 0; i < 3; i++) this.showGap(this.range(180, 220) + 60 * hard, g => { for (let x = g.x0 + 25; x < g.x1 - 10; x += 42) this.addCoin(x, g.y0 + (g.y1 - g.y0) * (x - g.x0) / (g.x1 - g.x0) - 28); }), this.coinLine(this.endX - 430, 8);
  }

  /** Abgrund mit Absprunghilfe und viel Platz zum Landen. */
  showGap(width, fill) {
    this.emit(300, 0.4); this.emit(160, -0.14); this.emit(40, this.s);
    this.warn(this.endX - 290);
    this.addGap(width, this.range(45, 75), 0.5);
    fill?.(this.gaps.at(-1));
    this.emit(640, 0.34);
  }

  /** Vorn Felsen; dass die Lawine dabei aufholt, regelt game.js. */
  bruellShow() {
    this.emit(330, 0.34);
    this.addRock(this.endX); this.emit(430, 0.36);
    this.addRock(this.endX); this.emit(60, this.s); this.addRock(this.endX); // alles in Reichweite des Brüllers
    this.emit(900, 0.36); this.coinLine(this.endX - 620, 12);
  }

  /** Zwei Schluchten, darüber eine lange Münzspur in Schirmhöhe. */
  schirmShow(hard) {
    const from = this.endX, missing = RUNOUT - 460 - (this.endX - this.lastLip);
    if (missing > 0) this.emit(missing + STEP, 0.34);
    const gaps = [];
    for (let i = 0; i < 2; i++) this.showGap(230 + 50 * hard, g => gaps.push(g));
    this.emit(400, 0.34);
    const line = x => { const g = gaps.find(o => x > o.x0 && x < o.x1); return g ? g.y0 + (g.y1 - g.y0) * (x - g.x0) / (g.x1 - g.x0) : this.groundAt(x); };
    for (let x = from + 200, i = 0; x < this.endX - 100; x += 50, i++) if (i % 10 < 8) this.addCoin(x, line(x) - 205 - Math.sin(i * 0.22) * 55);
  }

  /** Münzbögen in drei Stockwerken, alle über normaler Sprunghöhe. */
  mondShow() {
    const from = this.endX; this.emit(1700, 0.36); this.emit(1900, 0.34);
    for (let x = from + 150, i = 0; x < this.endX - 500; x += 330, i++) {
      const high = [190, 270, 345, 270][i % 4];
      for (let k = 0; k < 7; k++) this.addCoin(x + k * 44, this.groundAt(x + k * 44) - high - Math.sin(k / 6 * Math.PI) * 34);
    }
    this.addRock(from + 2100); this.addRock(from + 2160);
  }

  /** Schießstand: viele Ziele, dazwischen einzelne Felsen. */
  werferShow() {
    const from = this.endX; this.emit(1600, 0.35); this.emit(1700, 0.33);
    for (let x = from + 260, i = 0; x < this.endX - 200; x += 145, i++) {
      if (i % 7 === 3) this.addRock(x); else this.decor.push({ x, y: this.groundAt(x), kind: i % 2 ? 'snowman' : 'fence', size: 1 });
    }
  }

  mountSegment() {
    this.emit(260, 0.28);
    this.mounts.push({ x: this.endX, y: this.h, kind: this.nextKind, taken: false });
    this.nextKind = this.rng() < 0.75 ? (this.nextKind === 'yeti' ? 'snowmobile' : 'yeti') : this.nextKind;
    this.nextMountX = this.endX + this.range(5500, 9000);
    this.nextDuckX = Math.max(this.nextDuckX, this.endX + 1800); // nicht direkt hintereinander
    this.emit(300, 0.34);
  }

  /** Eine Gruppe Enten; auf eine springt man auf, die anderen rutschen hinterher. */
  duckSegment() {
    this.emit(180, 0.42);
    this.mounts.push({ x: this.endX, y: this.h, kind: 'duck', taken: false });
    this.nextDuckX = this.endX + this.range(3200, 5600);
    this.emit(300, 0.55); // steil genug, dass die Rutschpartie Tempo bringt
  }

  /** Ein Glider wartet in der Luft, gerade so hoch, dass ein normaler Sprung hineinführt. */
  gliderSegment() {
    this.emit(Math.max(300, 1500 - (this.endX - this.lastLip)), 0.3); // nach einer Schanze erst landen lassen
    this.mounts.push({ x: this.endX, y: this.h - 135, kind: 'glider', taken: false });
    for (let i = 1; i < 5; i++) this.addCoin(this.endX - 40 - i * 34, this.groundAt(this.endX - 40 - i * 34) - 120 + i * 22);
    this.nextGliderX = this.endX + this.range(17000, 24000); this.lastFlight = this.endX;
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

  warn(x) { this.decor.push({ x, y: this.groundAt(x), kind: 'warning', size: 1 }); }

  addRock(x) { if (!this.course.free) this.rocks.push({ x, y: this.groundAt(x), hit: false, size: this.range(0.85, 1.2) }); }

  addCoin(x, y) { if (this.course.free && this.odd++ % 2) return; this.coins.push({ x, y, taken: false }); }

  coinLine(x, n) {
    for (let i = 0; i < n; i++) {
      const g = this.groundAt(x + i * 46);
      if (g != null) this.addCoin(x + i * 46, g - 26);
    }
  }

  /** Münzen entlang einer Flugbahn mit Absprungtempo 500 und Sprungimpuls `jump`. */
  coinArc(x, y, slope, n, jump, time = jump ? 0.95 : 0.55) {
    const vx = 500, vy = slope * vx - jump, T = time / n;
    for (let i = 1; i <= n; i++) {
      const t = i * T;
      this.addCoin(x + vx * t, y - 26 + vy * t + 650 * t * t);
    }
  }

  scatter(from) {
    const added = [], wide = this.course.spacing ?? 1;
    for (let x = from + this.range(20, 120); x < this.endX - 10; x += this.range(50, 260) * wide) {
      const y = this.groundAt(x);
      if (y == null || Math.abs(this.slopeAt(x)) > 0.6 || this.decks.some(d => (x > d.x0 - 60 && x < d.lake + 60) || Math.abs(x - d.x1) < 170) || this.huts.some(h => Math.abs(x - h.x) < 230) || this.plunges.some(p => Math.abs(x - p.x) < 200) || [...this.towers, ...this.banks].some(t => x > t.x0 - 60 && x < t.x1 + 60) || this.leaps.some(l => x > l.x - 420 && x < l.x + 30)) continue;
      const near = o => Math.abs(o.x - x) < 90;
      if (this.toys.some(o => o.x != null && Math.abs(o.x - x) < 130)) continue;
      if (this.mounts.some(near) || this.vents.some(near) || this.decor.some(d => d.kind === 'warning' && Math.abs(d.x - x) < 50)) continue;
      const r = this.rng();
      let at = r; const kind = this.course.decor?.find(([, part]) => (at -= part) <= 0)?.[0] ?? (r < 0.86 ? 'pine' : r < 0.91 ? 'cabin' : r < 0.96 ? 'snowman' : 'fence');
      if (this.kickers.some(k => x > k.x0 - 40 && x < k.x1 + 30)) continue;
      added.push({ x, y, kind, size: this.range(0.7, 1.5) });
    }
    this.decor.push(...added);
    this.decor.sort((a, b) => a.x - b.x);
  }
}

const JUMP_ARC = 540;
/** Die untere Ebene: eine eigene Strecke unter dem Dach der oberen, mit denselben x-Koordinaten. */
export class Below extends World {
  constructor(deck, top, hard) {
    super(deck.x0, { intro: [] });
    for (const k of LISTS) this[k] = [];
    const { x0, x1 } = deck, from = x0 - 200, wide = 30, dice = createRng(x0 + 5);
    this.top = top; this.deck = deck; this.spikes = []; this.end = deck.lift ? top.endX : x1 + STEP; // reicht über die Klippenkante, die obere Strecke fällt dort senkrecht ab
    // Der Boden folgt der Piste darüber, geglättet und mit eigenen Wellen
    const n = Math.round((this.end - from) / STEP), up = i => top.groundAt(Math.max(from, Math.min(deck.lift ? this.end : x1, from + i * STEP)));
    const sums = [0]; for (let i = -wide; i <= n + wide; i++) sums.push(sums.at(-1) + (i < 0 ? up(0) + i * STEP * 0.3 : i > n ? up(n) + (i - n) * STEP * 0.32 : up(i)));
    this.base = from / STEP; this.heights = []; this.slopes = [];
    for (let i = 0; i <= n; i++) {
      const x = from + i * STEP, ends = smooth(Math.min(1, Math.max(0, (x - x0 - 900) / 500))) * smooth(Math.min(1, Math.max(0, (x1 - x) / 400)));
      this.heights.push((sums[i + 2 * wide + 1] - sums[i]) / (2 * wide + 1) + DEPTH + Math.sin((x - x0) / 95) * 22 * ends);
    }
    this.slopes = this.heights.map((h, i) => ((this.heights[i + 1] ?? h + 3.2) - (this.heights[i - 1] ?? h - 3.2)) / (2 * STEP));
    this.furnish(hard, top.course.deck.slots, dice);
  }

  /** Hindernisse und Münzen; die ersten liegen hinter der Landestelle der zweiten brüchigen Stelle. */
  furnish(hard, slots, dice) {
    const { x0, x1 } = this.deck, first = x0 + 1950, last = x1 - 420, n = Math.max(2, Math.min(5, Math.floor((last - first) / 470) + 1)), step = (last - first) / (n - 1);
    this.coinLine(x0 + 620, 7); this.coinLine(x0 + 1250, 9);
    for (let i = 0; i < n; i++) {
      const x = first + i * step, kind = slots[i % slots.length], y = this.groundAt(x);
      if (kind === 'rock') { this.addRock(x); if (hard > 0.3 && dice() < hard) this.addRock(x + 55); this.coinArc(x - 200, this.groundAt(x - 200), this.slopeAt(x - 200), 6, JUMP_ARC); }
      else if (kind === 'spike') { this.spikes.push({ x, tip: y - 128, hit: false }); this.coinLine(x - 92, 5); }
      else { // Schiene
        const len = 330, ya = y - 48, yb = this.groundAt(x + len) - 48; this.rails.push({ x0: x, y0: ya, x1: x + len, y1: yb });
        for (let c = 40; c < len; c += 48) this.addCoin(x + c, ya + (yb - ya) * c / len - 30);
      }
      if (i < n - 1) this.coinLine(x + step / 2 + (kind === 'rail' ? 130 : 0), kind === 'rail' ? 2 : 4);
    }
    for (const c of this.coins) c.y = Math.max(this.roofAt(c.x) + 40, Math.min(c.y, this.groundAt(c.x) - 24));
    for (const k of ['rocks', 'coins', 'spikes']) this[k].sort((a, b) => a.x - b.x);
  }

  /** Unterkante der Decke. */
  roofAt(x) { return (this.top.groundAt(x) ?? -Infinity) + ROOF; }
  groundAt(x) { return x > this.end ? this.top?.groundAt(x) ?? null : super.groundAt(x); }
  slopeAt(x) { return x > this.end ? this.top.slopeAt(x) : super.slopeAt(x); }
  ensure(x) { if (this.top) this.top.ensure(x); }
  trim() {}
}

/** Geheimer Ort: eine kurze Strecke ohne Gefahren, die bei `from` beginnt und bei `exit` endet. */
export class Cave extends World {
  constructor(from, seed = 1) {
    super(seed, { intro: [] });
    for (const k of LISTS) this[k] = [];
    this.base = Math.round((from - 2000) / STEP); this.h = 0; this.s = 0.3; this.heights = [0]; this.slopes = [0.3];
    this.emit(2500, 0.32);
    for (let i = 0; i < 5; i++) {
      this.emit(330, 0.5); this.coinLine(this.endX - 270, 6);
      this.emit(170, -0.12); this.emit(40, this.s);
      this.coinArc(this.endX, this.h, this.s, 7, i % 2 ? 540 : 0);
      if (i % 2) this.coins.at(-4).gem = i === 1 ? 2 : 3; // ganz oben im Bogen
      this.s = 0.55; this.emit(420, 0.36); this.emit(260, 0.32);
    }
    // Gerade Auslaufstrecke bis zum Tor: Münzen zeigen den Weg, davor wartet der Rubin
    this.emit(900, 0.32); this.coinLine(this.endX - 640, 9); this.coins.push({ x: this.endX - 190, y: this.h - 190 * 0.32 - 30, taken: false, gem: 4 });
    this.exit = this.endX; this.gate = { x: this.exit, y: this.h };
    this.ensure(this.exit + 3500);
  }

  ensure(x) { while (this.endX < x + 400) this.emit(400, 0.32); }
}

/** Ein Stück einer anderen Map hinter dem Portal: ihre Eigenheiten, aber ohne Abgründe, Höhlen und Lawine. Beginnt bei `from` und endet bei `exit`. */
export class Beyond extends World {
  constructor(from, course, seed = 1) {
    const safe = ['kicker', 'rocks', 'duck', 'rail', 'geyser', 'dune'], own = (course.intro ?? []).filter(k => safe.includes(k));
    super(seed, { weights: course.weights, feel: course.feel, rail: { ...course.rail, cutFrom: 2 }, spacing: course.spacing, decor: course.decor, gapFrom: Infinity, intro: [] });
    for (const k of LISTS) this[k] = [];
    this.base = Math.round((from - 2000) / STEP); this.h = 0; this.s = 0.3; this.heights = [0]; this.slopes = [0.3]; this.last = ''; this.lastLip = this.lastFlight = -Infinity; this.intro = own.length ? own.slice(0, 4) : ['kicker', 'duck', 'rail'];
    this.nextMountX = from + 2600; this.nextDuckX = from + 3000; this.nextGliderX = this.nextHangX = this.nextLoopX = this.nextGangX = Infinity; this.nextGemX = from + 900;
    this.emit(2600, 0.34); this.coinLine(this.endX - 420, 8); this.exit = Infinity; this.ensure(from + 6600);
    const x = this.endX; this.emit(1300, 0.32); this.coinLine(x + 300, 12); this.exit = this.endX - 500; this.ring = { x: this.exit, y: this.groundAt(this.exit) }; this.plain = true; this.ensure(this.exit + 3000);
  }

  addSegment() { if (this.plain) { const from = this.endX; this.emit(400, 0.32); this.scatter(from); } else super.addSegment(); }
}
