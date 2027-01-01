// Gemalte Figuren und Gegenstände aus dem Bildbogen. Ursprung ist jeweils der Bodenkontakt, y nach oben ist negativ.
import { ATLAS, MAP_ATLAS } from './atlas.js';
import { MOUNT_ATLAS } from './mounts-atlas.js';
import { ALBUM_ATLAS } from './album-atlas.js';
import { FIGUREN_ATLAS, BALLON_ATLAS } from './figuren-atlas.js';
import { GANG_ATLAS } from './gang-atlas.js';
import { RAUPE_ATLAS } from './raupe-atlas.js';
import { WUNDER_ATLAS } from './wunder-atlas.js';
import { SCHATZ_ATLAS } from './schatz-atlas.js';
import { REISE_ATLAS } from './reise-atlas.js';
import { KRAFT_ATLAS } from './kraft-atlas.js';
import { GLOBUS_ATLAS } from './globus-atlas.js';
import { SCHNEE_ATLAS } from './schnee-atlas.js';
import { RUMMEL_ATLAS } from './rummel-atlas.js';
import { PARK_ATLAS } from './park-atlas.js';
import { WEAR_ATLAS } from './wear-atlas.js';
import { FIT, RIM, seat } from './wear.js';
import { POSES, leg } from './pose.js';

const TAU = Math.PI * 2;

export function hash(n) { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }

/** Bilder der aktuellen Map; `props` und `wall` gibt es nur bei manchen. */
export const images = {};
/** Aussehen der aktuellen Map: eigene Ausschnitte und Schattenfarbe. */
const theme = { id: 'berg', cuts: null, shadow: '62,98,160' };
async function fetchImage(n) {
  const im = new Image();
  im.src = new URL(`../assets/${n}.webp`, import.meta.url).href;
  await im.decode();
  return im;
}

/** Bild eines Items, wird erst beim ersten Lauf damit gebraucht. */
export const fetchItem = id => images[id] ??= fetchImage(`item-${id}`).then(im => { images[id] = im; }).catch(() => { images[id] = null; });

/** Kraftorte in den Farben der Map: Stein, Burg und Riese werden eingefärbt, Holz bleibt Holz. Farbe und wie stark. */
const DYE = { vulkan: ['#8a4a3c', 0.6, '#9a8488'], wueste: ['#d9953c', 0.8, '#ffe9c8'], stadt: ['#7a55e0', 0.7, '#b8b4dc'], rummel: ['#f06ab4', 0.72, '#ffffff'], globus: ['#c98a4b', 0.62, '#ffeeda'] };
function dye(im, id, sheet) {
  const d = DYE[id]; if (!d) return im; const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const c = cv.getContext('2d'); c.drawImage(im, 0, 0);
  for (const n of sheet === 'riese' ? ['kr-schlaf', 'kr-wach'] : ['kt-burg', 'kb-stein', 'kb-deck']) { let s = KRAFT_ATLAS[n]; if (n === 'kb-deck') s = { x: s.x + (s.ax - 52) * s.u, y: s.y + (s.ay + 17) * s.u, w: 104 * s.u, h: s.h - (s.ay + 17) * s.u }; // nur der Pfeilerkopf unter den Planken
    c.save(); c.beginPath(); c.rect(s.x, s.y, s.w, s.h); c.clip(); c.globalCompositeOperation = 'color'; c.globalAlpha = d[1]; c.fillStyle = d[0]; c.fillRect(s.x, s.y, s.w, s.h); c.globalCompositeOperation = 'multiply'; c.globalAlpha = 1; c.fillStyle = d[2]; c.fillRect(s.x, s.y, s.w, s.h); c.restore(); }
  c.globalCompositeOperation = 'destination-in'; c.drawImage(im, 0, 0); return cv;
}

/** Holt die Bilder einer Map; schlägt fehl, wenn eines fehlt. Erst das Ergebnis aufzurufen tauscht sie aus. */
export async function loadArt({ id, look }) {
  const pre = id === 'berg' ? '' : `${id}-`, names = ['far', 'forest', 'snow', ...(pre ? ['props'] : []), ...(look.wall ? ['wall'] : [])], ride = MOUNT_ATLAS[id] ? [`mounts-${id}`] : [];
  const [sprites, wear, pets, album, figuren, ...loaded] = await Promise.all([images.sprites ?? fetchImage('sprites'), images.wear ?? fetchImage('wear'), images.pets ?? fetchImage('pets'), images.album ?? fetchImage('album'), images.figuren ?? fetchImage('figuren'), ...names.map(n => fetchImage(n === 'snow' && look.base === 'berg' ? n : pre + n)), ...ride.map(fetchImage)]);
  const like = look.base ?? id; // Bilder für Höhle, Hochweg und Hütte kann eine Map von einer anderen übernehmen
  return () => {
    for (const n of Object.keys(images)) delete images[n];
    for (const [k, n] of [['ebene', `ebene-${like}`], ['deck', `deck-${like}`], ['high', `hoch-${like}`], ['race', `huette-${like}`], ['belly', `bauch-${like}`], ...(GANG_ATLAS[id] ? [['gang', `gang-${id}`], ['raupe', `raupe-${id}`], ['wunder', `wunder-${id}`], ['ufo', 'ufo'], ['ballon', `ballon-${id}`]] : [])]) fetchImage(n).then(im => { if (theme.id === id) images[k] = im; }).catch(() => {});
    for (const n of ['reise', ...(id === 'gipfel' ? ['wal', 'walbauch'] : id === 'globus' ? ['globus', 'katze'] : [])]) fetchImage(n).then(im => { if (theme.id === id) images[n] = im; }).catch(() => {});
    for (const n of ['kraft', 'riese']) fetchImage(n).then(im => { if (theme.id === id) images[n] = dye(im, id, n); }).catch(() => {});
    fetchImage('schatz').then(im => { if (theme.id === id) images.schatz = im; }).catch(() => {});
    fetchImage(`secret-${like}`).then(im => { if (theme.id === id) images.secret = im; }).catch(() => {}); // braucht man erst später
    images.sprites = sprites; images.wear = wear; images.pets = pets; images.album = album; images.figuren = figuren; names.forEach((n, i) => { images[n] = loaded[i]; }); if (ride.length) images.mounts = loaded.at(-1);
    useTheme(id, look);
    // Abend und Nacht braucht man erst später; fehlen sie, bleibt das getönte Tagesbild.
    if (!pre) for (const n of ['far-dusk', 'forest-dusk', 'far-night', 'forest-night']) fetchImage(n).then(im => { if (theme.id === id) images[n] = im; }).catch(() => {});
  };
}
/** Merkt sich alle geladenen Bilder; das Ergebnis aufzurufen stellt sie ohne Laden wieder her. */
export function keepArt(look) { const kept = { ...images }, id = theme.id; return () => { for (const n of Object.keys(images)) delete images[n]; Object.assign(images, kept); useTheme(id, look); }; }
export function useTheme(id, look) { theme.id = id; theme.cuts = id === 'park' ? PARK_ATLAS : id === 'rummel' ? { ...RUMMEL_ATLAS, ...MOUNT_ATLAS[id] } : SCHNEE_ATLAS[id] ? { ...SCHNEE_ATLAS[id], ...MOUNT_ATLAS[id] } : MAP_ATLAS[id] ? { ...MAP_ATLAS[id], ...MOUNT_ATLAS[id] } : null; theme.shadow = look.shadow; }

