// Spielregeln und Fahrphysik. Kein DOM; Darstellung und Ton lesen den Zustand
// und die Ereignisse aus drainEvents(). Aus der 2D-Version, dazu Lenken quer zur Piste (z), Grate mit Absturz und Eistunnel.
import { World, RING, STRIP, around } from './world.js';

export const UNITS_PER_M = 25;
const G = 1300;
const JUMP = 560;
const SLIDE = 0.62;
const DRAG = 0.4;
const MAX_SPEED = 1250;
const FLIP_RATE = 7.8;
const HOLD_DELAY = 0.13;   // so lange nach dem Absprung gilt Halten noch als Tippen
const COYOTE = 0.09;       // Sprung kurz nach der Schanzenkante
const NEAR = 18;           // so dicht über dem Schnee zählt noch als Boden
const BUFFER = 0.14;       // Sprung kurz vor der Landung
const COMBO_TIME = 5;
const CARVE = 0.82;        // größter Winkel des Boards zur Falllinie
const TURN = 7.5;          // wie schnell es einlenkt
const EDGE = 0.02;         // Tempo, das Einlenken kostet
const AIR_STEER = 330;     // seitliches Tempo, das man im Flug erreichen kann
const SHORE = 14;          // so weit vor dem Pistenrand hält der Finger an, der Tiefschnee bleibt den Tasten
const STRAIN = 0.35;       // an einer Abbruchkante geht es darüber hinaus nur noch zäh
const BRINK = 46;          // so weit hinter der Kante ist man abgestürzt
const BACK = 40;           // so weit zurückziehen, bis ein noch nicht gefahrener Weg vergessen ist
const COAST = 110;         // höchstens so weit gleitet man nach dem Loslassen noch zur Seite
const POWDER = 330;        // Bremskraft im Tiefschnee
const KICK = 190;          // Extraschwung an der Kante einer Rampe
const RAIL_REACH = 46;     // so weit neben der Schiene darf man landen
const SLICK = 620;         // Schub auf Blankeis
const GRAB = 66;           // so weit neben einem Reittier kommt man noch hinauf
const NEAR_MISS = 48;      // so knapp neben einem Felsen gibt es Punkte
const TAU = Math.PI * 2;

const FLIP_NAMES = ['', 'Backflip', 'Doppel-Backflip', 'Dreifach-Backflip', 'Wahnsinns-Flip'];
const FLIP_POINTS = [0, 200, 500, 900, 1500];
const LOOP_NAMES = ['', 'Looping', 'Doppel-Looping', 'Dreifach-Looping', 'Endlos-Looping'];
const TOP_MULT = 20;
const MOUNTS = {
  duck: { speed: 1.07, jump: 1.05, flip: 1.12 },
  yeti: { speed: 1.1, jump: 1.12, flip: 1 },
  snowmobile: { speed: 1.22, jump: 0.98, flip: 0.85 },
  glider: { speed: 1, jump: 1, flip: 1 },
};
const MOUNT_NAMES = { duck: 'Enten-Rutsche', yeti: 'Yeti-Ritt', snowmobile: 'Schneemobil', glider: 'Glider-Flug' };
// Glider: Flugzeit in Sekunden, höchste und tiefste Flughöhe über der Piste, Steig- und Sinktempo
export const FLY = { time: 7, speed: 900, top: 310, low: 70, climb: 360, sink: 230 };
/** Superkräfte der Figuren; time = Wirkdauer in Sekunden, cost = Trickpunkte (ohne Multiplikator) bis zur vollen Anzeige. */
export const POWERS = {
  rakete: { name: 'Raketenschub', time: 3.5, cost: 1000 },
  eis: { name: 'Eisbrücke', time: 7, cost: 1000 },
  bruell: { name: 'Yeti-Brüller', time: 3, cost: 900 },
  schirm: { name: 'Gleitschirm', time: 5, cost: 1000 },
  mond: { name: 'Mondsprung', time: 6, cost: 900 },
  werfer: { name: 'Rocket Launcher', time: 6, cost: 900 },
};
const COIN_CHARGE = 14;   // auch Münzen und Fahrzeit laden auf, gerechnet in Trickpunkten
const TIME_CHARGE = 14;   // je Sekunde
const CLOSE = 600;        // ab hier sitzt die Lawine spürbar im Nacken
const GLIDE = { height: 185, speed: 820 };
const VAULT = 105;        // so hoch geht es im Eistunnel höchstens, damit man unter der Decke bleibt
export const WATCH = 2.7; // Sekunden, die die Kamera zurück auf die losbrechende Lawine schaut
const MOON_TOP = 380;     // ab hier bremst der Mondsprung den Aufstieg
const MOON = 0.3;         // Anteil der Schwerkraft beim Mondsprung
const CARRIES = ['rakete', 'schirm', 'mond']; // tragen weiter, als man sehen kann
const ROCKET = 1150;
const DROP = 260;         // Schwung nach oben beim Absprung vom Glider
const RELOAD = 0.4;       // Rocket Launcher: Sekunden zwischen zwei Schüssen
const KNOCK = 110;        // so weit wirft ein Treffer die Lawine zurück
const ROAR = 950;         // Abstand, auf den der Brüller die Lawine mindestens zurückwirft
// Lawine: Tempo am Start, Zuwachs je Meter bis zu einer Grenze, danach nur noch langsam
const SNOW = { start: 500, grow: 0.07, most: 170, late: 0.03, lead: 1500 };
const BREATH = 0.86;      // dicht hinter dem Fahrer wird sie etwas langsamer, damit man knapp entkommen kann
const PITY = 0.4;         // Tempo der Lawine, solange man liegt und wieder in Fahrt kommt
const NO_MODS = { speed: 1, jump: 1, flip: 1, tolerance: 1, combo: 1, magnet: 1 };

const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toward = (v, target, d) => v < target ? Math.min(target, v + d) : Math.max(target, v - d);

