// Übersetzt Finger in Lenken, Springen und Drehen. Kein DOM, damit es sich testen lässt.
//   am Boden ziehen   lenkt (der Finger ist ein Steuerknüppel, der mitwandert)
//   am Boden tippen   springt
//   zweiter Finger    springt sofort, Halten dreht
//   neu in der Luft   dreht, solange gehalten wird; wer gleich zieht, lenkt stattdessen
const SLACK = 14;   // so viel darf ein Tippen wackeln
const TAP = 230;    // Millisekunden
const AIM = 40;     // so viele Rechenschritte lang wird aus dem Dreh-Finger noch ein Lenk-Finger

export class Touch {
  constructor(game) { this.game = game; this.steer = null; this.jump = null; this.reach = 62; /* so weit ziehen für vollen Einschlag */ }

  down(id, x, y, t) {
    const g = this.game(), s = g.rider.state, flying = (s === 'air' && !g.skimming) || s === 'crash';
    if (this.jump === null && (flying || this.steer)) { this.jump = { id, x, y, sx: x, sy: y, t, age: 0, tap: true }; g.press(); }
    else if (!this.steer) this.steer = { id, x0: x, x, sx: x, sy: y, t, age: 0, tap: true };
  }

  move(id, x, y) {
    const s = this.steer;
    for (const f of [s, this.jump]) if (f?.id === id && Math.hypot(x - f.sx, y - f.sy) > SLACK) f.tap = false;
    const j = this.jump;
    if (j?.id === id) { j.x = x; if (!j.tap && !s && j.age < AIM && this.game().rider.state !== 'crash') { this.jump = null; this.game().cancel(); this.steer = { ...j, x0: j.sx }; return this.move(id, x, y); } }
    if (s?.id !== id) return;
    s.x = x;
    s.x0 = Math.max(x - this.reach, Math.min(x + this.reach, s.x0)); // wandert mit, damit Gegenlenken sofort wirkt
    this.apply();
  }

  up(id, t) {
    const g = this.game(), s = this.steer;
    if (this.jump?.id === id) { this.jump = null; g.release(); }
    if (s?.id !== id) return;
    this.steer = null; this.apply();
    if (s.tap && (t - s.t < TAP || s.age < TAP * 0.12) && t !== Infinity && !g.holding) { g.press(s.age / 120); g.release(); }
  }

  apply() {
    const s = this.steer, d = s && !s.tap ? s.x - s.x0 : 0;
    this.game().steer = Math.max(-1, Math.min(1, d / this.reach));
  }

  /** Jeden Schritt: Ein Finger, der in der Luft gedreht hat, lenkt nach der Landung weiter. */
  update() {
    const g = this.game(), j = this.jump;
    for (const f of [this.steer, j]) if (f) f.age++; // in Rechenschritten (120 je Sekunde), falls das Gerät ruckelt
    if (!j || this.steer || !['ground', 'grind'].includes(g.rider.state)) return;
    this.jump = null; g.release();
    this.steer = { ...j, x0: j.x };
    this.apply();
  }

  reset() { this.steer = this.jump = null; const g = this.game(); g.steer = 0; g.release(); }
}