/** Ausschnitt eines Bildes: aus der aktuellen Map, sonst aus dem gemeinsamen Bogen. */
export const cut = name => theme.cuts?.[name] ?? GANG_ATLAS[theme.id]?.[name] ?? RAUPE_ATLAS[theme.id]?.[name] ?? WUNDER_ATLAS[theme.id]?.[name] ?? WUNDER_ATLAS.ufo[name] ?? SCHATZ_ATLAS[name] ?? ALBUM_ATLAS[name] ?? FIGUREN_ATLAS[name] ?? REISE_ATLAS[name] ?? KRAFT_ATLAS[name] ?? GLOBUS_ATLAS[name] ?? BALLON_ATLAS[theme.id]?.[name] ?? ATLAS[name] ?? WEAR_ATLAS[name];

/** Ein Bild aus dem Bogen, Größe in Spieleinheiten. */
export function sprite(c, name, sx = 1, sy = sx) {
  if (sx < 0) { c.save(); c.scale(-1, 1); sprite(c, name, -sx, sy); c.restore(); return; } // drawImage spiegelt nicht von selbst
  const s = cut(name), kx = sx / s.u, ky = sy / s.u;
  c.drawImage(s.img ? images[s.img] : s === ATLAS[name] ? images.sprites : s === WEAR_ATLAS[name] ? images.wear : images.props, s.x, s.y, s.w, s.h, -s.ax * sx, -s.ay * sy, s.w * kx, s.h * ky);
}

/** Teile der zweiten Ebene (tools/build-decks.py): Ausschnitt im Bild und Größe in Spieleinheiten. */
export const DECK = { slab: [0, 0, 1080, 270], thin: [0, 290, 760, 280], spike: [1100, 0, 760, 640] };
export function deckPart(c, name, x, y, w, h) { if (images.deck) c.drawImage(images.deck, ...DECK[name], x, y, w, h); }

/** Teile des Hochwegs: Balken (190 x 42 Einheiten, wiederholbar) und Stütze (92 x 355). */
export const HIGH = { beam: [0, 0, 950, 210], post: [960, 0, 370, 1420] };
/** Plattform der Länge len ab dem Nullpunkt; die Oberkante liegt auf y = 0. */
export function beam(c, len) {
  const im = images.high; if (!im) return;
  for (let x = 0; x < len; x += 190) { const w = Math.min(190, len - x); c.drawImage(im, 0, 0, w * 5, 210, x, -7, w + 0.6, 42); }
}
/** Stütze von der Plattform bis zum Boden, h Einheiten lang. */
export function post(c, h) {
  const im = images.high; if (!im) return;
  const part = Math.min(1, h / 355), [x, y, w, H] = HIGH.post; c.drawImage(im, x, y, w, H * part, -46, 0, 92, h);
}

/** Raketenhütte, Mitte unten am Nullpunkt. */
export function rocketHut(c) { const im = images.race; if (im) c.drawImage(im, 0, 0, 760, 600, -95, -146, 190, 150); }
/** Raketenschlitten mit Feuerstrahl; seat: wo die Hüfte sitzt. Der Fahrer wird vorher gemalt, der Rumpf verdeckt seine Beine. */
export const RACER = { seat: [-1, -27.5] };
export function racer(c, t, burn = true) {
  const b = burn ? Math.sin(t * 41) * 0.6 : 0, f = 0.9 + Math.sin(t * 57) * 0.16, im = images.race;
  c.save(); c.translate(0, b);
  if (burn) { c.save(); c.translate(-53, -21); c.rotate(Math.PI / 2); c.scale(f * 2.3, f * 3.4); sprite(c, `flame${Math.floor(t * 22) & 1}`); c.restore(); }
  if (im) c.drawImage(im, 0, 604, 600, 212, -56, -41.5, 120, 42.4);
  c.restore();
}

/** Begleiter: Bild 0 und 1 wechseln beim Laufen oder Fliegen, 2 zeigt Freude und Hilfe. Zelle 48 x 48 Einheiten, Füße unten. */
const PET_ROW = ['pinguin', 'eule', 'husky', 'drache', 'rentier'];
export function petSprite(c, id, frame) { const im = images.pets; if (im) c.drawImage(im, PET_ROW.indexOf(id) * 240, frame * 240, 240, 240, -24, -44, 48, 48); }

