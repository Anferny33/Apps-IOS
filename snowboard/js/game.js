// Spielregeln und Fahrphysik. Kein DOM; Darstellung und Ton lesen den Zustand
// und die Ereignisse aus drainEvents().
import { World } from './world.js';

export const UNITS_PER_M = 25;
const G = 1300;
const JUMP = 560;
const SLIDE = 0.55;
const DRAG = 0.45;
const MAX_SPEED = 1050;
const FLIP_RATE = 7.8;
const HOLD_DELAY = 0.13;   // so lange nach dem Absprung gilt Halten noch als Tippen
const COYOTE = 0.09;       // Sprung kurz nach der Schanzenkante
const BUFFER = 0.1;        // Sprung kurz vor der Landung
const COMBO_TIME = 5;
const TAU = Math.PI * 2;

const FLIP_NAMES = ['', 'Backflip', 'Doppel-Backflip', 'Dreifach-Backflip', 'Wahnsinns-Flip'];
const FLIP_POINTS = [0, 200, 500, 900, 1500];
const MOUNTS = {
  marmot: { speed: 1.09, jump: 1.05, flip: 1.12 },
  yeti: { speed: 1.14, jump: 1.12, flip: 1 },
  snowmobile: { speed: 1.32, jump: 0.98, flip: 0.85 },
};
const MOUNT_NAMES = { marmot: 'Murmeltier-Rutsche', yeti: 'Yeti-Ritt', snowmobile: 'Schneemobil' };
/** Superkräfte der Figuren; time = Wirkdauer in Sekunden, cost = Trickpunkte (ohne Multiplikator) bis zur vollen Anzeige. */
export const POWERS = {
  rakete: { name: 'Raketenschub', time: 2, cost: 1600 },
  eis: { name: 'Eisbrücke', time: 9, cost: 800 },
  bruell: { name: 'Yeti-Brüller', time: 2.6, cost: 1100 },
};
const ROCKET = 900;
const ROAR = 950;         // Abstand, auf den der Brüller die Lawine mindestens zurückwirft
const NO_MODS = { speed: 1, jump: 1, flip: 1, tolerance: 1, combo: 1, magnet: 1 };

const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toward = (v, target, d) => v < target ? Math.min(target, v + d) : Math.max(target, v - d);

export class Game {
  constructor({ seed = 1, board = {}, world, power = null } = {}) {
    this.world = world ?? new World(seed);
    this.mods = { ...NO_MODS, ...board };
    this.world.ensure(2400);
    this.time = 0;
    this.trickPoints = 0;
    this.mult = 1;
    this.comboTime = 0;
    this.boost = 0;
    this.ability = power;
    this.charge = power ? 0.35 : 0; // die erste Kraft kommt früh im Lauf
    this.active = null; // { kind, left }
    this.over = false;
    this.overReason = null;
    this.holding = false;
    this.holdTime = 0;
    this.armed = false; // Drehen erlaubt nur ein Druck, der den Sprung auslöst oder in der Luft beginnt
    this.buffer = 0;
    this.events = [];
    this.avalanche = { x: -850, speed: 0 };
    this.stats = {
      distance: 0, coins: 0, flips: 0, bestFlip: 0, grind: 0, mounts: 0, marmots: 0,
      smashed: 0, gaps: 0, maxMult: 1, crashes: 0, cleanRun: 0, powers: 0,
    };
    this.cleanStart = 0;
    const slope = this.world.slopeAt(0);
    this.rider = {
      x: 0, y: this.world.groundAt(0), vx: 0, vy: 0, speed: 260, angle: Math.atan(slope),
      spin: 0, rot: 0, state: 'ground', mount: null, herd: false, airTime: 0, jumped: false,
      rail: null, grindStart: 0, crashTime: 0, invuln: 0, ghost: false, rocketed: false, flips: 0,
    };
  }

  get score() { return Math.floor(this.stats.distance) + this.trickPoints; }

  drainEvents() { const e = this.events; this.events = []; return e; }
  emit(type, data) { this.events.push({ type, x: this.rider.x, y: this.rider.y, ...data }); }
  mod(name) { return this.mods[name] * (MOUNTS[this.rider.mount]?.[name] ?? 1); }

  // ---- Eingabe ----

  press() {
    if (this.over || this.holding) return;
    this.holding = true;
    this.holdTime = 0;
    const r = this.rider;
    if (r.state === 'ground' || r.state === 'grind') this.jump();
    else if (r.state === 'crash') r.crashTime -= 0.22;
    else if (!r.jumped && r.airTime < COYOTE) this.jump();
    else { this.holdTime = HOLD_DELAY; this.armed = true; this.buffer = BUFFER; }
  }

