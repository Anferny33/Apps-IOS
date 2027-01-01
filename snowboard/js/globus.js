// Was es nur in der Schneekugel gibt: Schachtelteufel mit Glockenspiel, Trommeln, Zuckerringe und die Riesenkatze, die an der Kugel rüttelt, bis alles schwebt.
// world.js stellt die Dinge auf die Strecke (toys), hier steht, was sie mit dem Fahrer machen.
export const TOYS = {
  box: { vx: 640, lift: 1330, bells: 11, every: 0.2, first: 0.16, reach: 62 },      // Schachtelteufel: Tempo und Schwung; die Glocken hängen genau auf der Flugbahn
  drum: { top: 74, half: 66, fast: 560, slow: 430, last: 820, tap: 0.26 },           // Trommeln: Höhe des Fells; gut getippt fliegt man langsamer und dafür höher, bis zur nächsten
  ramp: { vx: 680, lift: 760, rings: [0.5, 1.05, 1.6], reach: 92 },                  // Schanze mit Zuckerringen: Sekunden nach dem Absprung
  katze: { look: 1.5, float: 6, gravity: 0.34, sink: 110, lift: 620, push: 330, top: 620 }, // Katze: schaut erst, rüttelt dann; so lange schwebt alles; jeder Tipp stößt nach oben
  ahead: 2300,
};
/** „Jingle Bells“, erste Zeile des Refrains, in Halbtönen über C. */
export const TUNE = [4, 4, 4, 4, 4, 4, 4, 7, 0, 2, 4];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Toys {
  constructor(game) { this.game = game; this.cat = null; this.left = 0; }
  /** Schwebt gerade alles? */
  get floating() { return this.left > 0; }
  get free() { const g = this.game, r = g.rider; return ['ground', 'air', 'grind'].includes(r.state) && !['glider', 'racer'].includes(r.mount) && !g.floating && !r.plunge && !r.ghost && !r.loop && !g.ort?.here && !g.drawing && g.active?.kind !== 'bahn'; }

  /** Flugbahn wie in game.js: Punkte alle 1/60 Sekunde ab einem Absprung, bis `end` (x, y, t) true liefert. */
  path(x, y, vx, vy, end) {
    const g = this.game, w = g.world, G = 1300 * g.feel.air, dt = 1 / 120; let t = 0;
    for (; t < 6; t += dt) { const k = w.slopeAt(x), along = clamp(k, 0.2, 1.4) * vx, max = along + 480; vy = vy > max ? Math.max(max, vy - 1800 * dt) : Math.min(max, vy + G * (vy > along ? 0.7 : 1) * dt); x += vx * dt; y += vy * dt; if (end(x, y, t + dt)) break; } return { x, y, t, vy };
  }
  /** Schwung nach oben, mit dem man bei diesem Tempo genau auf der nächsten Trommel landet. */
  aim(x, y, vx, to) { let lo = 200, hi = 1500; for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2, p = this.path(x, y, vx, -mid + this.game.world.slopeAt(x) * vx, q => q >= to.x); if (p.y < to.y - TOYS.drum.top) hi = mid; else lo = mid; } return (lo + hi) / 2; }

  /** Hängt Glocken und Ringe auf die Bahn, sobald die Strecke dahinter steht. */
  hang(o) {
    const g = this.game, k = g.world.slopeAt(o.x), box = o.kind === 'box', T = box ? TOYS.box : TOYS.ramp, times = box ? TUNE.map((_, i) => T.first + i * T.every) : T.rings; g.world.ensure(o.x + 3200); o.hung = []; let n = 0;
    this.path(o.x, o.y, T.vx, k * T.vx - T.lift, (x, y, t) => { if (t >= times[n]) o.hung.push({ x, y: y - 28, got: false, i: n++, age: 0 }); return n >= times.length; });
  }

  step(dt, from) {
    const g = this.game, r = g.rider, w = g.world; if (this.cat) this.stepCat(dt); if (!w.toys) return;
    for (const o of w.toys) {
      if ((o.x0 ?? o.x) > r.x + TOYS.ahead) break; if (o.age != null) o.age += dt;
      if (o.kind === 'katze') { if (!o.done && r.x > o.x0 && r.x < o.x1 - 3400 && !this.cat && this.free) { o.done = true; this.cat = { t: 0, phase: 'look', x1: o.x1 }; g.emit('katze'); } continue; }
      if (o.kind === 'box' || o.kind === 'ramp') {
        if (!o.hung) this.hang(o);
        if (!o.used && o.x > from && o.x <= r.x && this.free && r.y > o.y - 120) this.launch(o);
        if (o.used) this.collect(o, dt); continue;
      }
      if (o.kind === 'drum' && !(o.hit > g.time - 0.3) && Math.abs(r.x - o.x) < TOYS.drum.half && r.y > o.y - TOYS.drum.top && (r.state === 'ground' || r.vy > 0) && this.free) this.bounce(o);
    }
  }

  /** Tipp kurz vor einer Trommel: zählt für den Takt, statt vorher abzuspringen. true, wenn der Tipp damit verbraucht ist. */
  beat() {
    const g = this.game, r = g.rider; if (!this.free || (r.state === 'air' && r.vy < 0)) return false; const o = g.world.toys?.find(o => o.kind === 'drum' && !o.hit && o.x > r.x - TOYS.drum.half && o.x - r.x < 170); if (!o || g.line(r.x).y - r.y > 260) return false;
    this.tapped = g.time; g.holding = false; return true;
  }

  up(vx, vy) { const g = this.game, r = g.rider; if (r.state === 'grind') g.endGrind(); if (r.flips) { g.scoreFlips(r.flips, false); r.flips = 0; } g.settle(); g.takeOff(); Object.assign(r, { vx, vy, speed: vx, jumped: true, floor: null, airTime: 0, rot: 0, spin: 0, angle: Math.atan(g.world.slopeAt(r.x)) * 0.6, puffs: 0 }); g.armed = false; g.safeUntil = Math.max(g.safeUntil, g.time + 2.5); }

  launch(o) {
    const g = this.game, r = g.rider, T = TOYS[o.kind]; o.used = true; o.age = 0; r.x = o.x; r.y = o.y; if (r.stunt) { r.stunt = null; r.next = null; }
    this.up(T.vx, g.world.slopeAt(o.x) * T.vx - T.lift); r.invuln = Math.max(r.invuln, 1); g.boost = Math.min(4, g.boost + 0.6);
    if (o.kind === 'box') { g.stats.geysers++; g.emit('teufel', { x: o.x, y: o.y }); } else g.emit('rampe', { x: o.x, y: o.y });
  }

  collect(o, dt) {
    const g = this.game, r = g.rider, box = o.kind === 'box';
    for (const b of o.hung) {
      if (b.got) { b.age += dt; continue; } if (b.x < r.x - 160) continue;
      if (Math.hypot(b.x - r.x, b.y - r.y + 28) > TOYS[o.kind].reach) continue;
      b.got = true; o.n = (o.n ?? 0) + 1;
      if (box) { g.stats.coins++; g.emit('glocke', { x: b.x, y: b.y, note: TUNE[b.i], n: o.n }); }
      else { const trick = !!r.stunt || Math.abs(r.spin) > 4, coins = trick ? 6 : 3; g.stats.coins += coins; g.boost = Math.min(4, g.boost + 0.5); g.trickPoints += (trick ? 150 : 60) * g.mult; g.emit('ring', { x: b.x, y: b.y, n: o.n, trick, coins }); }
    }
    if (!o.paid && o.n === o.hung.length) { o.paid = true; g.stats.coins += 8; g.trick(box ? 'Glockenspiel' : 'Ringflieger', box ? 300 : 250); g.emit(box ? 'glockenAlle' : 'ringAlle', { coins: 8 }); }
  }

  bounce(o) {
    const g = this.game, r = g.rider, D = TOYS.drum, good = g.time - (this.tapped ?? -9) < D.tap, next = g.world.toys.find(q => q.kind === 'drum' && q.row === o.row && q.i === o.i + 1); o.hit = g.time; r.y = Math.min(r.y, o.y - D.top);
    o.good = good; const vx = next ? good ? D.slow : D.fast : 660, chain = o.i ? g.world.toys.filter(q => q.row === o.row && q.i < o.i && q.hit).length + 1 : 1;
    this.up(vx, g.world.slopeAt(r.x) * vx - (next ? this.aim(r.x, r.y, vx, next) : good ? D.last + 260 : D.last)); r.invuln = Math.max(r.invuln, 0.6);
    const coins = good ? 4 : 1; g.stats.coins += coins; if (good) { g.mult = Math.min(10, g.mult + 1); g.stats.maxMult = Math.max(g.stats.maxMult, g.mult); g.comboTime = g.comboMax = Math.max(g.comboTime, 5); }
    g.emit('trommel', { x: o.x, y: o.y - D.top, good, coins, i: o.i }); if (!next && chain === o.of) { g.trick('Trommelwirbel', 250); g.boost = Math.min(4, g.boost + 1); }
  }

  stepCat(dt) {
    const g = this.game, r = g.rider, c = this.cat, K = TOYS.katze; c.t += dt;
    if (c.phase === 'look' && c.t > K.look) {
      c.phase = 'float'; c.t = 0; this.left = K.float; g.stats.shakes++; g.emit('schuetteln');
      if (this.free) { const vx = Math.max(r.vx, 560); this.up(vx, g.world.slopeAt(r.x) * vx - K.lift); }
      g.world.ensure(r.x + 4600); for (let x = r.x + 380, i = 0; i < 46; x += 74, i++) { const y = g.world.groundAt(x); if (y != null) g.world.coins.push({ x, y: y - 330 - 170 * Math.sin(i * 0.33) - (i % 2) * 34, taken: false }); } g.world.coins.sort((a, b) => a.x - b.x);
    }
    if (c.phase === 'float') {
      for (const o of g.world.coins) { if (o.x > r.x + 190) break; if (!o.taken && o.x > r.x - 120 && Math.hypot(o.x - r.x, o.y - r.y + 28) < 185) o.pulled = true; }
      this.left = Math.max(0, this.left - dt); r.invuln = Math.max(r.invuln, 0.2); if (r.state === 'air' && !r.mount) { r.vx = Math.max(r.vx, Math.min(620, r.vx + 300 * dt)); r.speed = r.vx; }
      if (!this.left) { c.phase = 'go'; c.t = 0; g.safeUntil = Math.max(g.safeUntil, g.time + 3); r.invuln = Math.max(r.invuln, 1.5); g.trick('Schwerelos', 250); g.emit('landen'); }
    } else if (c.phase === 'go' && c.t > 1.6) this.cat = null;
  }

  /** Tippen, während alles schwebt: ein Stups nach oben, nahe der Decke immer schwächer. true, wenn der Tipp damit verbraucht ist. */
  push() {
    const g = this.game, r = g.rider, K = TOYS.katze; if (!this.floating || r.state !== 'air' || r.mount === 'glider' || r.plunge || g.floating) return false;
    const l = g.line(r.x), room = clamp((K.top - (l.y - r.y)) / 260, 0.1, 1); r.vy = Math.min(r.vy, l.k * r.vx - K.push * room); g.emit('stups'); return true;
  }
}
