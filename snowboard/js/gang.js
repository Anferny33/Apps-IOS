// Die Schneeball-Gang: Drei Frechdachse fahren vorneweg und werfen große Bälle nach hinten.
// Wer ausweicht, bekommt selbst einen Ball zum Zurückwerfen; nach drei Treffern fliegt die Gang auseinander.
// Alle Abstände (lead) sind gemessen vom Fahrer aus, nach vorn positiv.
export const GANG = {
  lead: 480, away: 1800,             // Abstand beim Werfen; dort draußen ist sie nicht zu sehen
  speed: 470,                        // so schnell kommt ein Ball auf den Fahrer zu
  aim: 0.6, pause: [0.6, 0.6],       // Ausholen, Pause zwischen zwei Würfen
  hits: 3, ammo: 3, throws: 12,
  least: 5, extra: 4000,             // so oft wirft sie mindestens, bevor sie abhaut; dafür bleibt sie höchstens so weit über ihr Revier hinaus
  slow: 0.6, spare: 420,             // Tempo nach einem Treffer; näher darf die Lawine nicht sein, sonst wird nicht geworfen
  // Wut: steigt mit jedem Treffer und ab der zweiten Begegnung. Schnellere Bälle, kürzeres Ausholen, Doppelwürfe
  anger: 3, faster: 0.15, hasty: 0.07, double: [0, 0.45, 0.8, 1], apart: [0.3, 1.25],
  wary: [0, 0.4, 0.55, 0.6],         // so oft hüpft sie über einen Ball; wer wirft, während sie ausholt (Ausrufezeichen), trifft immer
  radius: 21, fly: 0.42,
};
export const GANG_NAMES = { berg: 'Pinguin-Gang', vulkan: 'Kobold-Gang', wueste: 'Erdmännchen-Gang', stadt: 'Waschbären-Gang', rummel: 'Affen-Gang', gipfel: 'Murmeltier-Gang', ski: 'Dachs-Gang', globus: 'Lebkuchen-Gang' };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Eigener Zufall, damit die Strecke von der Gang unberührt bleibt. */
export const dice = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** Freie, gewöhnliche Piste? Bei allem Besonderen halten sich Gang und Raupe heraus. */
export function calm(g) {
  const r = g.rider, w = g.world, a = r.x - 250, b = r.x + 900, on = o => (o.x1 ?? o.x) > a && (o.x0 ?? o.x) < b;
  if (g.hidden || g.above || g.floating || r.plunge || r.loop || r.floor || r.soar || ['glider', 'racer'].includes(r.mount)) return false;
  if (w.gaps.some(o => o.big && on(o)) || w.mounts.some(m => m.kind === 'glider' && !m.taken && on(m))) return false;
  return !['hangs', 'banks', 'towers', 'decks', 'plunges', 'leaps', 'huts', 'loops', 'shows', 'toys'].some(k => w[k]?.some(on));
}

/** Kugelnde Figuren: erst rollen sie über die Piste, dann bleiben sie sitzen und rutschen aus. */
export function tumble(dolls, g, dt) {
  for (const d of dolls) {
    d.age += dt; d.vy += 1300 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
    const y = g.world.groundAt(d.x), k = g.world.slopeAt(d.x);
    if (y != null && d.y >= y && d.y < y + 160) {
      const fast = d.vy - k * d.vx; d.y = y;
      if (fast > 130 && !d.sit) { d.vy = k * d.vx - fast * 0.52; d.vx *= 0.9; } else d.vy = k * d.vx;
      d.vx *= Math.exp(-(d.sit ? 0.5 : 0.2) * dt);
      if (!d.sit && d.age > 0.8 + d.who * 0.16) { d.sit = 0.001; d.vx *= 0.92; }
    }
    if (d.sit) d.sit += dt; else d.a += d.vx / 26 * dt;
  }
}

export class Gang {
  constructor(game, seed) {
    this.game = game; this.roll = dice(seed ^ 0x5EED);
    this.here = null; this.ammo = 0; this.balls = []; this.back = []; this.dolls = []; this.met = 0;
  }

  get anger() { return Math.min(GANG.anger, (this.here?.hits ?? 0) + (this.met > 1 ? 1 : 0)); }
  get name() { return GANG_NAMES[this.game.map] ?? GANG_NAMES.berg; }
  /** Kann man gerade werfen? */
  get ready() { return this.ammo > 0 && !!this.here && !this.here.fled && this.here.lead < 800 && this.back.length < this.ammo + 1; }

  /** Ziel für Raketen, solange die Gang in Reichweite und noch keine unterwegs ist. */
  get prey() { const h = this.here; return h && !h.fled && !h.aimed && h.lead < 1100 ? h : null; }

  get open() { return calm(this.game); }