  release() { this.holding = false; }

  /** Superkraft auslösen; true, wenn sie bereit war. */
  usePower() {
    const kind = this.ability, r = this.rider;
    if (!kind || this.over || this.charge < 1) return false;
    this.charge = 0;
    this.active = { kind, left: POWERS[kind].time };
    this.stats.powers++;
    r.invuln = Math.max(r.invuln, 0.8);
    if (r.state === 'crash') r.crashTime = 0; // hilft sofort wieder auf
    this.emit('power', { kind, name: POWERS[kind].name });
    if (kind === 'bruell') {
      this.avalanche.x = Math.min(this.avalanche.x, r.x - ROAR);
      for (const k of this.world.rocks) if (!k.hit && k.x > r.x - 60 && k.x < r.x + 900) this.smash(k);
    }
    return true;
  }

  stepPower(dt) {
    const a = this.active, r = this.rider;
    if (!a) return;
    if (a.kind === 'rakete') {
      r.invuln = Math.max(r.invuln, 0.3); r.rocketed = true;
      if (r.state === 'air') r.vx = Math.max(r.vx, Math.min(ROCKET, r.vx + 1100 * dt));
      r.speed = Math.max(r.speed, Math.min(ROCKET, r.speed + 1300 * dt));
    }
    if (a.kind === 'eis') for (const g of this.world.gaps) if (!g.ice && g.x1 > r.x && g.x0 < r.x + 1400) { this.world.freeze(g); this.emit('freeze', { x: g.x0, y: g.y0 }); }
    if ((a.left -= dt) <= 0) { this.active = null; this.emit('powerEnd', { kind: a.kind }); }
  }

  smash(k) {
    k.hit = true; this.stats.smashed++;
    this.trickPoints += 50 * this.mult;
    this.emit('smash', { x: k.x, y: k.y, points: 50 * this.mult, roar: this.active?.kind === 'bruell' });
  }

  jump() {
    const r = this.rider;
    if (r.state === 'grind') this.endGrind();
    r.vy = Math.min(r.vy, 220) - JUMP * this.mod('jump');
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
    if (this.over) { this.avalanche.x += this.avalanche.speed * dt; return; }
    const r = this.rider;
    this.world.ensure(r.x + 2400);
    this.world.trim(Math.min(r.x, this.avalanche.x) - 1500);
    if (this.holding) this.holdTime += dt;
    this.buffer = Math.max(0, this.buffer - dt);
    this.boost = Math.max(0, this.boost - dt);
    r.invuln = Math.max(0, r.invuln - dt);
    this.stepPower(dt);

    if (r.state === 'ground') this.stepGround(dt);
    else if (r.state === 'air') this.stepAir(dt);
    else if (r.state === 'grind') this.stepGrind(dt);
    else if (r.state === 'crash') this.stepCrash(dt);

    if (!this.over) this.touchObjects();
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
    let a = G * SLIDE * Math.sin(th) * (slope > 0 ? this.mod('speed') * ramp : 1) - DRAG * r.speed + extra;
    if (this.boost > 0) a += 280;
    if (this.active?.kind === 'eis') a += 80; // auf Eis gleitet es sich leichter
    if (r.speed < 260) a += 420;
    r.speed = clamp(r.speed + a * dt, 120, MAX_SPEED);
    r.vx = r.speed * Math.cos(th);
    r.vy = r.speed * Math.sin(th);
    return th;
  }

  stepGround(dt) {
    const r = this.rider, w = this.world;
    const th = this.accelerate(w.slopeAt(r.x), dt);
    if (r.speed < 650 && this.active?.kind !== 'rakete') r.rocketed = false;
    r.angle += wrap(th - r.angle) * Math.min(1, dt * 22);
    const x = r.x + r.vx * dt, g = w.groundAt(x);
    const freeY = r.y + r.vy * dt;
    const nextVy = r.speed * Math.sin(Math.atan(w.slopeAt(x)));
    if (g == null || g - freeY > 1 || nextVy - r.vy > G * 1.25 * dt) {
      this.takeOff();
      r.x = x; r.y = g == null ? freeY : Math.min(freeY, g);
      return;
    }
    r.x = x; r.y = g;
  }