export class Game {
  constructor({ seed = 1, board = {}, world, power = null, course = null } = {}) {
    this.world = world ?? new World(seed);
    this.course = course; // Verlauf der Kurven, siehe course.js
    this.steer = 0; // -1 links bis 1 rechts
    this.target = null; // Stelle quer zur Piste, die der Finger vorgibt; null: `steer` gilt unmittelbar
    this.mods = { ...NO_MODS, ...board };
    this.world.ensure(2400);
    this.time = 0;
    this.trickPoints = 0;
    this.mult = 1;
    this.comboTime = 0;
    this.boost = 0;
    this.ability = power;
    this.charge = power ? 0.5 : 0; // die erste Kraft kommt früh im Lauf
    this.active = null; // { kind, left }
    this.spent = false;
    this.slack = SNOW.lead; // weiter bleibt die Lawine nicht zurück
    this.pity = 0; // Sekunden, die sie nach einem Sturz noch langsam bleibt
    this.around = 0; // im Tunnel: wie weit schon herum
    this.over = false;
    this.overReason = null;
    this.holding = false;
    this.holdTime = 0;
    this.armed = false; // Drehen erlaubt nur ein Druck, der den Sprung auslöst oder in der Luft beginnt
    this.buffer = 0;
    this.events = [];
    this.shots = []; // fliegende Raketen des Rocket Launchers
    this.avalanche = { x: -4000, speed: 0, loose: this.world.calm == null, since: 0 }; // bricht erst los, wenn man vom Gipfel weg ist
    this.stats = {
      distance: 0, coins: 0, flips: 0, bestFlip: 0, grind: 0, mounts: 0, ducks: 0, flights: 0,
      smashed: 0, gaps: 0, gates: 0, near: 0, loops: 0, maxMult: 1, crashes: 0, cleanRun: 0, powers: 0,
    };
    this.cleanStart = 0;
    const slope = this.world.slopeAt(0);
    this.rider = {
      x: 0, y: this.world.groundAt(0), z: 0, vx: 0, vy: 0, vz: 0, head: 0, speed: 240, angle: Math.atan(slope),
      spin: 0, rot: 0, state: 'ground', mount: null, herd: false, airTime: 0, jumped: false,
      rail: null, grindStart: 0, crashTime: 0, invuln: 0, ghost: false, rocketed: false, flips: 0, fly: 0,
    };
  }

  get score() { return Math.floor(this.stats.distance) + this.trickPoints; }

  drainEvents() { const e = this.events; this.events = []; return e; }
  emit(type, data) { this.events.push({ type, x: this.rider.x, y: this.rider.y, z: this.rider.z, ...data }); }
  mod(name) { return this.mods[name] * (MOUNTS[this.rider.mount]?.[name] ?? 1); }

  // ---- Eingabe ----

  /** `late`: so viele Sekunden zuvor begann der Druck; zählt, falls man inzwischen über eine Kante gefahren ist. */
  press(late = 0) {
    if (this.over || this.holding) return;
    this.holding = true;
    this.holdTime = 0;
    const r = this.rider;
    if (r.state === 'ground' || r.state === 'grind') this.jump();
    else if (r.state === 'crash') r.crashTime -= 0.22;
    else if (!r.jumped && (r.airTime < COYOTE + late || this.skimming)) this.jump();
    else { this.holdTime = HOLD_DELAY; this.armed = true; this.buffer = BUFFER; }
  }

  release() { this.holding = false; }

  /** Mitten im Eistunnel, wo es rundherum geht. */
  get tube() { return this.world.roll(this.rider.x) > 0.98; }

  /** Abstand quer zur Piste; im Tunnel der kürzere Weg herum. */
  apart(z) { const d = z - this.rider.z; return this.tube ? around(d) : d; }

  /** Die Kamera schaut gerade zurück auf die Lawine; so lange lenkt das Spiel selbst. */
  get watching() { const a = this.avalanche; return a.loose && a.since > 0 && this.time - a.since < WATCH; }

  /** So hoch darf man hier fliegen; im Eistunnel nur bis unter die Decke. */
  ceiling(top, x = this.rider.x) { const q = Math.max(this.world.roll(x), this.world.roll(x + 150)); return top + (Math.min(top, VAULT) - top) * Math.min(1, q * 1.5); }

  /** So weit nach außen lenkt der Finger ohne Widerstand. Schaut voraus, damit man nicht in eine Engstelle gerät. */
  shore() { const w = this.world, x = this.rider.x; return Math.min(w.half(x), w.half(x + this.rider.vx * 0.45)) - SHORE; }

  /** Finger verschoben: Das Ziel quer zur Piste wandert mit, der Fahrer fährt von selbst hin und hält dort die Spur. */
  drag(dz) {
    if (this.watching) return; // von vorn gesehen wäre rechts links
    const z = this.rider.z; let ahead = (this.target ?? z) - z;
    if (ahead * dz < 0) ahead *= Math.max(0, 1 - Math.abs(dz) / BACK); // Zurückziehen wirkt sofort
    if (this.tube) { this.target = z + clamp(ahead + dz * 1.5, -RING, RING); return; }
    const to = z + ahead, edge = this.shore(), side = Math.sign(dz), out = (to + dz) * side - edge; // > 0: über den Rand hinaus
    this.target = out > 0 ? side * Math.min(edge + BRINK + 30, Math.max(edge, to * side) + Math.min(out, Math.abs(dz)) * STRAIN) : to + dz;
  }

  /** Finger weg: nur noch ein Stück zu Ende fahren, dann geradeaus. */
  settle() { if (this.target != null) this.target = this.rider.z + clamp(this.target - this.rider.z, -COAST, COAST); }

  /** Lenkeinschlag, der zum Ziel führt und rechtzeitig wieder gerade stellt. */
  follow() {
    const r = this.rider, w = this.world, t = w.tunnels?.find(o => r.x > o.x0 && r.x < o.x1), edge = this.shore();
    // Vor dem Ausgang des Tunnels zieht es einen sanft zum Boden zurück
    if (this.auto) { this.auto = false; if (this.target == null) this.steer = 0; }
    const auto = to => { this.auto = true; this.steer = clamp((to - r.z - r.vz * 0.1) / 50, -1, 1); };
    const calm = t && r.x > t.x1 - t.out - 1100 ? 110 + (STRIP - 110) * clamp((t.x1 - t.out - 150 - r.x) / 950, 0, 1) : Infinity;
    if (this.watching) { const e = Math.max(0, edge - 45), to = clamp(this.target ?? r.z, -e, e); if (this.target != null) this.target = to; auto(to); this.lastEdge = edge; return; }
    if (this.target != null) {
      const side = Math.sign(this.target), over = Math.abs(this.target) - edge;
      if (!this.tube && over > 0 && (!w.drops(r.x, side) || edge < this.lastEdge)) this.target = side * (w.drops(r.x, side) ? Math.max(edge, edge + over - (this.lastEdge - edge)) : edge);
      if (calm < STRIP) this.target = clamp(this.target, -calm, calm);
      this.steer = clamp((this.target - r.z - r.vz * 0.1) / 50, -1, 1);
    } else if (Math.abs(r.z) > calm) auto(0);
    else if (!this.steer && !this.tube && Math.abs(r.z) > edge && w.drops(r.x, r.z)) auto(Math.sign(r.z) * (edge - 20)); // ohne Taste nicht über den Grat
    this.lastEdge = edge;
  }

