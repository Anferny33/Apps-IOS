// Hält das Spiel flüssig: senkt den Aufwand stufenweise, solange es ruckelt. Ohne DOM und three.js.

const SMOOTH = 50;  // Bilder je Sekunde, ab denen nichts zu tun ist
const PATIENCE = 4; // so viele langsame Messungen hintereinander lösen einen Schritt aus
const WORTH = 1.15; // so viel muss die niedrigste Stufe gegenüber dem Anfang bringen

export class Pace {
  /** last: Nummer der niedrigsten Stufe. */
  constructor(last) { this.last = last; this.level = 0; this.first = 0; this.done = false; this.rest(); }

  /** Pause oder Menü: angefangene Zählung verwerfen. */
  rest() { this.slow = []; this.settle = false; }

  /** Eine Messung während der Fahrt. Liefert die neue Stufe, wenn umgestellt werden soll. */
  sample(fps) {
    if (this.done) return null;
    if (this.settle) { this.settle = false; return null; } // die Umstellung selbst ruckelt kurz
    if (fps >= SMOOTH) { this.slow = []; return null; }
    if (this.slow.push(fps) < PATIENCE) return null;
    const mean = this.slow.reduce((a, b) => a + b) / this.slow.length; this.rest();
    if (this.level < this.last) { if (!this.level) this.first = mean; this.settle = true; return ++this.level; }
    this.done = true;
    return mean < this.first * WORTH ? (this.level = 0) : null; // brachte nichts (Stromsparmodus): wieder scharf stellen
  }
}
