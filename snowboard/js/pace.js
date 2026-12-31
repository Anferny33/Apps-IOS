// Gleichmäßiger Takt: Browser melden die Zeit zwischen zwei Bildern ungenau (das iPhone auf ganze Millisekunden).
// Rechnet man damit, bewegt sich das Spiel mal um einen, mal um drei Schritte je Bild und ruckelt, je schneller, desto mehr.
export const STEP_TIME = 1 / 120;
const KEEP = 60, SLOW = 90;

export class Pace {
  constructor() { this.seen = []; this.debt = 0; this.count = this.missed = 0; }

  /** ms: gemeldete Zeit seit dem letzten Bild. Ergebnis: { dt, n, h } = Sekunden, Anzahl und Länge der Spielschritte. */
  next(ms) {
    if (!(ms > 0)) return { dt: 0, n: 0, h: 0 };
    if (ms > 250) { this.debt = 0; ms = 50; } // das Spiel lag im Hintergrund
    else { this.seen.push(ms); if (this.seen.length > KEEP) this.seen.shift(); }
    // Bildabstand des Geräts: die kurzen Abstände mitteln, ausgelassene Bilder zählen nicht mit
    const low = [...this.seen].sort((a, b) => a - b)[Math.floor(this.seen.length * 0.1)] ?? ms;
    const near = this.seen.filter(v => v >= low * 0.7 && v <= low * 1.4), unit = near.reduce((a, b) => a + b, 0) / near.length || ms;
    const frames = Math.max(1, Math.round(ms / unit));
    this.count++; if (frames > 1) this.missed++;
    let time = frames * unit; this.debt += ms - time;
    const back = this.debt * 0.02; this.debt -= back; time += back; // Rest unmerklich nachholen
    const dt = Math.min(0.05, time / 1000), n = Math.max(1, Math.ceil(dt / STEP_TIME - 0.25));
    return { dt, n, h: dt / n };
  }

  /** Lässt das Gerät ständig Bilder aus? Danach beginnt die Zählung neu. */
  struggles() {
    if (this.count < SLOW) return false;
    const yes = this.missed > this.count * 0.25; this.count = this.missed = 0; return yes;
  }
}