  /** Doch kein Sprung und kein Flip: Der Finger will lenken. */
  cancel() { this.holding = false; this.armed = false; this.buffer = 0; }

  /** So dicht über dem Schnee, dass es sich noch wie Fahren anfühlt. */
  get skimming() { const r = this.rider; return r.state === 'air' && r.vy > 0 && (this.world.groundAt(r.x, r.z) ?? Infinity) - r.y < NEAR; }

  get gravity() { return this.active?.kind === 'mond' ? G * MOON : G; }

  /** Lohnt sich die Superkraft gerade? Dafür zeigt der Knopf „Jetzt!“. */
  get goodMoment() {
    const r = this.rider, w = this.world, near = r.x - this.avalanche.x < CLOSE;
    if (this.over || this.active || this.charge < 1) return false;
    if (near || r.state === 'crash') return true;
    if (r.mount === 'glider') return false; // der Flug bringt einen schon über alles hinweg
    if (this.ability === 'rakete') return w.coins.filter(c => !c.taken && c.x > r.x && c.x < r.x + 1000).length >= 6;
    const big = r.mount && r.mount !== 'duck';
    return (this.ability !== 'bruell' && this.ability !== 'werfer' && w.gaps.some(g => !g.ice && g.x1 > r.x && g.x0 < r.x + 800)) || (!big && w.rocks.some(k => !k.hit && Math.abs(this.apart(k.z)) < 90 && k.x > r.x && k.x < r.x + (this.ability === 'werfer' ? 900 : 450)));
  }

  /** Reisetempo der Lawine, ohne das Aufholen bei großem Vorsprung: rollt langsam an, wird mit der Strecke schneller. */
  get rolling() {
    const m = this.stats.distance;
    return (SNOW.start + Math.min(SNOW.most, m * SNOW.grow) + m * SNOW.late) * Math.min(1, 0.5 + (this.time - this.avalanche.since) * 0.04);
  }

  /** Tempo, auf das Superkräfte in der Luft beschleunigen: immer etwas schneller als die Lawine. */
  get airSpeed() { return Math.min(MAX_SPEED, Math.max(GLIDE.speed, this.rolling + 60)); }

  gain(points) {
    if (!this.ability || this.active || this.spent || this.charge >= 1) return;
    this.charge = Math.min(1, this.charge + points / POWERS[this.ability].cost);
    if (this.charge === 1) this.emit('charged');
  }

  /** Höhe und Neigung der Piste, über Abgründen die gedachte Linie von Kante zu Kante. */
  line(x, z = this.rider.z) {
    const g = this.world.gapAt(x);
    if (!g) return { y: this.world.groundAt(x, z), k: this.world.slopeAt(x, z) };
    const k = (g.y1 - g.y0) / (g.x1 - g.x0);
    return { y: g.y0 + k * (x - g.x0), k };
  }

  /** Liegt da, wo man beim Loslassen gleich herunterkommt, überall Schnee? */
  get safeBelow() {
    const r = this.rider;
    for (let t = 0; t <= 1.1; t += 0.05) if (this.world.gapAt(r.x + r.vx * t)) return false;
    return true;
  }

  /** Rechnet den Absprung vom Glider voraus: Kommt man auf Schnee herunter, mit etwas Luft davor und dahinter? */
  get safeDrop() {
    const r = this.rider, w = this.world;
    let x = r.x, y = r.y, vy = Math.min(r.vy, 0) - DROP;
    for (let i = 0; i < 90 && y < this.line(x).y; i++) { vy += this.gravity / 30; x += r.vx / 30; y += vy / 30; w.ensure(x + 600); }
    for (let d = -0.2; d <= 0.35; d += 0.05) if (w.gapAt(x + r.vx * d)) return false;
    return true;
  }

  /** Superkraft auslösen; true, wenn sie bereit war. */
  usePower() {
    const kind = this.ability, r = this.rider;
    if (!kind || this.over || this.charge < 1) return false;
    this.charge = 0;
    this.slack = 1900; // der Vorsprung aus einer Superkraft schmilzt nur langsam
    this.spent = true; // geladen wird erst wieder, wenn der Fahrer danach auf dem Boden steht
    this.active = { kind, left: POWERS[kind].time, next: 0.15 };
    this.stats.powers++;
    r.invuln = Math.max(r.invuln, 0.8);
    if (r.state === 'crash') r.crashTime = 0; // hilft sofort wieder auf
    this.emit('power', { kind, name: POWERS[kind].name });
    if (kind === 'bruell') {
      this.avalanche.x = Math.min(this.avalanche.x, r.x - ROAR);
      for (const k of this.world.rocks) if (!k.hit && k.x > r.x - 60 && k.x < r.x + 900) this.smash(k);
    }
    if (!this.tube && Math.abs(r.z) > this.world.half(r.x) && this.world.drops(r.x, r.z)) this.slip(); // schon über dem Abgrund: im Bogen zurück
    else if (kind === 'mond' && r.state !== 'crash') this.moonJump();
    return true;
  }

  moonJump() {
    const r = this.rider;
    if (r.state === 'air') r.vy = Math.min(r.vy, -480); else this.jump();
    r.vx = Math.max(r.vx, 520); r.speed = Math.max(r.speed, 520);
    this.active.up = true;
  }