  /** Trifft ein jetzt geworfener Ball dort ein, wo man gefahrlos springen kann? */
  get fair() {
    const g = this.game, r = g.rider, w = g.world, at = r.x + r.vx * (GANG.aim + GANG.lead / GANG.speed), a = at - 350, b = at + 450;
    if (r.state === 'crash' || r.x - g.avalanche.x < GANG.spare) return false;
    return !w.gaps.some(o => o.x1 > a && o.x0 < b) && !w.rocks.some(o => !o.hit && o.x > a && o.x < b) && !w.vents?.some(o => o.x > a && o.x < b);
  }

  step(dt) {
    const g = this.game, r = g.rider, h = this.here;
    this.stepDolls(dt);
    if (!h) {
      const zone = g.world.gangs?.find(z => !z.done && r.x > z.x0 - 900 && r.x < z.x1 - 3500); // wo sie auftaucht, legt die Strecke fest
      if (zone && this.open) {
        zone.done = true; this.here = { owner: this, zone, lead: 1500, want: GANG.lead, hits: 0, thrown: 0, aim: 0, cool: 1, threw: 0, hurt: 0, hop: 0, fled: false }; this.place();
        g.emit('gangAhead', { name: this.name, first: !this.met++ });
      }
    } else this.stepGang(dt, h);
    this.stepBalls(dt); this.stepBack(dt);
  }

  stepGang(dt, h) {
    const g = this.game, r = g.rider, open = this.open;
    h.threw = Math.max(0, h.threw - dt); h.hurt = Math.max(0, h.hurt - dt);
    h.want = h.fled || !open ? GANG.away : GANG.lead;
    if (h.jump && (h.jump += dt) > 0.62) h.jump = 0;
    const d = h.want - h.lead; h.lead += clamp(d * 2.2, -620, 760) * dt;
    this.place();
    if (h.fled) { if (h.lead > GANG.away - 250) this.leave(); return; }
    if (!open) { h.aim = 0; h.cool = Math.max(h.cool, 0.8); return; } // wartet weiter vorn, bis die Strecke wieder frei ist
    const left = h.zone ? h.zone.x1 - r.x + (h.thrown < GANG.least ? GANG.extra : 0) : Infinity; // auch wer schnell fährt, bekommt genug Gelegenheiten
    if (!this.back.length && !this.balls.length && (left < 1300 || h.thrown >= GANG.throws) && (!this.ammo || left < 200)) { h.fled = true; h.threw = 2; g.emit('gangFlee', { name: this.name }); return; }
    if (h.more > 0 && (h.more -= dt) <= 0) this.pitch(h, true); // der zweite Ball eines Doppelwurfs
    if (Math.abs(d) > 90 || h.hurt > 0 || h.more > 0 || h.jump) return;
    if (h.aim > 0) {
      if ((h.aim -= dt) > 0) return;
      h.aim = 0; h.thrown++; h.threw = 0.7; h.cool = GANG.pause[0] + this.roll() * GANG.pause[1];
      const twice = this.roll() < GANG.double[this.anger]; this.pitch(h, !twice);
      if (twice) h.more = GANG.apart[this.roll() < 0.5 ? 0 : 1]; // knapp: ein Sprung über beide; weit: zweimal springen
    } else if (h.thrown < GANG.throws && left > 1300 && (h.cool -= dt) <= 0 && this.fair) h.aim = GANG.aim - GANG.hasty * this.anger;
  }

  /** Ein Ball fliegt los. last: der letzte dieses Wurfs; nur für ihn gibt es einen Ball zum Zurückwerfen. */
  pitch(h, last) {
    const from = h.lead - 40; if (last && h.more != null) h.threw = 0.7; h.more = null;
    this.balls.push({ from, lead: from, a: 0, x: h.x, y: h.y - 70, v: GANG.speed * (1 + GANG.faster * this.anger), last });
    this.game.emit('gangThrow', { x: h.x, y: h.y - 70 });
  }

  /** Setzt das Fahrzeug auf die Piste; über Lücken und Felsen hüpft es. */
  place() {
    const g = this.game, h = this.here, w = g.world, x = h.x = g.rider.x + h.lead; w.ensure(x + 800);
    let up = 0;
    for (const o of w.gaps) if (x > o.x0 - 90 && x < o.x1 + 90) up = Math.max(up, Math.sin((x - o.x0 + 90) / (o.x1 - o.x0 + 180) * Math.PI) * 95);
    for (const o of w.rocks) if (!o.hit && Math.abs(x - o.x) < 90) up = Math.max(up, Math.cos((x - o.x) / 90 * Math.PI / 2) * 52);
    if (h.jump) up = Math.max(up, Math.sin(Math.min(1, h.jump / 0.62) * Math.PI) * 105);
    const l = g.line(x); h.hop = up; h.y = l.y - up; h.k = l.k;
  }

