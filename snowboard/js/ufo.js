// Das Ufo: Es fliegt vorneweg und schießt Fangringe. Grüne kommen tief, da springt man; violette kommen hoch, da bleibt man unten.
// Nach drei verfehlten Ringen stürzt es ab, der Außerirdische purzelt heraus, und man fliegt selbst eine Runde damit.
import { calm, tumble } from './gang.js';

export const UFO = { lead: 450, away: 1900, low: 34, high: 128, aim: 0.75, pause: [0.55, 0.5], speed: 540, faster: 60, dodges: 3, shots: 9, radius: 19, coins: 5, lift: 1.25 }; // Flughöhen über der Piste, dann Zeiten und Tempo der Ringe
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Ufo {
  constructor(game, roll) { this.game = game; this.roll = roll; this.here = null; this.rings = []; this.dolls = []; this.met = 0; this.held = null; }
  get now() { return false; }
  get hint() { return ''; }
  get prey() { const h = this.here; return h?.phase === 'hunt' && h.lead < 1100 ? h : null; }

  step(dt) {
    const g = this.game, r = g.rider; tumble(this.dolls, g, dt); this.dolls = this.dolls.filter(d => d.age < 9 && d.x > r.x - 900);
    let h = this.here;
    if (!h) {
      const zone = g.world.ufos?.find(z => !z.done && r.x > z.x0 - 900 && r.x < z.x1 - 5500); if (!zone || !calm(g)) return;
      zone.done = true; h = this.here = { owner: this, zone, phase: 'hunt', lead: 1700, high: 300, want: 200, top: false, aim: 0, cool: 0.5, dodged: 0, shot: 0, shock: 0, t: 0 }; this.place(h); g.emit('ufoAhead', { first: !this.met++ });
    }
    h.t += dt; h.shock = Math.max(0, h.shock - dt); const left = h.zone.x1 - r.x;
    if (h.phase === 'flee') { h.lead += 700 * dt; h.high += 260 * dt; this.place(h); if (h.lead > UFO.away) this.here = null; return; }
    if (h.phase === 'fall') return this.falling(h, dt, left);
    h.lead += clamp((UFO.lead - h.lead) * 2.4, -700, 620) * dt; h.high += (h.want - h.high) * (1 - Math.exp(-dt * 8)); this.place(h); this.stepRings(dt, h); if (h !== this.here || h.phase !== 'hunt') return;
    if (!this.rings.length && !this.held && (left < 1400 || h.shot >= UFO.shots)) { h.phase = 'flee'; g.emit('ufoFlee'); return; }
    if (Math.abs(h.lead - UFO.lead) > 90 || this.held) return;
    if (h.aim > 0) { if ((h.aim -= dt) <= 0) { h.aim = 0; h.shot++; h.cool = UFO.pause[0] + this.roll() * UFO.pause[1]; this.rings.push({ lead: h.lead - 30, top: h.top, a: 0, v: UFO.speed + UFO.faster * h.dodged }); g.emit('ufoShot', { x: h.x, y: h.y }); } }
    else if (h.shot < UFO.shots && left > 1400 && (h.cool -= dt) <= 0 && r.state !== 'crash' && r.x - g.avalanche.x > 420) { h.top = h.shot === 0 ? false : h.shot === 1 ? true : this.roll() < 0.45; h.want = h.top ? UFO.high : UFO.low; h.aim = UFO.aim; }
  }
  place(h) { const g = this.game; h.x = g.rider.x + h.lead; g.world.ensure(h.x + 800); const l = g.line(h.x); h.y = l.y - h.high; h.k = l.k; }

  stepRings(dt, h) {
    const g = this.game, r = g.rider;
    this.rings = this.rings.filter(o => {
      o.lead -= o.v * dt; o.a += dt; o.x = r.x + o.lead; const l = g.line(o.x); o.high = o.top ? UFO.high : UFO.low; o.y = l.y - o.high;
      if (!o.passed && Math.abs(o.lead) < 26 && !['loop', 'roof', 'crash'].includes(r.state) && r.invuln <= 0 && !g.active) { const feet = g.line(r.x).y - r.y; if (feet < o.high + UFO.radius * 0.6 && feet + 56 > o.high - UFO.radius * 0.6) { this.catch(o); return false; } }
      if (!o.passed && o.lead <= -26) { o.passed = true; if (r.state !== 'crash' && r.state !== 'roof') { h.dodged++; g.trickPoints += 40 * g.mult; if (h.dodged >= UFO.dodges) this.down(h); else g.emit('ufoDodge', { left: UFO.dodges - h.dodged }); } }
      return o.lead > -700;
    });
  }
  /** Gefangen: Der Ring hebt einen hoch, das Ufo schüttelt ein paar Münzen heraus und lässt los. */
  catch() { const g = this.game, r = g.rider; this.held = { t: 0, y: g.line(r.x).y - r.y }; r.stunt = null; r.next = null; r.done = []; g.boost = 0; g.board2(this); const lost = Math.min(UFO.coins, g.stats.coins); g.stats.coins -= lost; if (g.double) g.counted = g.stats.coins; g.emit('ufoCatch', { lost }); }
  ride(dt) {
    const g = this.game, r = g.rider, h = this.held; if (!h) return g.leave2({ vx: 400, vy: 0 });
    h.t += dt; const p = Math.min(1, h.t / UFO.lift); r.x += 380 * dt; const l = g.line(r.x); r.y = l.y - (h.y + (150 - h.y) * Math.sin(p * Math.PI / 2)); r.vx = 380; r.vy = l.k * 380; r.speed = 380; r.angle = Math.sin(h.t * 11) * 0.35; r.invuln = Math.max(r.invuln, 0.4);
    if (p >= 1) { this.held = null; g.leave2({ vx: 400, vy: l.k * 400 }); }
  }
  push() {}
  rocket(h) { if (h === this.here && h.phase === 'hunt') this.down(h); }

  down(h) {
    const g = this.game, r = g.rider; h.phase = 'fall'; h.t = 0; this.rings = this.rings.filter(o => o.passed);
    this.dolls = [{ who: 0, x: h.x + 20, y: h.y - 40, vx: r.vx * 1.2 + 240, vy: h.k * r.vx - 470, a: 0, sit: 0, age: 0 }]; g.stats.ufos++; g.trick('Ufo erwischt', 400); g.emit('ufoDown', { x: h.x, y: h.y });
  }
  /** Das leere Ufo sinkt und wartet, bis man es berührt. */
  falling(h, dt, left) {
    const g = this.game, r = g.rider, free = ['ground', 'air'].includes(r.state) && !r.floor && r.mount !== 'racer' && g.active?.kind !== 'schirm';
    h.lead = Math.max(free ? -20 : 260, h.lead - 300 * dt); h.high += (78 - h.high) * (1 - Math.exp(-dt * 3)); this.place(h);
    if (free && h.lead < 40) { this.here = null; const from = r.mount; r.mount = 'glider'; r.herd = false; r.belly = 0; r.saucer = true; r.y = Math.min(r.y, g.line(r.x).y - 40); g.board(); g.stats.flights++; g.emit('mount', { kind: 'glider', from, saucer: true }); }
    else if (left < 200) { h.phase = 'flee'; }
  }
}