  stepPower(dt) {
    const a = this.active, r = this.rider;
    if (!a) return this.gain(TIME_CHARGE * dt);
    if (CARRIES.includes(a.kind)) r.rocketed = true;
    if (a.kind === 'mond' && r.state === 'air' && !r.ghost) { r.vx = Math.max(r.vx, Math.min(this.airSpeed, r.vx + 900 * dt)); r.speed = Math.max(r.speed, r.vx); }
    if (a.kind === 'mond' && r.state === 'ground') r.speed = Math.max(r.speed, Math.min(this.airSpeed, r.speed + 900 * dt));
    if (a.kind === 'mond' && !a.up && r.state === 'ground') this.moonJump(); // nach einem Sturz erst aufstehen, dann springen
    if (a.kind === 'schirm') {
      r.invuln = Math.max(r.invuln, 0.3);
      if (r.state === 'ground' || r.state === 'grind') { if (r.state === 'grind') this.endGrind(); this.takeOff(); r.vy -= 420; this.armed = true; }
      if (r.state === 'air') { r.vx = Math.max(r.vx, Math.min(this.airSpeed, r.vx + 900 * dt)); r.speed = Math.max(r.speed, r.vx); }
      if (a.left <= dt) { // erst loslassen, wenn unten Schnee liegt
        if (!this.safeBelow) return;
        r.invuln = 1.2;
      }
    }
    if (a.kind === 'rakete') {
      r.invuln = Math.max(r.invuln, 0.3);
      if (r.state === 'air') r.vx = Math.max(r.vx, Math.min(ROCKET, r.vx + 1100 * dt));
      r.speed = Math.max(r.speed, Math.min(ROCKET, r.speed + 1300 * dt));
    }
    if (a.kind === 'werfer' && (a.next -= dt) <= 0) this.shoot();
    if (a.kind === 'eis') for (const g of this.world.gaps) if (!g.ice && g.x1 > r.x && g.x0 < r.x + 1400) { this.world.freeze(g); this.emit('freeze', { x: g.x0, y: g.y0 }); }
    if ((a.left -= dt) <= 0) {
      this.active = null; this.emit('powerEnd', { kind: a.kind });
      if (this.target != null && !this.tube) { const e = this.shore(); this.target = clamp(this.target, -e, e); } // die Kante schützt jetzt nicht mehr
    }
  }

  /** Feuert auf das nächste Hindernis; ist keines in Sicht, nach hinten auf die Lawine. */
  shoot() {
    const r = this.rider, w = this.world, ahead = far => o => !o.hit && !o.aimed && o.x > r.x + 40 && o.x < r.x + far;
    const target = w.rocks.find(ahead(1100));
    this.active.next = RELOAD;
    if (target) target.aimed = true;
    else if (r.x - this.avalanche.x > 1500) { this.active.next = 0.1; return; }
    this.shots.push({ x: r.x, y: r.y - 42, z: r.z, a: target ? 0 : Math.PI, target, age: 0 });
    this.emit('shot', { back: !target });
  }

  stepShots(dt) {
    const speed = this.rider.speed + 900;
    this.shots = this.shots.filter(s => {
      if ((s.age += dt) > 3) return false;
      if (!s.target) { // zur Lawine, dicht über der Piste
        s.x -= 900 * dt; s.y += ((this.line(s.x).y ?? s.y) - 70 - s.y) * Math.min(1, dt * 8);
        if (s.x > this.avalanche.x + 70) return true;
        this.avalanche.x -= KNOCK; this.emit('blast', { x: s.x, y: s.y, back: true });
        return false;
      }
      const dx = s.target.x - s.x, dy = s.target.y - 16 - s.y, dz = s.target.z - s.z, d = Math.hypot(dx, dy, dz), go = speed * dt;
      s.a = Math.atan2(dy, dx);
      if (d > go + 12) { s.x += dx / d * go; s.y += dy / d * go; s.z += dz / d * go; return true; }
      this.blast(s.target);
      return false;
    });
  }

  blast(t) {
    const w = this.world;
    this.emit('blast', { x: t.x, y: t.y - 16, z: t.z });
    for (const k of w.rocks) if (!k.hit && (k === t || Math.hypot(k.x - t.x, k.z - t.z) < 110)) this.smash(k);
    if (!t.hit) { t.hit = true; this.trickPoints += 20 * this.mult; }
    for (let i = -1; i < 2; i++) w.coins.push({ x: t.x + i * 34, y: t.y - 60 + Math.abs(i) * 16, z: t.z, taken: false, pulled: true });
    w.coins.sort((a, b) => a.x - b.x);
  }

  smash(k) {
    k.hit = true; this.stats.smashed++;
    this.trickPoints += 50 * this.mult;
    this.emit('smash', { x: k.x, y: k.y, z: k.z, points: 50 * this.mult, roar: this.active?.kind === 'bruell' });
  }

  jump() {
    const r = this.rider;
    if (r.state === 'grind') { this.endGrind(); r.vz = clamp(this.steer, -1, 1) * AIR_STEER; }
    r.vy = Math.min(r.vy, 220) - JUMP * this.mod('jump') * (this.active?.kind === 'mond' ? 1.1 : 1);
    this.takeOff();
    r.jumped = true;
    this.buffer = 0;
    this.armed = true;
    this.emit('jump');
  }

  takeOff() {
    const r = this.rider;
    if (r.state !== 'air') { r.airTime = 0; r.rot = 0; r.spin = 0; }
    r.state = 'air';
    r.jumped = false;
  }

  // ---- Simulation ----

  step(dt) {
    this.time += dt;
    if (this.over) { this.avalanche.x += this.avalanche.speed * dt; return this.plunge(dt); }
    const r = this.rider;
    this.world.ensure(r.x + 2400);
    const back = Math.min(r.x, this.avalanche.x) - 1500; this.world.trim(back); this.course?.trim(back - 4000);
    if (this.holding) this.holdTime += dt;
    this.buffer = Math.max(0, this.buffer - dt);
    this.boost = Math.max(0, this.boost - dt);
    r.invuln = Math.max(0, r.invuln - dt);
    this.follow();
    this.stepPower(dt);
    this.stepShots(dt);

    if (!this.world.roll(r.x)) this.around = 0;
    if (r.state === 'ground') this.stepGround(dt);
    else if (r.state === 'air') this.stepAir(dt);
    else if (r.state === 'grind') this.stepGrind(dt);
    else if (r.state === 'crash') this.stepCrash(dt);

    if (!this.over && r.state === 'ground' && Math.abs(r.z) > this.world.half(r.x) + BRINK && this.world.drops(r.x, r.z)) this.slip();
    if (!this.over) this.touchObjects(dt);
    if (!this.over) this.stepAvalanche(dt);

    if (r.state === 'ground' && this.comboTime > 0) {
      this.comboTime -= dt;
      if (this.comboTime <= 0) { this.comboTime = 0; if (this.mult > 1) this.emit('comboEnd'); this.mult = 1; }
    }
    this.stats.distance = Math.max(this.stats.distance, r.x / UNITS_PER_M);
    if (r.state !== 'crash') this.stats.cleanRun = Math.max(this.stats.cleanRun, (r.x - this.cleanStart) / UNITS_PER_M);
  }

