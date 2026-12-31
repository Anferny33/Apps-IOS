// Gemalte Figuren und Gegenstände aus dem Bildbogen. Ursprung ist jeweils der Bodenkontakt, y nach oben ist negativ.
import { ATLAS } from './atlas.js';

const TAU = Math.PI * 2;
const INK = '#3a2130';

export function hash(n) { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }

/** Bilder laden; schlägt fehl, wenn eines fehlt. */
export const images = {};
export async function loadArt() {
  await Promise.all(['sprites', 'far', 'forest', 'snow'].map(async n => {
    const im = new Image();
    im.src = new URL(`../assets/${n}.webp`, import.meta.url).href;
    await im.decode();
    images[n] = im;
  }));
}

/** Ein Bild aus dem Bogen, Größe in Spieleinheiten. */
export function sprite(c, name, sx = 1, sy = sx) {
  const s = ATLAS[name], kx = sx / s.u, ky = sy / s.u;
  c.drawImage(images.sprites, s.x, s.y, s.w, s.h, -s.ax * sx, -s.ay * sy, s.w * kx, s.h * ky);
}

/** Weicher Schatten auf dem Schnee. */
export function shadow(c, x, y, rx, a = 0.22) {
  c.fillStyle = `rgba(62,98,160,${a})`;
  c.beginPath(); c.ellipse(x, y, rx, Math.max(2, rx * 0.13), 0, 0, TAU); c.fill();
}

// ---- Landschaft ----

export function pine(c, size, seed) {
  const s = size * (0.8 + hash(seed + 5) * 0.16);
  shadow(c, -10 * s, 1, 34 * s);
  sprite(c, `pine${Math.floor(hash(seed) * 3)}`, hash(seed + 9) > 0.5 ? s : -s, s);
}
export function cabin(c) { shadow(c, -8, 2, 66); sprite(c, 'cabin'); }
export function snowman(c) { shadow(c, -5, 0, 20); sprite(c, 'snowman'); }
export function fence(c) { sprite(c, 'fence'); }
export function warning(c) { shadow(c, -4, 1, 13); sprite(c, 'warning'); }
export function rock(c, s, seed) { shadow(c, -3, 1, 32 * s, 0.3); sprite(c, hash(seed) > 0.5 ? 'rock0' : 'rock1', s * 1.05); }

export function coin(c, t) {
  const w = Math.cos(t), k = Math.max(0.14, Math.abs(w)), d = (1 - k) * 2.6 * (Math.sin(t) * w > 0 ? 1 : -1);
  c.fillStyle = '#b86f12'; c.beginPath(); c.ellipse(d, 0, 12.6 * k + 0.8, 12.8, 0, 0, TAU); c.fill();
  sprite(c, 'coin', k, 1);
}

// ---- Fahrer ----

/** Board in Dreiviertelansicht, damit beide Stiefel auf dem Deck stehen. */
export function board(c, colors) {
  const deck = (dy, grow) => {
    c.beginPath(); c.moveTo(-39 - grow, -10 + dy);
    c.bezierCurveTo(-38, -14 + dy - grow, -30, -10 + dy - grow, -24, -8 + dy - grow);
    c.lineTo(26, -5.5 + dy - grow); c.bezierCurveTo(33, -6 + dy - grow, 39, -10 + dy - grow, 41 + grow, -7 + dy);
    c.bezierCurveTo(41, -2 + dy + grow, 33, 1.5 + dy + grow, 25, 1.5 + dy + grow);
    c.lineTo(-22, -1 + dy + grow); c.bezierCurveTo(-31, -1.5 + dy + grow, -39, -6 + dy + grow, -39 - grow, -10 + dy);
    c.closePath();
  };
  c.fillStyle = INK; deck(0.7, 1.3); c.fill();
  c.save(); deck(0, 0); c.clip();
  const g = c.createLinearGradient(0, -13, 0, 3);
  g.addColorStop(0, colors[0]); g.addColorStop(1, colors[0]);
  c.fillStyle = g; c.fillRect(-45, -16, 92, 20);
  c.fillStyle = colors[1];
  for (const x of [-30, 25]) { c.beginPath(); c.moveTo(x, -16); c.lineTo(x + 7, -16); c.lineTo(x + 2, 5); c.lineTo(x - 5, 5); c.fill(); }
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-37, -10.5); c.quadraticCurveTo(-28, -8, -20, -7); c.lineTo(27, -4.4); c.quadraticCurveTo(34, -5, 39, -7.5); c.stroke();
  c.strokeStyle = 'rgba(40,10,40,.28)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-34, -4); c.lineTo(-20, -0.6); c.lineTo(26, 1.8); c.lineTo(38, -3); c.stroke();
  c.restore();
}

// Wie das Bild je Haltung auf dem Board sitzt: Drehung, Versatz
const STAND = { ride: [-0.13, -1, -4], air: [0, 0, -4], grab: [0.02, -2, -4] };

/**
 * pose: name 'ride' | 'air' | 'grab' | 'sit', lean (Neigung), squash 0..1 (gestaucht), board (Farben)
 * Gibt den Hals zurück, dort beginnt der Schal.
 */
export function rider(c, { name = 'ride', lean = 0, squash = 0, board: colors } = {}) {
  const sit = name === 'sit', [rot, dx, dy] = sit ? [0, 0, 0] : STAND[name];
  if (!sit) board(c, colors);
  const a = rot + lean, sx = 1.08 + squash * 0.1, sy = 1.08 - squash * 0.17, [nx, ny] = ATLAS[name].neck;
  c.save(); c.translate(dx, dy); c.rotate(a);
  sprite(c, name, sx, sy);
  // Schalwickel um den Hals
  c.lineCap = 'round';
  const tilt = name === 'grab' ? 0.5 : 0;
  c.translate(nx * sx, ny * sy); c.rotate(tilt);
  for (const [w, col, dash] of [[8.4, INK, []], [6.2, '#d23c50', []], [6.2, '#fff1e2', [2.6, 5.4]]]) {
    c.lineCap = dash.length ? 'butt' : 'round'; c.setLineDash(dash); c.strokeStyle = col; c.lineWidth = w;
    c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(0, 5.5, 9, 0.5); c.stroke();
  }
  c.setLineDash([]); c.restore();
  const x = nx * sx - 9, y = ny * sy + 1;
  return { x: dx + x * Math.cos(a) - y * Math.sin(a), y: dy + x * Math.sin(a) + y * Math.cos(a) };
}

/** phase zählt Schritte; null heißt stehen und winken. */
export function yeti(c, phase, t = 0) {
  if (phase == null) { const b = Math.sin(t * 5) * 0.012; shadow(c, 0, 0, 34); sprite(c, 'yetiWave', 1 - b, 1 + b); return 0; }
  const f = ((Math.floor(phase * 6) % 6) + 6) % 6, bob = Math.abs(Math.sin(phase * TAU)) * 5;
  c.save(); c.translate(0, -bob); sprite(c, `yeti${f}`); c.restore();
  return bob;
}

export function snowmobile(c, t, driving = true) {
  const b = driving ? Math.sin(t * 38) * 0.5 : 0;
  c.save(); c.translate(0, b); sprite(c, 'sled'); c.restore();
  return ATLAS.sled;
}