  stepAir(dt) {
    const r = this.rider, w = this.world;
    const px = r.x, py = r.y;
    r.airTime += dt;
    r.vy += G * dt;
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    if (r.vy >= 0) r.ghost = false;
    this.rotate(dt);

    for (const rail of w.rails) {
      if (r.x < rail.x0 || r.x > rail.x1 || px > rail.x1) continue;
      const k = (rail.y1 - rail.y0) / (rail.x1 - rail.x0);
      const y0 = rail.y0 + k * (px - rail.x0), y1 = rail.y0 + k * (r.x - rail.x0);
      if (py <= y0 + 3 && r.y >= y1 && !r.ghost) {
        r.y = y1;
        if (this.land(Math.atan(k), true)) {
          r.state = 'grind'; r.rail = rail; r.grindStart = r.x;
          this.emit('grindStart');
        }
        return;
      }
    }

    const g = w.groundAt(r.x);
    if (g == null) {
      const gap = w.gapAt(r.x);
      if (gap && !r.ghost && r.y > Math.max(gap.y0, gap.y1) + 130) this.fall(gap);
      return;
    }
    if (r.y < g || r.ghost) return;
    const gap = w.gapAt(px);
    if (gap && py > g + 35) return this.fall(gap); // gegen die Wand
    r.y = g;
    if (this.land(Math.atan(w.slopeAt(r.x)), false)) {
      r.state = 'ground';
      if (this.buffer > 0) { this.accelerate(w.slopeAt(r.x), 0); this.holdTime = 0; this.jump(); }
    }
  }

  rotate(dt) {
    const r = this.rider;
    if (this.holding && this.armed && this.holdTime >= HOLD_DELAY) {
      r.spin = toward(r.spin, -FLIP_RATE * this.mod('flip'), 55 * dt);
    } else {
      // Loslassen: der Fahrer richtet sich gemächlich zur Piste aus.
      const diff = wrap(r.angle - Math.atan(this.world.slopeAt(r.x + r.vx * 0.2)));
      const target = Math.abs(diff) < 1.1 ? -diff * 5 : -Math.sign(diff) * 1.4;
      r.spin = toward(r.spin, target, 45 * dt);
    }
    r.angle += r.spin * dt;
    r.rot -= r.spin * dt;
    r.flips = Math.max(0, Math.floor((r.rot + 1.3) / TAU));
  }

  /** Prüft die Landung; true = gestanden. */
  land(th, onRail) {
    const r = this.rider, diff = Math.abs(wrap(r.angle - th));
    if (diff > 1.0 * this.mods.tolerance * (r.mount ? 1.15 : 1) && r.invuln <= 0) { this.bail(); return false; }
    const impact = r.vy * Math.cos(th) - r.vx * Math.sin(th);
    const along = r.vx * Math.cos(th) + r.vy * Math.sin(th);
    r.speed = clamp(along, 220, Math.max(r.speed, 300) + (r.flips ? 90 : 15));
    const flips = r.flips, clean = diff < 0.24 && r.airTime > 0.5;
    if (flips > 0) {
      const n = Math.min(flips, 4);
      this.stats.flips += flips;
      this.stats.bestFlip = Math.max(this.stats.bestFlip, flips);
      this.boost = Math.min(4, this.boost + 0.9 * flips + (clean ? 0.4 : 0));
      this.emit('boost', { flips });
      this.trick(FLIP_NAMES[n], FLIP_POINTS[n] + (clean ? 50 : 0), clean);
    } else if (r.airTime > 1.6) this.trick('Big Air', 100, clean);
    this.emit('land', { impact, clean, flips, onRail });
    r.angle = th + wrap(r.angle - th);
    r.rot = 0; r.flips = 0; r.spin = 0;
    this.armed = false;
    return true;
  }