  accelerate(slope, dt, extra = 0) {
    const r = this.rider, th = Math.atan(slope);
    const ramp = 1 + Math.min(0.14, this.stats.distance / 14000);
    let a = G * SLIDE * Math.sin(th) * Math.cos(r.head) * (slope > 0 ? this.mod('speed') * ramp : 1) - DRAG * r.speed + extra;
    if (this.boost > 0) a += 280;
    if (this.active?.kind === 'eis') a += 80; // auf Eis gleitet es sich leichter
    if (this.gliding) a += SLICK;
    if (r.speed < 260) a += 420;
    r.speed = clamp(r.speed + a * dt, 120, MAX_SPEED);
    this.along(th);
    return th;
  }

  /** Tempo aufteilen: bergab, nach unten und quer. */
  along(th) {
    const r = this.rider, down = r.speed * Math.cos(r.head);
    r.vx = down * Math.cos(th); r.vy = down * Math.sin(th); r.vz = r.speed * Math.sin(r.head);
  }

  /** Board auf der Kante: dreht zur Lenkrichtung. Kurven der Piste fährt es von selbst mit. */
  carve(dt) {
    const r = this.rider, before = r.head, want = clamp(this.steer, -1, 1) * CARVE;
    r.head += (want - r.head) * (1 - Math.exp(-TURN * dt));
    r.speed -= Math.abs(r.head - before) * r.speed * EDGE;
    const deep = Math.abs(r.z) - this.world.half(r.x);
    if (deep > 0 && !this.world.drops(r.x, r.z)) r.speed = Math.max(Math.min(r.speed, 290), r.speed - POWDER * Math.min(1, deep / 50) * dt);
  }

  /** Seitwärts bewegen. Der Rand hält auf, ebenso die hohe Seite einer Rampe; im Tunnel geht es rundherum. */
  slide(dt, x) {
    const r = this.rider, w = this.world, z = this.sideways(r.vz * dt);
    if (w.rampAt(x, z) - w.rampAt(x, r.z) > Math.abs(z - r.z) + 0.5) { r.vz = 0; r.head = 0; return; }
    r.z = z;
  }

  /** Neue Stelle quer zur Piste. */
  sideways(dz) {
    const r = this.rider, w = this.world, side = Math.sign(r.z + dz);
    if (this.tube) {
      let z = r.z + dz; this.around += dz;
      if (Math.abs(z) > STRIP) { const back = -Math.sign(z) * RING; z += back; r.z += back; if (this.target != null) this.target += back; }
      if (Math.abs(this.around) >= RING) { this.around -= Math.sign(this.around) * RING; this.loop(); }
      return z;
    }
    const most = r.state === 'crash' || this.active || r.mount === 'glider' ? Math.min(w.limit(r.x, side), w.drops(r.x, side) ? Math.max(w.half(r.x) - 6, r.z * side) : Infinity) : w.limit(r.x, side), z = clamp(r.z + dz, -Math.max(most, 0), most);
    if (Math.abs(z) >= most) { r.vz = 0; r.head *= 0.9; }
    return z;
  }

  loop() {
    const n = this.loops = (this.time - (this.loopTime ?? -99) < 4 ? this.loops : 0) + 1; this.loopTime = this.time; this.stats.loops++;
    this.trick(LOOP_NAMES[Math.min(n, 4)], 250 * Math.min(n, 4)); this.emit('loop', { n });
  }

  /** Über die Abbruchkante geraten: Wer gerade beschützt ist, wird zurückgeworfen, sonst ist der Lauf vorbei. */
  slip() {
    const r = this.rider;
    if (!r.mount && !r.rocketed && !this.active) return this.end('edge');
    this.rescue(r.x + Math.max(r.vx, 400) * 0.9, Math.sign(r.z) * Math.max(0, this.world.half(r.x) - 90), 0.9);
  }

  /** Nach dem Ende weiterfallen: in die Spalte oder über den Grat hinunter. Nur fürs Auge. */
  plunge(dt) {
    const r = this.rider, w = this.world; if (this.overReason === 'avalanche' || r.y > this.overY + 6000) return;
    r.vy += G * dt; r.x += r.vx * dt * (this.overReason === 'gap' ? 0.25 : 0.7); r.y += r.vy * dt; r.angle += 5 * dt;
    if (this.overReason !== 'edge') return;
    r.z += (r.vz + Math.sign(r.z) * 260) * dt; w.ensure(r.x + 600); const g = w.groundAt(r.x, r.z); if (g != null && r.y > g) { r.y = g; r.vy = Math.min(r.vy, 420); }
  }

  stepGround(dt) {
    const r = this.rider, w = this.world, ice = w.slickAt?.(r.x, r.z);
    if (ice && !ice.done) { ice.done = true; this.emit('slick'); } this.gliding = !!ice;
    this.carve(dt);
    const th = this.accelerate(w.slopeAt(r.x, r.z), dt), from = r.y + w.side(r.x, r.z); // Der Querschnitt selbst hebt einen nicht ab, nur Wellen, Rampen und Kanten
    if ((r.speed < 900 || this.ability !== 'rakete') && !CARRIES.includes(this.active?.kind)) r.rocketed = false;
    if (!this.active) this.spent = false;
    r.angle += wrap(th - r.angle) * Math.min(1, dt * 22);
    const x = r.x + r.vx * dt;
    this.slide(dt, x);
    const g = w.levelAt(x, r.z), freeY = from + r.vy * dt, up = w.side(x, r.z);
    const nextVy = r.speed * Math.cos(r.head) * Math.sin(Math.atan(w.slopeAt(x, r.z)));
    if (g == null || g - freeY > 1 || nextVy - r.vy > G * 1.25 * dt) {
      const lip = w.rampAt(r.x, r.z) > 30;
      this.takeOff();
      if (lip) { r.vy -= KICK; this.emit('lip'); }
      r.x = x; r.y = (g == null ? freeY : Math.min(freeY, g)) - up;
      return;
    }
    r.x = x; r.y = g - up;
  }

