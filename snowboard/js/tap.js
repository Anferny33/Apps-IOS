// Antippen von Knöpfen: Der Browser verwirft einen Tipp schon, wenn der Finger wenige Millimeter
// verrutscht. Hier zählt er, solange der Finger auf dem Knopf bleibt und keine Reihe gewischt wurde.

const SLIP = 26;    // so weit darf der Finger in einer wischbaren Reihe verrutschen
const EDGE = 14;    // so weit darf er sonst über den Knopfrand hinaus
const SCROLL = 10;  // ab hier war es ein Wischen
const NEAR = 8;     // knapp daneben zählt noch

/** Gilt die Berührung als Tipp? dx, dy: Weg des Fingers; out: Abstand zum Knopfrand; scrolled: Weg der Reihe */
export const isTap = ({ dx, dy, out, scrolled, list }) =>
  scrolled < SCROLL && out <= EDGE && (!list || Math.hypot(dx, dy) <= SLIP);

const outside = (r, x, y) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
const buttonAt = (x, y) => document.elementFromPoint(x, y)?.closest('button') ?? null;
const near = (x, y) => {
  for (const [a, b] of [[0, 0], [0, -NEAR], [0, NEAR], [-NEAR, 0], [NEAR, 0]]) { const hit = buttonAt(x + a, y + b); if (hit) return hit; }
  return null;
};

/** skip(button): Knöpfe, die ihre Berührung selbst behandeln. loose(): darf knapp daneben zählen? */
export function installTaps({ skip = () => false, loose = () => true } = {}) {
  let rolled = { at: -1e9, by: 0 }; const last = new WeakMap();
  document.addEventListener('scroll', e => {
    const el = e.target, x = el.scrollLeft ?? 0, y = el.scrollTop ?? 0, p = last.get(el) ?? { x, y };
    rolled = { at: performance.now(), by: Math.abs(x - p.x) + Math.abs(y - p.y) }; last.set(el, { x, y });
  }, { capture: true, passive: true });

  document.addEventListener('touchstart', e => {
    const t = e.changedTouches[0], target = e.target, x = t.clientX, y = t.clientY;
    const btn = target.closest?.('button') ?? (loose() ? near(x, y) : null);
    if (!btn || btn.disabled || skip(btn)) return;
    // Eine Berührung, die eine rollende Reihe anhält, ist kein Tipp
    if (performance.now() - rolled.at < 80 && rolled.by >= 3) return;
    const list = btn.closest('.boards, .tiles, .card'), pos = () => list ? list.scrollLeft + list.scrollTop : 0, was = pos();
    const rect = btn.getBoundingClientRect();
    const verdict = p => isTap({ dx: p.clientX - x, dy: p.clientY - y, out: outside(rect, p.clientX, p.clientY), scrolled: Math.abs(pos() - was), list: !!list });
    const mine = ev => [...ev.changedTouches].find(c => c.identifier === t.identifier);
    btn.classList.add('down');
    const move = ev => { const p = mine(ev); if (p) btn.classList.toggle('down', verdict(p)); };
    const done = () => { btn.classList.remove('down'); target.removeEventListener('touchmove', move); target.removeEventListener('touchend', end); target.removeEventListener('touchcancel', cancel); };
    const cancel = ev => { if (mine(ev)) done(); };
    const end = ev => {
      const p = mine(ev); if (!p) return;
      done();
      if (ev.cancelable) ev.preventDefault(); // sonst löst der Browser denselben Tipp noch einmal aus
      if (!verdict(p)) return;
      // Wurde die Seite währenddessen neu aufgebaut, gilt der Knopf, der jetzt dort liegt
      const hit = btn.isConnected ? btn : buttonAt(x, y);
      hit?.click();
    };
    // Am berührten Element selbst: So kommt das Ende auch an, wenn es inzwischen ersetzt wurde
    target.addEventListener('touchmove', move, { passive: true }); target.addEventListener('touchend', end, { passive: false }); target.addEventListener('touchcancel', cancel);
  }, { passive: true });
}