/** Weicher Schatten auf dem Schnee. */
export function shadow(c, x, y, rx, a = 0.22) {
  c.fillStyle = `rgba(${theme.shadow},${a})`;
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
/** Geysir: der Krater, darüber eine Fontäne, die auf und ab schwillt. */
export function geyser(c, t, blue = false) {
  const h = 125 + Math.sin(t * 5) * 20;
  for (let i = 0; i < 14; i++) {
    const f = (i / 14 + t * 1.5) % 1, w = 11 + f * 21;
    c.globalAlpha = (1 - f) * 0.85; c.fillStyle = (blue ? ['#e9fbff', '#6fd3ff', '#3f7fe0'] : ['#fff0b0', '#ffb347', '#e0673a'])[f < 0.22 ? 0 : f < 0.5 ? 1 : 2];
    c.beginPath(); c.ellipse(Math.sin(i * 2.4 + t * 7) * 5 * f, -18 - f * h, w * 0.6, w * 0.75, 0, 0, TAU); c.fill();
  }
  c.globalAlpha = 1; sprite(c, 'geyser');
}
export function fence(c) { sprite(c, 'fence'); }
// Snowpark
export function pylon(c) { shadow(c, -4, 2, 34); sprite(c, 'pylon'); }
export function balloons(c) { shadow(c, 0, 1, 12); sprite(c, 'balloons'); }
export function flags(c) { sprite(c, 'flags'); }
export function cannon(c) { shadow(c, -3, 1, 22); sprite(c, 'cannon'); }
export function flood(c) { shadow(c, -4, 2, 22); sprite(c, 'flood'); }
export function stand(c) { shadow(c, -4, 2, 54); sprite(c, 'stand'); }
export function warning(c) { shadow(c, -4, 1, 13); sprite(c, 'warning'); }
export function rock(c, s, seed) { shadow(c, -3, 1, 32 * s, 0.3); sprite(c, hash(seed) > 0.5 ? 'rock0' : 'rock1', s * 1.05); }

/** Edelstein: schwebt, schimmert in seiner Farbe, und ein Glanz wandert darüber; bis das Bild da ist, steht eine Münze da. */
export function gem(c, kind, t, color) {
  if (!images.schatz) return coin(c, t);
  c.save(); c.translate(0, Math.sin(t) * 3); const g = c.createRadialGradient(0, 0, 6, 0, 0, 36); g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = 0.5 + Math.sin(t * 1.3) * 0.15; c.fillStyle = g; c.beginPath(); c.arc(0, 0, 36, 0, TAU); c.fill(); c.globalAlpha = 1;
  c.rotate(Math.sin(t * 0.8) * 0.1); sprite(c, `gem${kind}`);
  const s = Math.max(0, Math.sin(t * 1.7)) ** 6 * 11; if (s > 1) { c.fillStyle = '#fff'; c.translate(6, -8); c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.22 : s, a = i / 8 * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); }
  c.restore();
}
export function coin(c, t) {
  const w = Math.cos(t), k = Math.max(0.14, Math.abs(w)), d = (1 - k) * 2.6 * (Math.sin(t) * w > 0 ? 1 : -1);
  c.fillStyle = '#b86f12'; c.beginPath(); c.ellipse(d, 0, 12.6 * k + 0.8, 12.8, 0, 0, TAU); c.fill();
  sprite(c, 'coin', k, 1);
}

// ---- Fahrer ----

function part(c, name, x, y, a, mirror = 1) { c.save(); c.translate(x, y); c.rotate(a); c.scale(mirror, 1); sprite(c, name); c.restore(); }

function arm(c, x, y, up, low, k, look) {
  const L = cut(look + 'upper').end[1], ex = x - Math.sin(up) * L, ey = y + Math.cos(up) * L;
  part(c, look + 'fore' + k, ex, ey, low, k ? -1 : 1); part(c, look + 'upper' + k, x, y, up);
}

function limb(c, hx, hy, fx, fy, turn, bend, k, mirror, look) {
  const [bx, by] = cut(look + 'boot').ankle, ax = fx + (bx * mirror) * Math.cos(turn) - by * Math.sin(turn), ay = fy + bx * mirror * Math.sin(turn) + by * Math.cos(turn);
  const l = leg(hx, hy, ax, ay, bend);
  part(c, look + 'shin' + k, l.kx, l.ky, l.shin); part(c, look + 'boot' + k, fx, fy, turn, mirror); part(c, look + 'thigh' + k, hx, hy, l.thigh);
}

/**
 * Loses Schalende entlang einer Punktkette malen, vom Hals zum Fransenende. Das gerade gemalte Bild
 * wird in schmale Scheiben geteilt, die der Kurve folgen; am Hals ist es gerafft.
 */