  stepAir(dt) {
    const r = this.rider, w = this.world;
    const px = r.x, py = r.y;
    r.airTime += dt;
    if (r.mount === 'glider') return this.stepGlider(dt);
    const glide = this.active?.kind === 'schirm' && this.line(r.x);
    if (glide) r.vy = toward(r.vy, glide.k * r.vx + clamp((glide.y - this.ceiling(GLIDE.height) - r.y) * 4, -620, 260), 3000 * dt);
    else r.vy += this.gravity * dt;
    if (this.active?.kind === 'mond') { // nicht höher, als die Piste im Bild bleibt
      const l = this.line(r.x), climb = l.k * r.vx, over = l.y - r.y - this.ceiling(MOON_TOP);
      if (over > 0 && r.vy < climb) r.vy = toward(r.vy, climb, (1500 + over * 25) * dt);
    }
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    if (w.roll(r.x + 150)) { const l = this.line(r.x), top = l.y - this.ceiling(900) - 30; if (r.y < top) { r.y += Math.min(top - r.y, 900 * dt); r.vy = Math.max(r.vy, l.k * r.vx); } }
    this.drift(dt);
    if (r.vy >= 0) r.ghost = false;
    this.rotate(dt);
    if (glide) { r.y = Math.min(r.y, Math.max(this.line(r.x).y - 6, py - 700 * dt)); return; }

    for (const rail of w.rails) {
      if (r.x < rail.x0 || r.x > rail.x1 || px > rail.x1 || Math.abs(r.z - rail.z) > RAIL_REACH) continue;
      const k = (rail.y1 - rail.y0) / (rail.x1 - rail.x0);
      const y0 = rail.y0 + k * (px - rail.x0), y1 = rail.y0 + k * (r.x - rail.x0);
      if (py <= y0 + 3 && r.y >= y1 && !r.ghost) {
        r.y = y1;
        if (this.land(Math.atan(k), true)) {
          r.state = 'grind'; r.rail = rail; r.grindStart = r.x; if (this.target != null) this.target = rail.z;
          this.emit('grindStart');
        }
        return;
      }
    }

    const g = w.groundAt(r.x, r.z);
    if (g == null) {
      const gap = w.gapAt(r.x);
      if (gap && !r.ghost && r.y > Math.max(gap.y0, gap.y1) + 130) this.fall(gap);
      return;
    }
    if (r.y < g || r.ghost) return;
    const gap = w.gapAt(px);
    if (gap && py > g + 35) return this.fall(gap); // gegen die Wand
    r.y = g;
    if (this.land(Math.atan(w.slopeAt(r.x, r.z)), false)) {
      r.state = 'ground';
      if (this.buffer > 0) { this.accelerate(w.slopeAt(r.x, r.z), 0); this.holdTime = 0; this.jump(); }
    }
  }

  /** Im Flug: seitlicher Schwung bleibt, Lenken ändert ihn nur langsam. */
  drift(dt, top = AIR_STEER, force = 480) {
    const r = this.rider, want = clamp(this.steer, -1, 1) * top;
    if (this.target != null) r.vz = toward(r.vz, want, force * 2 * dt); // zum Ziel gehört auch, dort anzuhalten
    else if (this.steer && (Math.abs(want) > Math.abs(r.vz) || want * r.vz < 0)) r.vz = toward(r.vz, want, force * dt);
    const w = this.world, side = Math.sign(r.vz), out = (r.z + r.vz * 0.3) * side - w.half(r.x) + 30;
    if (out > 0 && this.steer * side < 0.35 && w.drops(r.x, side)) r.vz = toward(r.vz, -side * 90, 1500 * dt); // Wer nicht absichtlich hinauslenkt, den trägt es nicht über den Grat
    r.z = this.sideways(r.vz * dt);
    r.head = Math.atan2(r.vz, Math.max(r.vx, 120));
  }

  /** Im Glider: Halten steigt, Loslassen sinkt. */
  stepGlider(dt) {
    const r = this.rider, w = this.world, l = this.line(r.x);
    l.y += w.rampAt(r.x, r.z); l.k += w.rampAt(r.x, r.z, true); // über Schanzen geradeaus hinweg
    const alt = l.y - r.y;
    const lift = clamp(this.holding ? -FLY.climb : FLY.sink, (alt - this.ceiling(FLY.top)) * 4, (alt - FLY.low) * 4);
    r.vy = toward(r.vy, l.k * r.vx + lift, 2400 * dt);
    r.vx = toward(r.vx, Math.max(FLY.speed, this.airSpeed), 700 * dt);
    r.speed = r.vx;
    r.x += r.vx * dt; r.y += r.vy * dt;
    if (!this.steer) r.vz = toward(r.vz, 0, 500 * dt);
    this.drift(dt, 320, 900);
    r.y = Math.min(r.y, this.line(r.x).y - 30);
    r.angle += wrap(Math.atan2(r.vy, r.vx) * 0.6 - r.angle) * Math.min(1, dt * 8);
    r.invuln = Math.max(r.invuln, 0.3);
    if ((r.fly -= dt) > 0 || !this.safeDrop) return;
    r.mount = null; r.herd = false; r.rocketed = true; r.invuln = 1.2;
    r.vy = Math.min(r.vy, 0) - DROP; r.airTime = 0; r.rot = 0; r.spin = 0; r.flips = 0;
    this.holding = this.armed = false; // ein noch liegender Finger dreht nicht gleich los
    this.emit('gliderEnd');
  }

  board() {
    const r = this.rider;
    if (r.flips > 0) this.scoreFlips(r.flips, false); // ein fertiger Salto geht beim Einsteigen nicht verloren
    if (r.state === 'grind') this.endGrind();
    r.state = 'air'; r.jumped = true; r.ghost = false; r.airTime = 0; r.rot = 0; r.spin = 0; r.flips = 0;
    r.angle = wrap(r.angle); r.fly = FLY.time;
    this.slack = Math.max(this.slack, 1600);
    // Eine Münzspur zeigt den Weg am Himmel
    const w = this.world, end = r.x + FLY.time * Math.max(FLY.speed, this.airSpeed) * 0.9;
    w.ensure(end + 200);
    for (let x = r.x + 420, i = 0; x < end; x += 58, i++) if (i % 11 < 8) {
      const edge = w.half(x) - 40, z = clamp(r.z + Math.sin(i * 0.11) * 150, -edge, edge);
      w.coins.push({ x, y: this.line(x, z).y - Math.min(215 + Math.sin(i * 0.17) * 85, this.ceiling(FLY.top, x) + 15), z, taken: false });
    }
    w.coins.sort((a, b) => a.x - b.x);
  }

