// Zeichnet, was es nur in der Schneekugel gibt (Regeln in globus.js). v ist die Ansicht aus render.js.
import * as art from './art.js';
import { TOYS } from './globus.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Kisten, Trommeln, Glocken und die hinteren Hälften der Ringe. front: nur die vorderen Hälften. */
export function toys(v, game, cx, vw, front) {
  const w = game.world, c = v.c, t = v.t; if (!w.toys?.length || !art.images.globus) return; const seen = x => x > cx - 160 && x < cx + vw + 160, tilt = x => Math.atan(w.slopeAt(x));
  for (const o of w.toys) {
    if (o.kind === 'katze') continue; if ((o.x ?? 0) > cx + vw + 200) break;
    if (!front && o.kind === 'box' && seen(o.x)) {
      const q = o.used ? Math.exp(-o.age * 3.2) * Math.sin(o.age * 24) : 0, wait = o.used ? 0 : Math.sin(t * 13) * 0.03;
      v.at(o.x, o.y + 7, () => { c.rotate(wait); art.sprite(c, o.used ? 'box1' : 'box0', 1 - q * 0.12, 1 + q * 0.35); }, tilt(o.x) * 0.9);
      if (!o.used) v.tag(o.x, o.y - 128 + Math.sin(t * 8) * 7, '▼', '#ffe066', 34);
    }
    if (!front && o.kind === 'drum' && seen(o.x)) {
      const age = game.time - (o.hit ?? -9), q = Math.exp(-age * 7) * Math.sin(age * 30 + 1) * 0.22;
      v.at(o.x, o.y + 6, () => art.sprite(c, 'trommel', 1 + q * 0.5, 1 - q), tilt(o.x));
      if (age < 0.5) { const f = age / 0.5; c.globalAlpha = 1 - f; c.strokeStyle = o.good ? '#ffe066' : '#ffffff'; c.lineWidth = 7 * (1 - f) + 1; c.beginPath(); c.ellipse(o.x, o.y - TOYS.drum.top, 40 + f * 110, 12 + f * 30, tilt(o.x), 0, TAU); c.stroke(); c.globalAlpha = 1; }
    }
    if (!o.hung) continue;
    for (const b of o.hung) {
      if (!seen(b.x)) continue; const gone = b.got ? clamp(b.age * 2.4, 0, 1) : 0; if (gone >= 1) continue;
      if (o.kind === 'box') { if (front) continue; c.globalAlpha = (o.used ? 1 : 0.75) * (1 - gone); v.at(b.x, b.y - gone * 50, () => art.sprite(c, 'glocke2', 1 + gone * 0.5), Math.sin(t * (b.got ? 26 : 3) + b.i) * (b.got ? 0.5 : 0.12)); c.globalAlpha = 1; continue; }
      v.at(b.x, b.y, () => { c.scale(0.5 * (1 + gone * 0.4), 1 + gone * 0.4); c.globalAlpha = 1 - gone; c.beginPath(); c.rect(front ? 0 : -130, -130, 130, 260); c.clip(); c.rotate(t * 0.8 + b.i); art.sprite(c, 'zuckerring'); }); c.globalAlpha = 1;
    }
  }
}

/** Ein Geländer der Schneekugel ist eine Spielzeugeisenbahn: Wagen an Wagen, vorn die Lok. Man grindet über die Dächer. */
export function train(v, w, r, cx, vw) {
  const c = v.c, k = (r.y1 - r.y0) / (r.x1 - r.x0), long = r.x1 - r.x0, n = Math.max(2, Math.round(long / 106)), each = long / n, s = each / 166, high = art.cut('wagen0').ay * s; c.save();
  for (let i = 0; i < n; i++) { const x = r.x0 + each * (i + 0.5); if (x < cx - 120 || x > cx + vw + 120) continue; v.at(x, r.y0 + k * (x - r.x0) + high - 3 + Math.sin(v.t * 15 + i * 2) * 0.7, () => art.sprite(c, `wagen${(i + Math.round(r.x0)) % 2}`, s), Math.atan(k)); }
  const x = r.x1 + each * 0.5, y = r.y0 + k * (x - r.x0) + high - 3; if (x > cx - 120 && x < cx + vw + 120) { v.at(x, y + Math.sin(v.t * 15) * 0.7, () => art.sprite(c, 'lok', s), Math.atan(k)); if (v.dt && Math.random() < v.dt * 14) v.add(x + 22, y - 84, -60 - Math.random() * 60, -60 - Math.random() * 50, 1.1, 6 + Math.random() * 8, 'snow', -30); }
  c.restore();
}

/** Die Riesenkatze hinter dem Dorf, in Bildschirmpunkten. */
export function catBehind(v, game) {
  const k = game.toys?.cat; if (!k || !art.images.katze || game.hidden) return; const c = v.c, { w, h } = v, a = k.phase === 'look' ? clamp(k.t / 1.1, 0, 1) : k.phase === 'go' ? 1 - clamp(k.t / 1.3, 0, 1) : 1, e = a * a * (3 - 2 * a), s = h * 1.12 / 420;
  c.save(); c.translate(w * 0.62 + Math.sin(v.t * 1.3) * h * 0.03, h * (1.72 - 0.86 * e)); c.rotate(Math.sin(v.t * 1.7) * 0.04 + (k.phase === 'float' ? Math.sin(v.t * 9) * 0.03 * Math.exp(-k.t) : 0)); art.sprite(c, 'katze', s); c.restore();
}

/** Glaskuppel: gebogene Lichter am Rand, beim Rütteln die Pfote an der Scheibe. Bildschirmpunkte. */
export function dome(v, game) {
  const c = v.c, { w, h } = v, k = game.toys?.cat; c.save(); c.lineCap = 'round';
  for (const [x0, x1, r, a, lw] of [[3.5, 4.15, 0.985, 0.34, 0.016], [3.62, 3.95, 0.95, 0.22, 0.009], [5.4, 5.72, 0.985, 0.24, 0.012], [5.84, 5.9, 0.985, 0.3, 0.012]]) { c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = h * lw; c.beginPath(); c.ellipse(w / 2, h * 0.86, w * 0.56 * r, h * 0.86 * r, 0, x0, x1); c.stroke(); }
  const g = c.createRadialGradient(w / 2, h * 0.7, h * 0.7, w / 2, h * 0.7, w * 0.66); g.addColorStop(0, 'rgba(190,225,255,0)'); g.addColorStop(1, 'rgba(190,225,255,.2)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  if (k && art.images.katze && (k.phase === 'float' && k.t < 1.1 || k.phase === 'look' && k.t > 1.1)) { const u = k.phase === 'look' ? (k.t - 1.1) / (TOYS.katze.look - 1.1) : 1 - clamp((k.t - 0.45) / 0.6, 0, 1); c.translate(w * 0.9, h * (1.62 - 0.6 * clamp(u, 0, 1))); c.rotate(-0.18); c.globalAlpha = 0.96; art.sprite(c, 'pfote', h * 0.62 / 190); }
  c.restore();
}
