// Übersetzt Finger in Lenken, Springen und Drehen. Kein DOM, damit es sich testen lässt.
//   am Boden ziehen   verschiebt die Stelle auf der Piste, zu der gefahren wird; stillhalten hält die Spur
//   tippen            springt; hochwischen ebenso, dann bleibt der Finger am Lenken
//   zweiter Finger    springt sofort, Halten dreht
//   neu in der Luft   dreht, solange gehalten wird; wer gleich zieht, lenkt stattdessen
//   im Glider         jeder Finger steigt, solange er liegt, und lenkt dabei
const SLACK = 14;   // so viel darf ein Dreh-Finger wackeln, bevor er lenkt
const START = 8;    // ab hier lenkt ein neuer Finger; als Tippen gilt er trotzdem bis
const WOBBLE = 20;
const SWIPE = 32;   // so weit nach oben gewischt springt,
const FLICK = 20;   // und zwar innerhalb so vieler Rechenschritte
const TAP = 230;    // Millisekunden
const AIM = 40;     // so viele Rechenschritte lang wird aus dem Dreh-Finger noch ein Lenk-Finger

export class Touch {
  constructor(game) { this.game = game; this.steer = null; this.jump = null; this.scale = 3; /* Einheiten auf der Piste je Punkt auf dem Bildschirm */ }

  get gliding() { return this.game().rider.mount === 'glider'; }

  down(id, x, y, t) {
    const g = this.game(), s = g.rider.state, flying = !this.gliding && ((s === 'air' && !g.skimming) || s === 'crash');
    if (this.jump === null && (flying || this.steer)) { this.jump = { id, x, y, sx: x, sy: y, t, age: 0, tap: true }; g.press(); }
    else if (!this.steer) this.steer = { id, x, sx: x, sy: y, t, age: 0, tap: true, far: 0, path: [{ x, y, age: 0 }] };
  }

  move(id, x, y) {
    const s = this.steer, j = this.jump, g = this.game();
    if (j?.id === id) {
      if (Math.hypot(x - j.sx, y - j.sy) > SLACK) j.tap = false;
      if (!j.tap && !s && j.age < AIM && g.rider.state !== 'crash') { this.jump = null; g.cancel(); this.hold(j); return this.move(id, x, y); }
      if (!j.tap) { j.x = x; j.y = y; }
    }
    if (s?.id !== id) return;
    s.far = Math.max(s.far, Math.hypot(x - s.sx, y - s.sy)); if (s.far > START) s.tap = false;
    if (!s.tap) { g.drag((x - s.x) * this.scale); s.x = x; }
    s.y = y; s.path.push({ x, y, age: s.age });
    while (s.path[1] && s.path[1].age < s.age - FLICK) s.path.shift(); // der letzte ältere Punkt zeigt, wo der Finger vorher ruhte
    const low = s.path.reduce((a, b) => b.y >= a.y ? b : a), up = low.y - y;
    if (!this.gliding && up > SWIPE && up > Math.abs(x - low.x) * 1.3 && !g.holding) { g.press((s.age - Math.max(low.age, s.age - FLICK)) / 120); g.release(); s.path = [{ x, y, age: s.age }]; s.far = Infinity; }
  }

  /** Aus einem Dreh-Finger wird ein Lenk-Finger. */
  hold(j) { this.steer = { ...j, far: j.tap ? 0 : Infinity, path: [{ x: j.x, y: j.y, age: j.age }] }; }

  up(id, t) {
    const g = this.game(), s = this.steer, glide = this.gliding;
    if (this.jump?.id === id) { this.jump = null; g.release(); }
    if (s?.id !== id) return;
    this.steer = null; g.settle();
    if (!glide && s.far < WOBBLE && (t - s.t < TAP || s.age < TAP * 0.12) && t !== Infinity && !g.holding) { g.press(s.age / 120); g.release(); }
  }

  /** Jeden Schritt: Ein Finger, der in der Luft gedreht hat, lenkt nach der Landung weiter. */
  update() {
    const g = this.game(), j = this.jump;
    for (const f of [this.steer, j]) if (f) f.age++; // in Rechenschritten (120 je Sekunde), falls das Gerät ruckelt
    if (this.gliding) { // steigen, solange ein Finger liegt; auch der, der schon vorher gelenkt hat
      if (j && !this.steer) { this.jump = null; this.hold(j); this.steer.far = Infinity; this.steer.tap = false; }
      if (this.steer) { this.rising = true; if (!g.holding) g.press(); } else if (this.rising) { this.rising = false; g.release(); }
      return;
    }
    this.rising = false;
    if (!j || this.steer || !['ground', 'grind'].includes(g.rider.state)) return;
    this.jump = null; g.release();
    this.hold(j);
  }

  reset() { this.steer = this.jump = null; const g = this.game(); g.steer = 0; g.target = null; g.release(); }
}