export function tail(c, id, pts, width = 9.4) {
  const s = cut(`${id}-tail`), n = (pts.length - 1) * 4, w = s.w / n, last = pts.length - 1;
  const at = t => { // glatte Kurve durch die Punkte (Catmull-Rom)
    const i = Math.min(last - 1, Math.floor(t)), f = t - i, p = k => pts[Math.max(0, Math.min(last, k))], [a, b, d, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const mix = k => 0.5 * (2 * b[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * f * f + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * f * f * f);
    return { x: mix('x'), y: mix('y') };
  };
  const line = Array.from({ length: n + 1 }, (_, i) => at(i / 4)), dir = i => Math.atan2(line[i].y - line[i + 1].y, line[i].x - line[i + 1].x);
  for (let i = n - 1; i >= 0; i--) { // hinten anfangen: Am Hals liegt der Stoff obenauf
    const a = line[i], b = line[i + 1], turn = dir(i), len = Math.hypot(b.x - a.x, b.y - a.y) || 0.01, h = width * Math.min(1, 0.62 + i * 0.065);
    // So weit unter die nächste Scheibe schieben, dass die Biegung außen nicht aufklafft
    const bend = i ? Math.abs(Math.sin(dir(i - 1) - turn)) * h / 2 + 0.3 : 0, more = Math.min(bend * w / len, i * w);
    c.save(); c.translate(a.x, a.y); c.rotate(turn);
    c.drawImage(images.wear, s.x + s.w - (i + 1) * w, s.y, w + more, s.h, -len, -h / 2, len + more * len / w, h); c.restore();
  }
}
/** Ruhig hängendes Ende für die Bilder im Shop. */
const REST = [[0, 0], [-5, 2.5], [-10, 6.5], [-14, 11.5], [-19, 15], [-24.5, 16.5], [-30, 15.5]];
export const restTail = id => (c, n) => tail(c, id, REST.map(([x, y]) => ({ x: n.x + x, y: n.y + y })));

/** Siegerlächeln: frontal in die Kamera, der Kopf springt kurz größer hervor, ein Zahn blitzt. cool läuft von 0 bis 1. */
function grin(c, look, hat, cool) {
  const pop = 1 + 0.42 * Math.min(1, cool * 9, (1 - cool) * 7) + 0.14 * Math.exp(-cool * 14) * Math.sin(cool * 60), fit = FIT[look];
  c.save(); c.scale(pop, pop); c.rotate(-0.07 + Math.sin(cool * 11) * 0.05);
  if (!hat) sprite(c, `${look}cool`); else crown(c, hat, fit.cool, () => sprite(c, `${look}coolbare`));
  const g = Math.max(0, Math.sin((cool - 0.22) * 9)) * (cool < 0.57 ? 1 : 0);
  if (g > 0) { c.translate(4, -4.5); c.rotate(cool * 5); c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 8; i++) { const r = (i % 2 ? 1.1 : 5) * g, a = i / 8 * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); }
  c.restore();
}

/** Mütze auflegen: erst was hinter dem Kopf liegt, dann der Kopf ohne alles, was oben durch den Stoff schauen würde, dann die Mütze. */
function crown(c, hat, at, face) {
  const s = seat(RIM[hat], at), put = n => { if (!cut(n)) return; c.save(); c.translate(s.x, s.y); c.rotate(s.turn); sprite(c, n, s.size); c.restore(); };
  put(`${hat}-back`); c.save(); c.beginPath(); c.rect(-60, -80, 120, 140); const [ax, ay, bx, by] = at, lip = RIM[hat][4] ?? -2.5; c.moveTo(ax - 4, ay + lip); c.lineTo(ax - 4, -70); c.lineTo(bx + 4, -70); c.lineTo(bx + 4, by + lip); c.closePath(); c.clip('evenodd'); face(); c.restore(); put(hat);
}

/** Kopf mit Mütze und Brille. Ohne beides der gewohnte; sonst einer, dem fehlt, was ersetzt wird. */
export function head(c, look, { hat, goggles } = {}, back = false, cool = 0) {
  if (look === 'nuss-') hat ??= 'hat-nussknacker'; // sein eigener Hut, solange er keinen anderen trägt
  if (cool > 0) return grin(c, look, hat, cool);
  if (!hat && (back || !goggles)) return sprite(c, `${look}${back ? 'rear' : 'head'}`);
  const fit = FIT[look], base = [hat ? goggles ? 'bare' : 'eyes' : 'plain', hat ? 'bare' : 'head'].map(k => look + k).find(n => cut(n));
  if (back) return crown(c, hat, fit.rear, () => sprite(c, `${look}rearbare`));
  const face = () => { sprite(c, base); if (!goggles) return; const [x, y, s, a] = !hat && fit.inside || fit.eyes; c.save(); c.translate(x, y); c.rotate(a); sprite(c, goggles, s); c.restore(); };
  if (hat) crown(c, hat, fit.rim, face); else face();
}

/**
 * Drehung um die Hochachse zur Trickphase 0 bis 1. flat: Verkürzung von Armen, Beinen und Board; face: Blick nach rechts (1)
 * oder links (-1); back: Rücken zu uns; wide: Rumpf und Kopf werden beim Umschlagen etwas schmaler.
 */
export function whirl(phase) {
  const e = phase * 0.45 + phase * phase * (3 - 2 * phase) * 0.55, angle = e * TAU, d = angle * 180 / Math.PI, k = Math.cos(angle);
  const [from, to, face, back] = [[-45, 55, 1, false], [55, 135, 1, true], [135, 215, -1, true], [215, 315, -1, false], [315, 415, 1, false]].find(q => d <= q[1]);
  const off = d < 5 || d > 355 ? 0 : Math.min(1, Math.abs(d - (from + to) / 2) / ((to - from) / 2));
  return { angle, face, back, flat: Math.sign(k || 1) * Math.max(0.28, Math.abs(k)), wide: 1 - 0.16 * off * off };
}
/** Schwungbogen um die Hüfte; die hintere Hälfte liegt hinter der Figur. */
function swoosh(c, angle, front, power) {
  c.lineCap = 'round';
  for (const [y, rx, col] of [[-13, 41, '255,255,255'], [-31, 27, '190,235,255']]) for (let i = 0; i < 12; i++) {
    const a = angle - i * 0.17, b = a - 0.19; if ((Math.sin(a) > 0) !== front) continue;
    c.strokeStyle = `rgba(${col},${0.75 * power * (1 - i / 12)})`; c.lineWidth = 4.4 * (1 - i / 13);
    c.beginPath(); c.moveTo(Math.cos(a) * rx, y + Math.sin(a) * rx * 0.24); c.lineTo(Math.cos(b) * rx, y + Math.sin(b) * rx * 0.24); c.stroke();
  }
}

/** Grab: drehende Lichtstrahlen und ein Ring hinter der Figur, vorn ein Funkeln an der Hand. */
function flare(c, p1, front) {
  const power = Math.min(1, p1 * 6, (1 - p1) * 4); if (power <= 0.01) return;
  c.save(); c.translate(0, -32);
  if (!front) {
    const g = c.createRadialGradient(0, 0, 8, 0, 0, 96); g.addColorStop(0, `rgba(255,255,255,${0.95 * power})`); g.addColorStop(0.3, `rgba(255,226,106,${0.75 * power})`); g.addColorStop(1, 'rgba(255,190,40,0)');
    c.save(); c.rotate(p1 * 1.6); c.fillStyle = g; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i % 2 ? 72 : 98; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r); c.lineTo(Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r); c.fill(); } c.restore();
    c.strokeStyle = `rgba(141,240,255,${power * (1 - p1)})`; c.lineWidth = 7 * (1 - p1) + 1.5; c.beginPath(); c.arc(0, 0, 26 + p1 * 66, 0, TAU); c.stroke();
  } else {
    const s = (0.7 + 0.3 * Math.sin(p1 * 26)) * power; c.translate(-22, 21); c.rotate(p1 * 3); c.fillStyle = '#ffffff'; c.strokeStyle = '#ffc531'; c.lineWidth = 2; c.lineJoin = 'round';
    c.beginPath(); for (let i = 0; i < 8; i++) { const r = (i % 2 ? 5 : 19) * s, a = i / 8 * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
}

/** Meteor: glühende Kugel mit Schweif, der nach hinten oben zieht. */
function comet(c, p1, front, power) {
  if (power <= 0.01) return;
  c.save(); c.translate(0, -30);
  if (!front) {
    c.save(); c.rotate(0.45); c.lineCap = 'round';
    for (const [col, len, w, n] of [['#d8301a', 158, 50, 0], ['#ff8a1f', 122, 38, 2], ['#ffe26a', 84, 25, 4]]) for (const [dy, k] of [[-0.55, 0.72], [0.55, 0.66], [0, 1]]) { // drei Flammenzungen je Farbe
      const L = len * k * power * (1 + Math.sin(p1 * 46 + n + dy * 3) * 0.09), W = w * power * (dy ? 0.6 : 1), y = dy * w * 0.8; c.fillStyle = col;
      c.beginPath(); c.moveTo(14, y - W); c.bezierCurveTo(-L * 0.35, y - W * 1.05, -L * 0.55, y - W * 0.2, -L, y * 0.7 + Math.sin(p1 * 38 + n + dy) * 9); c.bezierCurveTo(-L * 0.5, y + W * 0.45, -L * 0.3, y + W * 1.05, 14, y + W); c.fill();
    }
    c.restore();
    const g = c.createRadialGradient(0, 0, 10, 0, 0, 70); g.addColorStop(0, `rgba(255,244,190,${0.95 * power})`); g.addColorStop(0.6, `rgba(255,150,40,${0.7 * power})`); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 70, 0, TAU); c.fill();
  } else { c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = p1 * 22 + i * TAU / 3; c.strokeStyle = `rgba(255,240,170,${0.85 * power})`; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 41, a, a + 1.1); c.stroke(); } }
  c.restore();
}

