// Die wilde Pistenraupe: Sie fährt vorneweg und kippt Haufen in den Weg. Wer über genug davon springt, dem klappt die Rampe herunter:
// hinauf aufs Dach und im richtigen Moment auf den Notausknopf tippen. Wer ihn verpasst, wird abgeschüttelt.
import { calm, tumble } from './gang.js';

/** Maße der Raupe, vom Mittelpunkt am Boden aus, nach vorn positiv. Die Bilder werden darauf zugeschnitten. */
export const RAUPE = {
  ramp: -213, roof: -88, button: 54, end: 92, height: 140, // Fuß der Rampe, Anfang des Dachs, Knopf, vorderes Ende, Höhe des Dachs
  lead: 470, away: 1900,
  need: [3, 2], pause: [0.75, 0.55], warn: 0.45, twice: 0.45, // Haufen beim ersten und bei weiteren Versuchen; twice: so oft kommen dann zwei
  close: 250, walk: 165, window: 23, lock: 0.4,               // Tempo beim Heranrücken und auf dem Dach; so genau muss der Tipp sein; Pause nach einem falschen
  rockets: 2, slow: 0.6,
};
export const HEAPS = [{ half: 27, high: 40 }, { half: 40, high: 50 }];
export const RAUPE_NAMES = { berg: 'Wilde Pistenraupe', vulkan: 'Lava-Bulldozer', wueste: 'Sandwalze', stadt: 'Neon-Schneepflug', rummel: 'Zirkus-Raupe', gipfel: 'Mammut-Schlitten', ski: 'Partybus', globus: 'Aufzieh-Bulldozer' };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Raupe {
  constructor(game, roll) { this.game = game; this.roll = roll; this.here = null; this.heaps = []; this.dolls = []; this.wreck = null; this.met = 0; }

  get name() { return RAUPE_NAMES[this.game.map] ?? RAUPE_NAMES.berg; }
  /** Ziel für die Raketen des Sprengmeisters. */
  get prey() { const h = this.here; return h && !h.fled && h.phase !== 'ride' && h.lead < 1100 ? h : null; }
  /** Sitzt der Fahrer gerade genau über dem Knopf? */
  get now() { const h = this.here; return h?.phase === 'ride' && Math.abs(h.pos - RAUPE.button) <= RAUPE.window; }

  step(dt) {
    const g = this.game, r = g.rider, h = this.here;
    tumble(this.dolls, g, dt); this.dolls = this.dolls.filter(d => d.age < 9 && d.x > r.x - 900);
    if (this.wreck) { const w = this.wreck; w.age += dt; w.vx *= Math.exp(-0.5 * dt); w.x += w.vx * dt; const l = g.line(w.x); w.y = l.y; w.k = l.k; if (w.x < r.x - 1300) this.wreck = null; }
    this.stepHeaps();
    if (!h) {
      const zone = g.world.raupen?.find(z => !z.done && r.x > z.x0 - 900 && r.x < z.x1 - 6500);
      if (zone && calm(g)) { zone.done = true; this.here = { owner: this, zone, phase: 'plow', lead: 1600, tries: 0, cleared: 0, cool: 0.6, warn: 0, more: 0, hits: 0, shock: 0, pos: 0, lock: 0, fled: false }; this.place(); g.emit('raupeAhead', { name: this.name, first: !this.met++ }); }
      return;
    }
    h.shock = Math.max(0, h.shock - dt);
    if (h.phase === 'ride') return; // dort zählt ride()
    const left = h.zone.x1 - r.x, ready = r.state === 'ground' || (r.state === 'air' && g.line(r.x).y - r.y < RAUPE.height + 30);
    if (h.fled) { h.lead += 700 * dt; this.place(); if (h.lead > RAUPE.away) this.here = null; return; }
    if (h.phase === 'ramp') {
      const free = ready && !r.floor && !g.active && !['glider', 'racer'].includes(r.mount); h.lead = Math.max(free ? 0 : -RAUPE.ramp + 40, h.lead - RAUPE.close * dt); this.place();
      if (free && h.lead <= -RAUPE.ramp) this.climb(h);
      else if (left < 300) this.flee(h);
      return;
    }
    h.lead += clamp((RAUPE.lead - h.lead) * 2.2, -640, 620) * dt; this.place();
    if (left < 2600) { if (!this.heaps.some(o => !o.done)) this.flee(h); return; }
    if (Math.abs(h.lead - RAUPE.lead) > 90) return;
    if (h.cleared >= RAUPE.need[h.tries ? 1 : 0]) { if (!this.heaps.some(o => !o.done) && r.state === 'ground') { h.phase = 'ramp'; g.emit('raupeRamp', { first: !this.told }); this.told = true; } return; }
    if (h.more > 0 && (h.more -= dt) <= 0) this.dump(h, 0);
    if (h.warn > 0) { if ((h.warn -= dt) <= 0) { h.warn = 0; const twice = h.tries && this.roll() < RAUPE.twice; this.dump(h, twice || this.roll() < 0.5 ? 0 : 1); if (twice) h.more = 1.15; h.cool = RAUPE.pause[0] + this.roll() * RAUPE.pause[1] + (twice ? 1 : 0); } }
    else if ((h.cool -= dt) <= 0 && r.state !== 'crash' && r.x - g.avalanche.x > 380) h.warn = RAUPE.warn;
  }

  place() { const g = this.game, h = this.here; h.x = g.rider.x + h.lead; g.world.ensure(h.x + 800); const l = g.line(h.x); h.y = l.y; h.k = l.k; }

  dump(h, size) { const x = h.x + RAUPE.roof - 20, y = this.game.world.groundAt(x); if (y == null) return; this.heaps.push({ x, y, size, age: 0, done: false, hit: false }); this.game.emit('raupeDump', { x, y }); }

  stepHeaps() {
    const g = this.game, r = g.rider;
    for (const o of this.heaps) {
      if (o.done) continue;
      const { half, high } = HEAPS[o.size], d = r.x - o.x;
      if (Math.abs(d) < half && r.y > o.y - high + Math.abs(d) * 0.4 && r.state !== 'crash' && r.state !== 'roof') {
        o.done = true; o.hit = true; const smash = !!g.active || r.invuln > 0, keep = smash ? 1 : r.mount ? 0.78 : RAUPE.slow;
        r.speed = Math.max(200, r.speed * keep); r.vx *= keep; if (!smash) g.boost = 0; else this.clear();
        g.emit('raupeHeap', { x: o.x, y: o.y - 20, smash });
      } else if (d > half) { o.done = true; if (r.state !== 'crash') { this.clear(); g.trickPoints += 30 * g.mult; } }
    }
    this.heaps = this.heaps.filter(o => o.x > r.x - 1200);
  }
  clear() { const h = this.here; if (h?.phase === 'plow' && !h.fled) { h.cleared++; this.game.emit('raupeClear', { left: Math.max(0, RAUPE.need[h.tries ? 1 : 0] - h.cleared) }); } }

  /** Die Rampe hinauf. */
  climb(h) {
    const g = this.game, r = g.rider;
    if (r.state === 'air') { r.stunt = null; r.next = null; if (r.flips) g.scoreFlips(r.flips, false); g.settle(); }
    h.phase = 'ride'; h.pos = -h.lead; h.vx = clamp(r.vx, 480, 700); h.lock = 0.25; h.up = g.line(r.x).y - r.y;
    g.board2(this);
    g.emit('raupeRoof');
  }

  /** Auf Rampe und Dach: Der Fahrer rollt nach vorn, dem Knopf entgegen. */
  ride(dt) {
    const g = this.game, r = g.rider, h = this.here;
    if (!h) { r.state = 'air'; return; }
    h.lock = Math.max(0, h.lock - dt); h.x += h.vx * dt; g.world.ensure(h.x + 800); const l = g.line(h.x); h.y = l.y; h.k = l.k; h.pos += RAUPE.walk * dt;
    const climb = clamp((h.pos - RAUPE.ramp) / (RAUPE.roof - RAUPE.ramp), 0, 1), th = Math.atan(h.k), up = h.up = Math.max(climb * RAUPE.height, (h.up ?? 0) - 260 * dt), c = Math.cos(th), s = Math.sin(th);
    r.x = h.x + h.pos * c + up * s; r.y = h.y + h.pos * s - up * c; r.vx = h.vx + RAUPE.walk * c; r.vy = r.vx * h.k; r.speed = Math.hypot(r.vx, r.vy);
    r.angle = th - (climb < 1 ? Math.atan(RAUPE.height / (RAUPE.roof - RAUPE.ramp)) * 0.8 : 0); r.invuln = Math.max(r.invuln, 0.2); h.lead = h.x - r.x;
    if (h.pos >= RAUPE.end) this.shake(h);
  }

  get hint() { return 'Tippe, wenn du genau auf dem roten Knopf bist!'; }

  /** Tipp auf dem Dach. */
  push() {
    const h = this.here; if (h?.phase !== 'ride' || h.lock > 0) return;
    if (this.now) return this.bust(h, true);
    if (h.pos > RAUPE.roof) { h.lock = RAUPE.lock; this.game.emit('raupeEarly'); }
  }

  /** Knopf verpasst: Die Raupe schüttelt einen nach hinten ab und macht weiter. */
  shake(h) {
    const g = this.game, r = g.rider;
    Object.assign(r, { state: 'air', vx: h.vx * 0.55, speed: h.vx * 0.6, vy: h.k * h.vx * 0.55 - 330, angle: Math.atan(h.k), spin: 0, rot: 0, flips: 0, airTime: 0, jumped: true, ghost: false, invuln: 1.1 });
    g.avalanche.x = Math.min(g.avalanche.x, r.x - 520); h.phase = 'plow'; h.tries++; h.cleared = 0; h.cool = 1; h.shock = 0; h.lead = h.x - r.x;
    g.emit('raupeShake');
  }

  /** Rakete des Sprengmeisters: Zwei Treffer genügen. */
  rocket(h) { if (h !== this.here || h.phase === 'ride') return; h.hits++; h.shock = 0.6; if (h.hits >= RAUPE.rockets) this.bust(h, false); else this.game.emit('raupeHit', { x: h.x, y: h.y - 60 }); }

  /** Aus: Die Raupe bleibt qualmend liegen, der Fahrer fliegt aus der Kabine, und vom Dach geht es in hohem Bogen weiter. */
  bust(h, roof) {
    const g = this.game, r = g.rider, w = g.world;
    this.wreck = { x: h.x, y: h.y, k: h.k, vx: roof ? h.vx * 1.12 : r.vx, age: 0 }; this.here = null; this.heaps = this.heaps.filter(o => o.done);
    this.dolls = [{ who: 0, x: h.x + 60, y: h.y - 90, vx: r.vx * 1.2 + 220, vy: h.k * r.vx - 430, a: 0, sit: 0, age: 0 }];
    if (roof) {
      const vx = Math.max(r.vx, 700); Object.assign(r, { state: 'air', vx, speed: vx, vy: h.k * vx - 760, airTime: 0, jumped: true, ghost: false, spin: 0, rot: 0, flips: 0, invuln: 1 }); g.armed = false;
      for (let i = 1; i <= 16; i++) { const t = 0.18 + i * 0.075; w.coins.push({ x: r.x + vx * t, y: r.y - 26 + r.vy * t + g.gravity * t * t / 2, taken: false }); }
    } else for (let i = 0; i < 14; i++) w.coins.push({ x: h.x - 150 + i * 24, y: h.y - 110 - Math.sin(i / 13 * Math.PI) * 80, taken: false, pulled: true });
    w.coins.sort((a, b) => a.x - b.x);
    g.stats.raupen++; g.boost = Math.min(4, g.boost + 1.5); g.slack = Math.max(g.slack, 1500);
    g.trick(`${this.name} gestoppt`, 600); g.emit('raupeBust', { x: h.x, y: h.y, roof, name: this.name });
  }

  flee(h) { h.fled = true; h.phase = 'plow'; this.game.emit('raupeFlee', { name: this.name }); }
}