  stepBalls(dt) {
    const g = this.game, r = g.rider;
    this.balls = this.balls.filter(b => {
      b.lead -= (b.v ?? GANG.speed) * dt; b.a -= 9 * dt;
      const p = clamp(1 - b.lead / b.from, 0, 1), was = b.passed;
      b.x = r.x + b.lead; b.y = g.line(b.x).y - (70 + (GANG.radius - 70) * p + Math.sin(p * Math.PI) * 60);
      if (!was && Math.abs(b.lead) < 30 && r.state !== 'loop') {
        const shield = r.invuln > 0 || !!g.active;
        if (!shield && b.y > r.y - 56 - GANG.radius * 0.6 && b.y < r.y + GANG.radius * 0.8) { this.splat(b); return false; }
      }
      if (!was && b.lead <= -30) { b.passed = true; if (r.state !== 'crash') this.dodge(b); }
      return b.lead > -700;
    });
  }

  dodge(b) {
    const g = this.game; if (!this.here || this.here.fled || !b.last) return;
    const more = this.ammo < GANG.ammo; if (more) this.ammo++;
    g.trickPoints += 30 * g.mult; g.emit('gangDodge', { x: b.x, y: b.y, ammo: this.ammo, first: !this.told }); this.told = true;
  }

  /** Volltreffer: kein Sturz, aber viel Tempo weg. */
  splat(b) {
    const g = this.game, r = g.rider, keep = r.mount ? 0.78 : GANG.slow; g.stats.splats++;
    r.speed = Math.max(200, r.speed * keep); r.vx *= r.state === 'air' ? 0.8 : keep; g.boost = 0; r.invuln = Math.max(r.invuln, 0.5);
    this.ammo = Math.max(0, this.ammo - 1); // der gesammelte Ball ist auch weg
    if (this.here) this.here.threw = 1.2;
    g.emit('gangSplat', { x: b.x, y: b.y });
  }

  /** Ball zurückwerfen. Beim Ausholen kann die Gang nicht ausweichen, sonst wird sie mit jedem Treffer wachsamer. true, wenn geworfen wurde. */
  throw() {
    const g = this.game, r = g.rider;
    if (!this.ready || g.over || r.state === 'crash' || r.state === 'loop') return false;
    const h = this.here, miss = h.aim <= 0 && !(h.hurt > 0) && this.roll() < GANG.wary[this.anger];
    this.ammo--; this.back.push({ miss, t: 0, a: 0, x: r.x, y: r.y - 50, h0: g.line(r.x).y - r.y + 50 });
    g.emit('gangReturn'); return true;
  }

  stepBack(dt) {
    const g = this.game, r = g.rider;
    this.back = this.back.filter(b => {
      const h = this.here; if (!h) return false;
      if (b.miss && b.t > 0.35 && !h.jump && !b.seen) { h.jump = 0.001; b.seen = true; }
      b.t += dt / GANG.fly; b.a += 12 * dt; const p = b.miss ? b.t : Math.min(1, b.t);
      if (p >= 1 && b.miss) { // darunter hindurch und davon
        if (!b.told) { b.told = true; g.emit('gangMiss', { x: h.x, y: h.y }); }
        b.x = r.x + h.lead * p; b.y = g.line(b.x).y - 24; return p < 2.4;
      }
      b.x = r.x + h.lead * p; b.y = g.line(b.x).y - (b.h0 * (1 - p) + (b.miss ? 24 : 45 + h.hop) * p + Math.sin(p * Math.PI) * 70);
      if (p < 1) return true;
      this.hit(h); return false;
    });
  }

  hit(h) {
    const g = this.game;
    h.hits++; h.hurt = 0.7; h.aim = 0; h.more = null; h.threw = 0; h.cool = Math.max(h.cool, 0.6);
    g.emit('gangHit', { x: h.x, y: h.y - 45, hits: h.hits, of: GANG.hits });
    if (h.hits >= GANG.hits) this.bust(h); else g.trick('Volltreffer', 80);
  }

  /** Alles fliegt auseinander: Die drei kugeln über die Piste und bleiben verdattert sitzen. */
  bust(h) {
    const g = this.game, r = g.rider, w = g.world;
    this.dolls = [0, 1, 2].map(i => ({ who: i, x: h.x - 40 + i * 38, y: h.y - 40 - i * 8, vx: r.vx * (1.12 + i * 0.13) + 110, vy: r.vy - 330 - i * 70, a: 0, sit: 0, age: 0 }));
    for (let i = 0; i < 12; i++) w.coins.push({ x: h.x - 120 + i * 26, y: h.y - 80 - Math.sin(i / 11 * Math.PI) * 70, taken: false, pulled: true });
    w.coins.sort((a, b) => a.x - b.x);
    g.stats.gangs++; g.boost = Math.min(4, g.boost + 1.2);
    g.trick(`${this.name} zerlegt`, 400); g.emit('gangBust', { x: h.x, y: h.y, name: this.name });
    this.leave();
  }

  stepDolls(dt) { tumble(this.dolls, this.game, dt); this.dolls = this.dolls.filter(d => d.age < 9 && d.x > this.game.rider.x - 900); }

  /** Rakete des Sprengmeisters oder aus dem Rocket Launcher: Eine genügt. */
  rocket(h) { if (h === this.here) this.bust(h); }

  leave() { this.here = null; this.ammo = 0; this.balls = []; this.back = []; }
}