/** 1080: drei eisblaue Ringe auf verschiedener Höhe. */
function rings3(c, turns, front, power) {
  if (power <= 0.01) return; c.lineCap = 'round';
  for (const [y, rx, off] of [[0, 62, 0], [-30, 74, 2.1], [-58, 56, 4.2]]) for (const [col, lw] of [['#2f8fe6', 9], ['#8df0ff', 5.4], ['#ffffff', 2.2]]) for (let i = 0; i < 16; i++) {
    const a = turns * TAU * 1.15 + off - i * 0.19, b = a - 0.22; if ((Math.sin(a) > 0) !== front) continue; const f = 1 - i / 16;
    c.globalAlpha = power * f; c.strokeStyle = col; c.lineWidth = lw * f + 0.5; c.beginPath(); c.moveTo(Math.cos(a) * rx, y + Math.sin(a) * rx * 0.27); c.lineTo(Math.cos(b) * rx, y + Math.sin(b) * rx * 0.27); c.stroke();
  }
  c.globalAlpha = 1;
}

/** Phönix: schlagende Feuerflügel und Schweiffedern hinter der Figur. */
function phoenix(c, p1, power) {
  if (power <= 0.01) return;
  c.save(); c.translate(0, -36);
  const g = c.createRadialGradient(0, 0, 8, 0, 0, 130); g.addColorStop(0, `rgba(255,232,140,${0.8 * power})`); g.addColorStop(0.5, `rgba(255,130,30,${0.35 * power})`); g.addColorStop(1, 'rgba(255,80,20,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 130, 0, TAU); c.fill();
  const flap = Math.sin(p1 * TAU * 2.5) * 0.42, feather = (a, len, w, k) => { c.save(); c.rotate(a); for (const [col, s] of [['#c8280f', 1], ['#ff7a1c', 0.78], ['#ffd94f', 0.5], ['#fff6cf', 0.24]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.45 * s, -w * s, len * s * k, -w * 0.15); c.quadraticCurveTo(len * 0.5 * s, w * s, 0, 0); c.fill(); } c.restore(); };
  for (const side of [-1, 1]) { c.save(); c.scale(side, 1); c.translate(6, 4); for (let i = 6; i >= 0; i--) feather(0.62 - i * 0.24 - flap * (0.5 + i * 0.09), (62 + i * 12 - (i === 6 ? 16 : 0)) * power, 11 + i * 0.8, 1 + Math.sin(p1 * 50 + i * 2) * 0.05); c.restore(); }
  for (let i = -1; i <= 1; i++) { c.save(); c.translate(-6, 30); feather(Math.PI * 0.72 + i * 0.26 + Math.sin(p1 * 18 + i) * 0.08, 74 * power, 9, 1); c.restore(); }
  c.restore();
}

/** Feuer-Tornado: Flammenbänder, die sich nach oben weiten; die hintere Hälfte liegt hinter der Figur. */
function tornado(c, turns, front, power) {
  if (power <= 0.01) return;
  if (!front) { const g = c.createRadialGradient(0, -42, 6, 0, -42, 92); g.addColorStop(0, `rgba(255,214,90,${0.7 * power})`); g.addColorStop(0.5, `rgba(255,120,30,${0.38 * power})`); g.addColorStop(1, 'rgba(255,80,20,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, -42, 92, 0, TAU); c.fill(); }
  c.lineCap = 'round';
  for (let j = 0; j < 6; j++) {
    const y = 6 - j * 20, rx = (26 + j * 9) * (0.6 + 0.4 * power), start = turns * TAU * (1.25 - j * 0.05) + j * 1.25;
    for (const [col, lw, dy] of [['#d8301a', 12, 0], ['#ff8a1f', 7.5, -1], ['#ffe26a', 3.2, -2]]) for (let i = 0; i < 15; i++) {
      const a = start - i * 0.2, b = a - 0.23; if ((Math.sin(a) > 0) !== front) continue;
      const f = 1 - i / 15; c.globalAlpha = power * Math.min(1, f * 1.5); c.strokeStyle = col; c.lineWidth = lw * f + 0.6;
      c.beginPath(); c.moveTo(Math.cos(a) * rx, y + dy + Math.sin(a) * rx * 0.26 + i * 0.8); c.lineTo(Math.cos(b) * rx, y + dy + Math.sin(b) * rx * 0.26 + i * 0.8 + 0.8); c.stroke();
    }
  }
  c.globalAlpha = 1;
}

/**
 * p: Gelenkwerte aus pose.js; board: Kennung des Boards oder null; seated: beide Schuhe zeigen nach vorn.
 * look und scarf kommen aus HEROES; rocket: Zeit für die flackernde Flamme oder null;
 * launcher: Rückstoß des Rocket Launchers von 0 bis 1 oder null, back: er zielt nach hinten.
 * stunt: laufender Trick { id, phase von 0 bis 1 }.
 * scarf: Kennung des Schals; tail(c, hals): malt das lose Ende, es liegt hinter der Figur.
 */
export function rider(c, p = POSES.ride, { board = null, seated = false, look = '', scarf, outfit = {}, rocket = null, jet = null, launcher = null, back: rear = false, wings = null, key = null, stunt = null, cool = 0, tail: loose = null } = {}) {
  const p1 = stunt ? stunt.phase : 0, storm = stunt?.id === 'wirbel', id = stunt?.id, spin3 = id === 'kreisel', glow = stunt ? Math.min(1, p1 * 7, (1 - p1) * 5) : 0, turns = p1 * p1 * (3 - 2 * p1) * 3, w = storm || spin3 ? whirl(p1 >= 1 ? 1 : turns % 1) : stunt && ['dreher', 'schiene'].includes(stunt.id) ? whirl(p1) : null, blaze = Math.sin(p1 * Math.PI) ** 0.5;
  // Beim Drehen verkürzen sich Board, Arme und Beine, Rumpf und Kopf bleiben rund und zeigen den Rücken
  const turned = (k, f) => { if (!w) return f(); c.save(); c.scale(k, 1); f(); c.restore(); }, limbs = f => turned(w && Math.sign(w.flat) * Math.max(0.56, Math.abs(w.flat)), f), body = f => { if (!w) return f(); c.save(); c.scale(w.face * w.wide, 1); f(); c.restore(); };
  c.save(); const grab = stunt?.id === 'grab'; if (grab) { const k = Math.sin(p1 * Math.PI) ** 0.6; flare(c, p1, false); c.translate(0, -30); c.rotate(-0.62 * k); c.scale(1 + 0.24 * k, 1 + 0.24 * k); c.translate(0, 30); }
  
  if (id === 'meteor') { comet(c, p1, false, glow); c.translate(0, -30); c.rotate(-TAU * 3 * p1 * p1 * (3 - 2 * p1)); c.scale(1.08, 1.08); c.translate(0, 30); }
  if (id === 'phoenix') { const s = 1 + 0.2 * glow; c.translate(0, -12 * glow); c.rotate(-0.2 * Math.sin(p1 * TAU)); c.scale(s, s); phoenix(c, p1, glow); }
  if (spin3) { const s = 1 + 0.16 * glow; c.scale(s, s); c.rotate(0.16 * Math.sin(p1 * TAU)); rings3(c, turns, false, glow); } else if (storm) { const s = 1 + 0.22 * blaze; c.translate(0, -34); c.rotate(0.42 * Math.sin(p1 * TAU)); c.scale(s, s); c.translate(0, 34); tornado(c, turns, false, blaze); } else if (w) { c.rotate(-0.12 * Math.sin(p1 * Math.PI)); swoosh(c, w.angle, false, Math.sin(p1 * Math.PI)); }
  if (board) turned(w?.flat, () => {
    c.save();
    if (id === 'jongleur') { // das Board fliegt hoch über den Kopf und dreht sich dabei
      const h = Math.sin(p1 * Math.PI), s = 1 + 0.35 * h; c.translate(0, -118 * h); c.rotate(-TAU * 2 * p1);
      if (h > 0.25) { c.lineCap = 'round'; for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) { const a = i * Math.PI + j * 0.16 + 0.1; c.strokeStyle = `rgba(141,240,255,${0.8 * (1 - j / 7)})`; c.lineWidth = 6 * (1 - j / 8); c.beginPath(); c.arc(0, 0, 50 * s, a, a + 0.18); c.stroke(); } } c.scale(s, s);
    }
    if (stunt?.id === 'superman') { const k = Math.sin(Math.min(1, p1 * 3, (1 - p1) * 4) * Math.PI / 2); c.translate(20 * k, -14 * k); c.rotate(-0.16 * k); }
    sprite(c, `board-${board}`); c.restore();
  });
  if (id === 'handstand') { const k = Math.min(1, p1 * 4.5, (1 - p1) * 4.5), q = k * k * (3 - 2 * k); c.translate(0, -38); c.rotate(-Math.PI * q + Math.sin(p1 * 26) * 0.07 * q); c.translate(0, 34); }
  const deck = board ? -3.4 : 0, hx = p.hx, hy = p.hy + deck, back = seated ? 1 : -1, bend = seated ? -1 : 1;
  const coat = outfit.jacket ? `${outfit.jacket}-` : look, T = cut(coat + 'torso'), cs = Math.cos(p.torso), sn = Math.sin(p.torso);
  const on = ([x, y]) => [hx + x * cs - y * sn, hy + x * sn + y * cs];
  if (rocket != null) { // Raketenrucksack, schräg nach hinten unten gerichtet
    c.save(); c.translate(...on([-19, -11])); c.rotate(p.torso + 0.85); c.scale(1.35, 1.35);
    const f = 0.9 + Math.sin(rocket * 61) * 0.14, [nx, ny] = ATLAS.rocket.nozzle;
    c.save(); c.translate(nx, ny - 2); c.scale(f * 1.25, f * 1.7); sprite(c, `flame${Math.floor(rocket * 22) & 1}`); c.restore(); sprite(c, 'rocket'); c.restore();
  }
  if (jet) { // Düsenrucksack des Roboters, zwei Flammen; beim Halten brennen sie lang
    c.save(); c.translate(...on([-17, -12])); c.rotate(p.torso + 0.12); const J = cut('jetpack'), f = (jet.full ? 1.5 : 0.75) + Math.sin(jet.t * 61) * 0.14;
    for (const [x, y] of J.jets) { c.save(); c.translate(x, y - 2); c.scale(0.62, 0.62 * f); sprite(c, `flame${Math.floor(jet.t * 22) & 1}`); c.restore(); }
    sprite(c, 'jetpack'); c.restore();
  }
  if (look === 'ikarus-') { // Flügel: eingeklappt auf dem Rücken, im Flug weit offen und schlagend
    const o = wings?.open ?? 0, beat = wings?.beat ?? 0, size = 0.4 + 0.5 * o, turn = -1.05 * (1 - o) + (0.12 + beat * 0.5) * o;
    for (const [far, dx] of [[true, 5], [false, 0]]) { c.save(); c.translate(...on([-9 + dx, -13])); c.rotate(p.torso * 0.5 + turn + (far ? 0.34 * o + 0.18 : 0)); c.scale(size * (far ? 0.9 : 1), size * (far ? 0.9 : 1) * (1 - 0.16 * Math.abs(beat) * o)); sprite(c, 'fluegel'); c.restore(); }
  }
  if (look === 'nuss-') { // der goldene Schlüssel im Rücken; `key` ist sein Drehwinkel
    c.save(); c.translate(...on([-6, -12])); c.rotate(p.torso - Math.PI / 2 + 0.1); const k = Math.max(0.34, Math.abs(Math.cos(key ?? 0.5))); c.scale(0.8 * k, 0.8); sprite(c, 'schluessel'); c.restore();
  }
  const [nx, ny] = on(T.neck), nape = { x: nx - 5, y: ny + 1 };
  if (scarf) loose?.(c, nape);
  limbs(() => {
    arm(c, ...on(T.front), p.fu, p.fl, '2', coat);
    limb(c, hx + 3.6, hy - 1, p.fx, p.fy + deck, p.fa, -1, '2', 1, look);
    limb(c, hx - 3.6, hy - 1, p.rx, p.ry + deck, p.ra, bend, '', back, look);
  });
  body(() => part(c, coat + 'torso', hx, hy, p.torso));
  const wrap = () => { if (scarf) { c.save(); c.translate(nx, ny); c.rotate(p.torso + p.head * 0.5); sprite(c, `${scarf}-wrap`); c.restore(); } };
  if (!w?.back) body(wrap);
  body(() => { c.save(); c.translate(nx + 0.4, ny + 0.4); c.rotate(p.torso * 0.35 + p.head); head(c, look, outfit, w?.back, w ? 0 : cool); c.restore(); });
  if (w?.back) body(wrap); // von hinten liegt der Schal über dem Nacken
  if (launcher != null) { // auf der Schulter, die hintere Hand hält ihn
    c.save(); c.translate(...on([T.rear[0] + 5 - launcher * 5, T.rear[1] + 3.5])); c.rotate(p.torso * 0.4 - 0.06 - launcher * 0.12); sprite(c, 'launcher', rear ? -0.84 : 0.84, 0.84); c.restore();
  }
  limbs(() => arm(c, ...on(T.rear), launcher != null ? -0.9 : p.ru, launcher != null ? -2 : p.rl, '', coat));
  if (grab) flare(c, p1, true);
  if (id === 'meteor') comet(c, p1, true, glow);
  if (storm) tornado(c, turns, true, blaze); else if (spin3) rings3(c, turns, true, glow); else if (w) swoosh(c, w.angle, true, Math.sin(p1 * Math.PI));
  c.restore();
}

/** Bauchrutscher: Breite in Spieleinheiten, Nullpunkt als Anteil der Breite, Sitz. */
const BELLY_FIT = { berg: { wide: 156, at: 0.45, seat: [-16, -38] }, vulkan: { wide: 156, at: 0.45, seat: [-12, -39] }, wueste: { wide: 158, at: 0.45, seat: [2, -47] }, stadt: { wide: 156, at: 0.45, seat: [-12, -37] }, rummel: { wide: 156, at: 0.45, seat: [-18, -41] }, gipfel: { wide: 158, at: 0.45, seat: [-14, -41] }, ski: { wide: 158, at: 0.45, seat: [-14, -42] }, globus: { wide: 160, at: 0.45, seat: [-16, -42] } };

/** Der Läufer auf dem Bauch; gibt zurück, wo man auf ihm sitzt, oder null, solange das Bild fehlt. */
export function belly(c, t, id) {
  const im = images.belly, b = BELLY_FIT[id] ?? BELLY_FIT.berg; if (!im) return null;
  const k = b.wide / im.width, wob = Math.sin(t * 17) * 1.2;
  c.save(); c.translate(0, wob * 0.5); c.rotate(Math.sin(t * 11) * 0.022); c.scale(k, k); c.drawImage(im, -im.width * b.at, -im.height + 6 / k); c.restore();
  return [b.seat[0], b.seat[1] + wob];
}

/** phase zählt Schritte; null heißt stehen und winken. */
export function yeti(c, phase, t = 0) {
  if (phase == null) { const b = Math.sin(t * 5) * 0.012; shadow(c, 0, 0, 34); sprite(c, 'yetiWave', 1 - b, 1 + b); return 0; }
  const { frames = 6, waddle = 0 } = cut('yeti0'), f = ((Math.floor(phase * frames) % frames) + frames) % frames, bob = Math.abs(Math.sin(phase * TAU)) * 5;
  c.save(); c.translate(0, -bob); c.rotate(Math.sin(phase * TAU) * waddle); sprite(c, `yeti${f}`); c.restore();
  return bob;
}

export function snowmobile(c, t, driving = true) {
  const s = cut('sled'), b = s.hover ? Math.sin(t * 4.5) * 3 : driving ? Math.sin(t * 38) * 0.5 : 0; // Teppich und Schwebe-Motorrad wiegen sich in der Luft
  c.save(); c.translate(0, b); if (s.hover) c.rotate(Math.sin(t * 3.1) * 0.03); sprite(c, 'sled'); c.restore();
  return { seat: [s.seat[0], s.seat[1] + (s.hover ? b : 0)] };
}

/** Auf dem Bauch rutschend; phase wechselt die Miene, bob ist das Hoppeln. */
export function duck(c, phase) {
  const f = [0, 1, 2, 1][((Math.floor(phase) % 4) + 4) % 4];
  sprite(c, `duck${f}`, 1, 1 + Math.sin(phase * TAU) * 0.03);
  return cut(`duck${f}`).back[1];
}

/** Wartende Gruppe am Hang. */
export function herd(c, t, slope) {
  for (const [dx, name, k, m] of [[-44, 'duckCall', 0.92, -1], [44, 'duckCall', 0.86, 1], [0, 'duckWave', 1.06, 1]]) {
    const hop = Math.max(0, Math.sin(t * 6 + dx)) * 4, y = dx * slope;
    shadow(c, dx, y, 17 * k); c.save(); c.translate(dx, y - hop); sprite(c, name, k * m, k * (1 + Math.sin(t * 6 + dx) * 0.02)); c.restore();
  }
}

/** Eisbrücke über einen Abgrund; grow läuft von 0 bis 1. */
export function iceBridge(c, g, grow) {
  const a = Math.atan2(g.y1 - g.y0, g.x1 - g.x0), len = Math.hypot(g.x1 - g.x0, g.y1 - g.y0) + 28;
  c.save(); c.translate(g.x0, g.y0); c.rotate(a); c.translate(-14, 1); sprite(c, 'icebridge', len / ATLAS.icebridge.end[0] * grow, 0.85); c.restore();
  for (const [x, y, s] of [[g.x0 - 16, g.y0 + 3, 0.8], [g.x1 + 18, g.y1 + 3, -0.9]]) { c.save(); c.translate(x, y); sprite(c, 'crystals', s * grow, Math.abs(s) * grow); c.restore(); }
}

/** Gleitschirm über dem Kopf; der Nullpunkt liegt an den Schultern. */
export function canopy(c, open) {
  const s = ATLAS.canopy; c.save(); c.scale(0.45 + 0.55 * open, open);
  c.lineCap = 'round';
  for (const [col, w] of [['#3a2130', 1.7], ['#e9d7b4', 0.8]]) {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath();
    for (const p of [s.l0, s.l1, s.l2, s.l3, s.l4, s.l5]) { c.moveTo(p[0] < 0 ? -4 : 4, 0); c.lineTo(p[0], p[1]); }
    c.stroke();
  }
  sprite(c, 'canopy'); c.restore();
}

/** Fluggerät; der Nullpunkt liegt an der Haltestange. beat schlägt mit den Flügeln, null heißt: es schwebt und wartet. */
export function glider(c, beat, flame = 0) {
  const s = `glider${[0, 1, 0, 2][((Math.floor(beat * 4) % 4) + 4) % 4]}`, jet = cut(s).jet, [jx, jy] = jet ?? [0, 0];
  if (flame > 0 && jet) { c.save(); c.translate(jx, jy); c.rotate(Math.PI / 2); c.scale(0.9, flame * 1.5); sprite(c, `flame${Math.floor(beat * 13) & 1}`); c.restore(); }
  sprite(c, s);
}

/** Rakete des Rocket Launchers im Flug. */
export function shell(c, t) {
  const [x, y] = ATLAS.shell.tail;
  c.save(); c.translate(x, y); c.rotate(Math.PI / 2); c.scale(0.8, 1.1 + Math.sin(t * 60) * 0.2); sprite(c, `flame${Math.floor(t * 24) & 1}`); c.restore();
  sprite(c, 'shell');
}

/** Treffer; f läuft von 0 bis 1: erst der Blitz, dann der Rauch. */
export function boom(c, f) {
  const a = c.globalAlpha;
  c.globalAlpha = a * Math.max(0, Math.min(1, (1 - f) * 1.8)); sprite(c, 'smoke', 0.4 + f * 0.85);
  c.globalAlpha = a * Math.max(0, 1 - f * 2.2); sprite(c, 'boom', 0.45 + Math.sqrt(f) * 1.1);
  c.globalAlpha = a;
}