  rotate(dt) {
    const r = this.rider;
    if (this.holding && this.armed && this.holdTime >= HOLD_DELAY) {
      r.spin = toward(r.spin, -FLIP_RATE * this.mod('flip'), 55 * dt);
    } else {
      // Loslassen: der Fahrer richtet sich gemächlich zur Piste aus.
      const diff = wrap(r.angle - Math.atan(this.world.slopeAt(r.x + r.vx * 0.2, r.z)));
      const target = Math.abs(diff) < 1.1 ? -diff * 5 : -Math.sign(diff) * 1.4;
      r.spin = toward(r.spin, target, 45 * dt);
    }
    r.angle += r.spin * dt;
    r.rot -= r.spin * dt;
    r.flips = Math.max(0, Math.floor((r.rot + 1.3) / TAU));
  }

  /** Prüft die Landung; true = gestanden. */
  scoreFlips(flips, clean) {
    const n = Math.min(flips, 4);
    this.stats.flips += flips;
    this.stats.bestFlip = Math.max(this.stats.bestFlip, flips);
    this.boost = Math.min(4, this.boost + 0.9 * flips + (clean ? 0.4 : 0));
    this.emit('boost', { flips });
    this.trick(FLIP_NAMES[n], FLIP_POINTS[n] + (clean ? 50 : 0), clean);
  }

  land(th, onRail) {
    const r = this.rider, diff = Math.abs(wrap(r.angle - th));
    if (diff > 1.0 * this.mods.tolerance * (r.mount ? 1.15 : 1) && r.invuln <= 0) { this.bail(); return false; }
    const impact = r.vy * Math.cos(th) - r.vx * Math.sin(th);
    const along = r.vx * Math.cos(th) + r.vy * Math.sin(th);
    r.head = clamp(Math.atan2(r.vz, Math.max(along, 1)), -CARVE, CARVE);
    r.speed = clamp(Math.hypot(along, r.vz), 220, Math.max(r.speed, 300) + (r.flips ? 90 : 15));
    const flips = r.flips, clean = diff < 0.24 && r.airTime > 0.5;
    if (flips > 0) this.scoreFlips(flips, clean);
    else if (r.airTime > 1.6) this.trick('Big Air', 100, clean);
    this.emit('land', { impact, clean, flips, onRail });
    r.angle = th + wrap(r.angle - th);
    r.rot = 0; r.flips = 0; r.spin = 0;
    this.armed = false;
    if (this.active?.kind === 'mond') {
      this.emit('stomp');
      for (const k of this.world.rocks) if (!k.hit && k.x > r.x - 80 && k.x < r.x + 320) this.smash(k);
    }
    return true;
  }

  stepGrind(dt) {
    const r = this.rider, rail = r.rail;
    const k = (rail.y1 - rail.y0) / (rail.x1 - rail.x0);
    r.head = 0;
    const th = this.accelerate(k, dt, 150);
    r.z += (rail.z - r.z) * Math.min(1, dt * 14);
    r.angle += wrap(th - r.angle) * Math.min(1, dt * 22);
    this.stats.grind += r.vx * dt / UNITS_PER_M;
    r.x += r.vx * dt;
    r.y = rail.y0 + k * (r.x - rail.x0);
    if (r.x >= rail.x1) { this.endGrind(); this.takeOff(); }
  }

  endGrind() {
    const r = this.rider, m = (Math.min(r.x, r.rail.x1) - r.grindStart) / UNITS_PER_M;
    r.rail = null;
    if (m > 4) { this.boost = Math.min(4, this.boost + 0.5); this.trick('Grind', Math.round(m) * 10); }
    this.emit('grindEnd');
  }

  stepCrash(dt) {
    const r = this.rider, w = this.world;
    r.crashTime -= dt;
    r.speed = Math.max(170, r.speed - 420 * dt);
    r.angle += 9 * dt * Math.max(0, r.crashTime);
    r.vz *= 1 - Math.min(1, 2.5 * dt); r.head *= 1 - Math.min(1, 4 * dt);
    this.slide(dt, r.x);
    const g = w.groundAt(r.x, r.z);
    if (g == null || r.y < g - 2) {
      r.vy += G * dt; r.x += Math.max(r.vx, 110) * dt; r.y += r.vy * dt;
      const g2 = w.groundAt(r.x, r.z), gap = w.gapAt(r.x);
      if (g2 != null) r.y = Math.min(r.y, g2);
      else if (gap && r.y > Math.max(gap.y0, gap.y1) + 130) this.fall(gap);
      return;
    }
    const th = Math.atan(w.slopeAt(r.x, r.z));
    r.vx = r.speed * Math.cos(th); r.vy = r.speed * Math.sin(th);
    r.x += r.vx * dt;
    r.y = w.groundAt(r.x, r.z) ?? r.y;
    if (r.crashTime <= 0) {
      r.state = 'ground'; r.speed = 380; r.invuln = 1.2; r.angle = th;
      this.cleanStart = r.x;
      this.emit('recover');
    }
  }

  /** Sturz; ein Reittier fängt ihn ab. */
  bail() {
    const r = this.rider;
    if (r.mount) {
      const kind = r.mount;
      r.mount = null; r.herd = false; r.invuln = 1;
      r.vy = Math.min(r.vy, 0) * 0.2 - 480;
      r.vx = Math.max(r.vx, 320);
      r.angle = Math.atan(this.world.slopeAt(r.x, r.z)); r.spin = 0; r.rot = 0; r.flips = 0;
      r.state = 'air'; r.airTime = 0; r.jumped = true;
      this.armed = false; r.rocketed = true; // ein noch liegender Finger dreht nicht weiter, und der Abwurf soll nicht im Abgrund enden
      this.emit('dismount', { kind });
      return;
    }
    this.armed = false;
    r.state = 'crash'; r.crashTime = 1.3; r.speed *= 0.55;
    r.angle = wrap(r.angle); r.rot = 0; r.flips = 0; r.spin = 0;
    this.mult = 1; this.comboTime = 0; this.boost = 0;
    this.stats.crashes++; this.pity = 1.5;
    this.emit('crash');
  }

  fall(gap) {
    const r = this.rider;
    gap.counted = true; // auch mit Rettung nicht überquert
    // Raketentempo trägt weiter, als man sehen kann. Dafür soll niemand verlieren.
    if (!r.mount && !r.rocketed) return this.end('gap');
    r.x = Math.min(r.x, gap.x1 - 15);
    this.rescue(gap.x1 + 110, r.z, 1.1, gap.y1);
  }