  stepGrind(dt) {
    const r = this.rider, rail = r.rail;
    const k = (rail.y1 - rail.y0) / (rail.x1 - rail.x0);
    const th = this.accelerate(k, dt, 150);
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
    const g = w.groundAt(r.x);
    if (g == null || r.y < g - 2) {
      r.vy += G * dt; r.x += Math.max(r.vx, 110) * dt; r.y += r.vy * dt;
      const g2 = w.groundAt(r.x), gap = w.gapAt(r.x);
      if (g2 != null) r.y = Math.min(r.y, g2);
      else if (gap && r.y > Math.max(gap.y0, gap.y1) + 130) this.fall(gap);
      return;
    }
    const th = Math.atan(w.slopeAt(r.x));
    r.vx = r.speed * Math.cos(th); r.vy = r.speed * Math.sin(th);
    r.x += r.vx * dt;
    r.y = w.groundAt(r.x) ?? r.y;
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
      r.angle = Math.atan(this.world.slopeAt(r.x)); r.spin = 0; r.rot = 0; r.flips = 0;
      r.state = 'air'; r.airTime = 0; r.jumped = true;
      this.emit('dismount', { kind });
      return;
    }
    this.armed = false;
    r.state = 'crash'; r.crashTime = 1.3; r.speed *= 0.55;
    r.angle = wrap(r.angle); r.rot = 0; r.flips = 0; r.spin = 0;
    this.mult = 1; this.comboTime = 0; this.boost = 0;
    this.stats.crashes++;
    this.emit('crash');
  }

  fall(gap) {
    const r = this.rider;
    gap.counted = true; // auch mit Rettung nicht überquert
    // Raketentempo trägt weiter, als man sehen kann. Dafür soll niemand verlieren.
    if (!r.mount && !r.rocketed) return this.end('gap');
    r.rocketed = false;
    const kind = r.mount, T = 1.1, tx = gap.x1 + 110;
    this.world.ensure(tx + 200);
    const ty = this.world.groundAt(tx) ?? gap.y1;
    r.x = Math.min(r.x, gap.x1 - 15);
    r.mount = null; r.herd = false; r.invuln = 1.6; r.ghost = true;
    r.vx = (tx - r.x) / T; r.vy = (ty - r.y) / T - G * T / 2;
    r.speed = 380; r.angle = 0; r.spin = 0; r.rot = 0; r.flips = 0;
    r.state = 'air'; r.airTime = 0; r.jumped = true;
    this.emit('dismount', { kind });
  }

  trick(name, points, clean = false) {
    if (this.ability && !this.active && this.charge < 1) {
      this.charge = Math.min(1, this.charge + points / POWERS[this.ability].cost);
      if (this.charge === 1) this.emit('charged');
    }
    const gained = points * this.mult;
    this.trickPoints += gained;
    this.emit('trick', { name, points: gained, clean });
    this.mult = Math.min(10, this.mult + 1);
    this.stats.maxMult = Math.max(this.stats.maxMult, this.mult);
    this.comboTime = this.comboMax = COMBO_TIME * this.mods.combo;
  }

  touchObjects() {
    const r = this.rider, w = this.world, cy = r.y - 26;
    const reach = 40 * this.mods.magnet;
    for (const c of w.coins) {
      if (c.x > r.x + 120) break;
      if (!c.taken && Math.hypot(c.x - r.x, c.y - cy) < reach) {
        c.taken = true; this.stats.coins++;
        this.emit('coin', { x: c.x, y: c.y });
      }
    }
    for (const g of w.gaps) if (!g.counted && r.x > g.x1 + 5 && r.state !== 'crash') {
      g.counted = true; this.stats.gaps++;
      this.trickPoints += 100 * this.mult;
      this.emit('gap', { points: 100 * this.mult });
    }
    if (r.state === 'crash') return;
    for (const m of w.mounts) {
      if (m.taken || Math.abs(m.x - r.x) > 42 || r.y < m.y - 130) continue;
      m.taken = true; this.stats[m.kind === 'marmot' ? 'marmots' : 'mounts']++;
      const join = m.kind === 'marmot' && !!r.mount; // wer schon reitet, bekommt sie als Gefolge: Punkte, aber kein Extratempo
      if (!join) this.boost = Math.min(4, this.boost + 0.8);
      if (m.kind === 'marmot') r.herd = true;
      if (!join) r.mount = m.kind;
      this.trick(join ? 'Murmeltier-Gefolge' : MOUNT_NAMES[m.kind], m.kind === 'marmot' ? 50 : 100);
      this.emit(join ? 'herd' : 'mount', { kind: m.kind });
    }
    if (r.state === 'grind') return;
    for (const k of w.rocks) {
      if (k.x > r.x + 60) break;
      if (k.hit || Math.abs(k.x - r.x) > 20 * k.size || r.y < k.y - 28 * k.size) continue;
      if ((r.mount && r.mount !== 'marmot') || (this.active && this.active.kind !== 'bruell')) this.smash(k);
      else if (r.invuln <= 0) { k.hit = true; this.emit('hit', { x: k.x, y: k.y }); this.bail(); return; }
    }
  }

  stepAvalanche(dt) {
    const a = this.avalanche, r = this.rider, d = r.x - a.x;
    const m = this.stats.distance;
    // Rollt langsam an, wird mit der Strecke schneller und bleibt nie weit zurück.
    const base = (430 + Math.min(300, m * 0.12) + m * 0.012) * Math.min(1, 0.55 + this.time * 0.09);
    a.speed = this.active?.kind === 'bruell' ? 60 : base + (d > 1000 ? (d - 1000) * 0.9 : 0); // erschrocken bleibt sie kurz fast stehen
    a.x += a.speed * dt;
    if (r.x - a.x < 30) this.end('avalanche');
  }

  end(reason) {
    this.over = true; this.overReason = reason; this.holding = false;
    this.rider.state = 'dead';
    this.emit('over', { reason });
  }
}
