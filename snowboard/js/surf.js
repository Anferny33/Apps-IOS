// Lawinen-Surfen: Ist die Lawine ganz dicht dran, zählt der nächste Tipp als Satz auf ihren Kamm, egal ob am Boden, in der Luft oder nach einem Sturz.
// Damit genug Zeit bleibt, rollt sie ein paar Sekunden lang dicht hinter ihm her, statt ihn gleich zu begraben oder zurückzufallen.
// Oben hebt und senkt sich die Welle; wer tippt, wenn sie ihn hebt, macht einen Salto. Am Ende wirft sie den Fahrer weit nach vorn.
export const SURF = { near: 430, wide: 640, grace: 3.2, keep: 250, time: 7.5, up: 0.7, speed: 690, back: 215, high: 190, swell: 30, wave: 1.25, lift: 0.1, flip: 0.62, hop: 95, coins: 4, rest: 45, lead: 1250 };
const TAU = Math.PI * 2;

export class Surf {
  constructor(game, demo = false) { this.game = game; this.demo = demo; this.here = null; this.wait = 0; this.held = 0; }
  get hint() { return 'Tippen, wenn die Welle dich hebt!'; }
  /** Dicht genug, um aufzuspringen? */
  get open() {
    const g = this.game, r = g.rider, d = r.x - g.avalanche.x;
    return !this.here && !g.over && !g.active && g.time > this.wait && d > 30 && d < (this.held > 0 ? SURF.wide : SURF.near) && ['ground', 'air', 'crash', 'grind'].includes(r.state) && !g.hidden && !g.above && !r.plunge && !r.floor && !['glider', 'racer'].includes(r.mount) && !g.floating && !g.raupe?.here && !g.world.gapAt(r.x);
  }
  rise(h) { return Math.sin(h.t / SURF.wave * TAU); }
  get now() { const h = this.here; return h?.phase === 'ride' && !(h.flip > 0) && h.wave !== h.used && this.rise(h) > SURF.lift; }

  step(dt) {
    const g = this.game; if (this.held > 0 && (this.held -= dt) <= 0) this.wait = Math.max(this.wait, g.time + 6); // verpasst: kurze Pause, dann die nächste Gelegenheit
    if (this.demo && g.time > 5 && g.rider.state === 'ground') { this.demo = false; g.avalanche.x = Math.max(g.avalanche.x, g.rider.x - SURF.near + 5); } // Entwickler-Modus: gleich am Anfang ausprobieren
    if (this.open && !(this.held > 0)) { this.held = SURF.grace; g.emit('surfNear'); }
  }
  /** Tempo der Lawine, solange man aufspringen kann: Sie bleibt dicht dran. */
  pace(speed) { const g = this.game, r = g.rider, d = r.x - g.avalanche.x; return this.held > 0 && this.open ? Math.max(0, r.vx + (d - SURF.keep) * 1.5) : speed; }

  /** Der Sprung nach oben. */
  take() {
    const g = this.game, r = g.rider;
    this.held = 0; if (r.stunt) r.stunt = null; r.next = null; r.done = [];
    if (r.mount) { g.emit('dismount', { kind: r.mount, by: 'surf' }); r.mount = null; r.herd = false; r.belly = 0; g.taxi?.clear(); }
    this.here = { x: g.avalanche.x, phase: 'up', t: 0, from: { dx: r.x - g.avalanche.x, dy: g.line(r.x).y - r.y }, flip: 0, good: 0, wave: 0, used: -1 }; g.board2(this); g.emit('surfOn');
  }

  ride(dt) {
    const g = this.game, r = g.rider, h = this.here, a = g.avalanche, px = r.x, py = r.y; h.t += dt; h.flip = Math.max(0, h.flip - dt);
    a.speed = SURF.speed; a.x = h.x += SURF.speed * dt; // eigener Stand: Kanone und Superkräfte schieben die Lawine jetzt nicht unter ihm weg
    g.world.ensure(a.x + 2400);
    for (const o of g.world.rocks) { if (o.x > a.x) break; o.hit = true; } for (const o of g.world.gaps) if (o.x1 < a.x) o.counted = true; // die Lawine rollt über alles hinweg
    const p = h.phase === 'up' ? Math.min(1, h.t / SURF.up) : 1, s = p * p * (3 - 2 * p), dx = h.from.dx + (-SURF.back - h.from.dx) * s;
    r.x = a.x + dx; const l = g.line(r.x), wave = h.phase === 'ride' ? this.rise(h) * SURF.swell : 0, f = h.flip > 0 ? 1 - h.flip / SURF.flip : 0;
    const high = h.from.dy + (SURF.high - h.from.dy) * s + Math.sin(p * Math.PI) * 70 * (p < 1) + wave + Math.sin(f * Math.PI) * SURF.hop, want = l.y - high;
    r.y = h.phase === 'up' || h.fresh ? want : r.y + (want - r.y) * (1 - Math.exp(-dt * 14)); h.fresh = false;
    r.angle = f ? Math.atan(l.k) * 0.6 - f * TAU : Math.atan(l.k) * 0.6 - (h.phase === 'ride' ? Math.cos(h.t / SURF.wave * TAU) * 0.2 : (1 - p) * 0.5);
    r.vx = (r.x - px) / dt; r.vy = (r.y - py) / dt; r.speed = SURF.speed; r.invuln = Math.max(r.invuln, 0.3);
    if (h.phase === 'up') { if (p >= 1) { h.phase = 'ride'; h.t = 0; h.fresh = true; } return; }
    h.wave = Math.floor(h.t / SURF.wave); if (h.t > SURF.time && !h.flip) this.end();
  }

  push() {
    const g = this.game, h = this.here; if (h.phase !== 'ride' || h.flip > 0) return;
    if (!this.now) { if (h.wave !== h.used) g.emit('surfMiss'); return; }
    h.used = h.wave; h.good++; h.flip = SURF.flip; g.stats.flips++; g.stats.coins += SURF.coins; g.trickPoints += 60 * g.mult; g.emit('surfFlip', { n: h.good, coins: SURF.coins, points: 60 * g.mult });
  }

  end() {
    const g = this.game, r = g.rider, n = this.here.good, k = g.line(r.x).k, vx = 900; this.here = null; this.wait = g.time + SURF.rest;
    g.leave2({ vx, vy: k * vx - 620 }); g.avalanche.x = r.x - SURF.lead; g.slack = Math.max(g.slack, 1800); g.safeUntil = Math.max(g.safeUntil, g.time + 2.5); r.invuln = Math.max(r.invuln, 2);
    for (let i = 1; i <= 14; i++) { const t = 0.1 + i * 0.08; g.world.coins.push({ x: r.x + vx * t, y: r.y - 26 + r.vy * t + g.gravity * t * t / 2, taken: false }); } g.world.coins.sort((a, b) => a.x - b.x);
    g.stats.surfs++; g.boost = Math.min(4, g.boost + 1.4); g.trick('Lawinen-Surfer', 250 + 60 * n); g.emit('surfDone', { n });
  }
}