  /** In hohem Bogen zurück auf die Piste, in T Sekunden an die Stelle tx/tz. Kostet das Reittier. */
  rescue(tx, tz, T, edge) {
    const r = this.rider, kind = r.mount;
    r.rocketed = false; this.world.ensure(tx + 200);
    const ty = this.world.groundAt(tx, tz) ?? edge ?? r.y;
    r.mount = null; r.herd = false; r.invuln = 1.6; r.ghost = true;
    r.vx = (tx - r.x) / T; r.vy = (ty - r.y) / T - this.gravity * T / 2; r.vz = (tz - r.z) / T; if (this.target != null) this.target = tz;
    r.speed = 480; r.angle = 0; r.spin = 0; r.rot = 0; r.flips = 0;
    r.state = 'air'; r.airTime = 0; r.jumped = true;
    this.emit('dismount', { kind, by: this.ability });
  }

  trick(name, points, clean = false) {
    this.gain(points);
    const gained = points * this.mult;
    this.trickPoints += gained;
    this.emit('trick', { name, points: gained, clean });
    this.mult = Math.min(TOP_MULT, this.mult + 1);
    this.stats.maxMult = Math.max(this.stats.maxMult, this.mult);
    this.comboTime = this.comboMax = COMBO_TIME * this.mods.combo;
  }

  touchObjects(dt) {
    const r = this.rider, w = this.world, cy = r.y - 26;
    const pull = { rakete: 170, schirm: 260 }[this.active?.kind] ?? 0, near = 46 * this.mods.magnet;
    for (const c of w.coins) {
      if (c.x > r.x + 300) break;
      if (c.taken) continue;
      const dz = this.apart(c.z); let d = Math.hypot(c.x - r.x, c.y - cy, dz);
      if (d < pull) c.pulled = true; // fliegt ab jetzt von selbst heran
      if (c.pulled) { const f = Math.min(1, (r.speed + 700) * dt / (d || 1)); c.x += (r.x - c.x) * f; c.y += (cy - c.y) * f; c.z -= dz * f; d *= 1 - f; }
      if (d < near) {
        c.taken = true; this.stats.coins++; this.gain(COIN_CHARGE);
        this.emit('coin', { x: c.x, y: c.y, z: c.z });
      }
    }
    for (const g of w.gaps) if (!g.counted && r.x > g.x1 + 5 && r.state !== 'crash') {
      g.counted = true; this.stats.gaps++; this.emit('gap', { points: 120 * this.mult }); this.trick('Über die Spalte', 120);
    }
    for (const g of w.gates ?? []) if (!g.done && r.x > g.x) {
      g.done = true; const up = (w.groundAt(g.x, r.z) ?? r.y) - r.y;
      if (r.state !== 'crash' && Math.abs(r.z - g.z) < g.w && up < 340) { g.won = true; this.stats.gates++; this.emit('gate', { x: g.x, z: g.z }); this.trick('Durchs Tor', 80); }
    }
    if (r.state === 'crash') return;
    for (const m of w.mounts) {
      if (m.taken || r.mount === 'glider' || Math.abs(m.z - r.z) > GRAB || Math.abs(m.x - r.x) > 46) continue;
      if (r.y < m.y - (m.kind === 'glider' ? 110 : 130)) continue; // hoch darüber hinweg
      m.taken = true; this.stats[{ duck: 'ducks', glider: 'flights' }[m.kind] ?? 'mounts']++;
      const join = m.kind === 'duck' && !!r.mount; // wer schon reitet, bekommt sie als Gefolge: Punkte, aber kein Extratempo
      if (!join) this.boost = Math.min(4, this.boost + 0.8);
      if (m.kind === 'duck') r.herd = true;
      const from = r.mount;
      if (!join) r.mount = m.kind;
      if (m.kind === 'glider') this.board();
      this.trick(join ? 'Enten-Gefolge' : MOUNT_NAMES[m.kind], { duck: 50, glider: 150 }[m.kind] ?? 100);
      this.emit(join ? 'herd' : 'mount', { kind: m.kind, from });
    }
    if (r.state === 'grind') return;
    for (const k of w.rocks) {
      if (k.x > r.x + 60) break;
      if (!k.passed && k.x < r.x - 22 * k.size) {
        k.passed = true; const room = Math.abs(this.apart(k.z)) - 24 * k.size - 9;
        if (!k.hit && k.x > r.x - 120 && room < NEAR_MISS && r.y > k.y - 110 && !this.active && r.invuln <= 0 && !(r.mount && r.mount !== 'duck')) { this.stats.near++; this.emit('near', { x: k.x, y: k.y, z: k.z }); this.trick('Knapp vorbei', 40); }
      }
      if (k.hit || Math.abs(k.x - r.x) > 20 * k.size || Math.abs(this.apart(k.z)) > 24 * k.size + 9 || r.y < k.y - 28 * k.size) continue;
      if ((r.mount && r.mount !== 'duck') || (this.active && this.active.kind !== 'bruell')) this.smash(k);
      else if (r.invuln <= 0) { k.hit = true; this.emit('hit', { x: k.x, y: k.y, z: k.z }); this.bail(); return; }
    }
  }

  stepAvalanche(dt) {
    const a = this.avalanche, r = this.rider;
    if (!a.loose) { // Erst die Fahrt vom Gipfel, dann bricht oben der Hang
      if (r.x < this.world.calm + 150) return;
      a.loose = true; a.since = this.time; a.x = r.x - SNOW.lead; this.emit('avalanche');
    }
    const d = r.x - a.x;
    // Bleibt nie weit zurück. Nach dem Brüller bleibt sie kurz fast stehen, auf Eis kommt sie nur schwer voran.
    a.speed = this.active?.kind === 'bruell' ? 60 : this.rolling * (this.active?.kind === 'eis' ? 0.8 : 1) * (d < 300 ? BREATH : 1) + (d > this.slack ? (d - this.slack) * 0.9 : 0);
    if (r.state !== 'crash') this.pity = Math.max(0, this.pity - dt);
    if (this.pity) a.speed *= PITY;
    if (!this.active) this.slack = Math.max(SNOW.lead, this.slack - 45 * dt);
    a.x += a.speed * dt;
    if (r.x - a.x < 30) this.end('avalanche');
  }

  end(reason) {
    this.over = true; this.overReason = reason; this.holding = false; this.overY = this.rider.y;
    this.rider.state = 'dead';
    this.emit('over', { reason });
  }
}
