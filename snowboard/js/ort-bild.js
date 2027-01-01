// Zeichnet die Kraftorte aus ort.js: Brücke, Burgtor und Riese, was die Superkraft dort entstehen lässt, und die Zeichen für die Aufgaben. v ist die Ansicht aus render.js.
import * as art from './art.js';
import { ORT, PLACES } from './ort.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), out = t => 1 - (1 - clamp(t, 0, 1)) ** 3;
const CASTLE = { berg: 'Schneeburg', vulkan: 'Felsenburg', wueste: 'Sandburg', stadt: 'Neonburg', rummel: 'Zuckerburg', gipfel: 'Eisburg', ski: 'Schneeburg', globus: 'Spielzeugburg' };
const GIANT = { berg: 'Eisriese', vulkan: 'Lavariese', wueste: 'Sandriese', stadt: 'Nachtriese', rummel: 'Zuckerriese', gipfel: 'Eisriese', ski: 'Schneeriese', globus: 'Plüschriese' };
export const placeName = (ort, map) => ort === 'tor' ? `${CASTLE[map] ?? CASTLE.berg}` : ort === 'riese' ? `${GIANT[map] ?? GIANT.berg}` : PLACES.bruecke.name;
const LAUGH = ['Hihi!', 'Hohoho!', 'Haaatschi!'], ARROW = { up: '▲', down: '▼', left: '◀', right: '▶' };
const state = (game, s) => game.ort?.here?.show === s ? game.ort.here : s.over ? { ...s.over, past: true, beats: s.over.beats } : null;

/** Alles, was hinter dem Fahrer liegt. */
export function ortBack(v, game, cx, vw) {
  if (!game.ort || game.hidden) return;
  for (const s of game.world.shows) {
    if (!s.ort || s.x1 < cx - 300 || s.x0 > cx + vw + 300) continue; const h = state(game, s); if (h?.past) for (const b of h.beats) b.age += v.dt; if (h?.past && h.gate) s.over.gateAge += v.dt;
    if (s.ort === 'bruecke' && art.images.kraft) bridge(v, game, s, h, cx, vw); else if (s.ort === 'tor' && art.images.kraft) castle(v, game, s, h, cx, vw, false); else if (s.ort === 'riese' && art.images.riese) giant(v, game, s, h);
  }
}
/** Was vor ihm liegt: der Torbogen und was von der Figur ausgeht. */
export function ortFront(v, game, cx, vw) {
  if (!game.ort || game.hidden) return; const h = game.ort.here;
  for (const s of game.world.shows) if (s.ort === 'tor' && art.images.kraft && s.x1 > cx - 300 && s.x0 < cx + vw + 300) castle(v, game, s, state(game, s), cx, vw, true);
  if (h && h.place !== 'bruecke') spark(v, game, h);
}
/** Ringe und Sterne der Aufgaben, ganz am Ende gezeichnet, damit sie auch nachts hell sind. */
export function ortTasks(v, game) { if (game.ort?.here && !game.over) tasks(v, game, game.ort.here); }

// ---- Brücke ----

function bridge(v, game, s, h, cx, vw) {
  const c = v.c, w = game.world, k = PLACES.bruecke.grade;
  if (h?.path?.length) ice(v, h.path);
  for (const b of h?.beats ?? []) { const a = s.x0 + b.at - 10, e = a + ORT.span + 20; if (b.got && e > cx - 50 && a < cx + vw + 50) fill(v, game, h, b, a, s.y0 + k * (b.at - 10), e, s.y0 + k * (b.at + ORT.span + 10)); }
  for (const p of PLACES.bruecke.piers) {
    const x = s.x0 + p, y = s.y0 + k * p, g = w.groundAt(x); if (g == null || x < cx - 240 || x > cx + vw + 240) continue;
    for (let q = y + 106; q < g + 30; q += 116) v.at(x, q, () => art.sprite(c, 'kb-stein'));
    v.at(x, y + 2, () => { c.transform(1, k, 0, 1, 0, 0); art.sprite(c, 'kb-deck'); });
  }
}

/** Was eine Lücke in der Brücke schließt. */
function fill(v, game, h, b, xa, ya, xe, ye) {
  const c = v.c, t = v.t, q = out(b.age * 3.2), at = p => [xa + (xe - xa) * p, ya + (ye - ya) * p], fx = h.how.fx;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  if (fx === 'planken' || fx === 'steine') for (let i = 0; i < 7; i++) { // von unten heran und an ihren Platz
    const [x, y] = at((i + 0.5) / 7), e = out(b.age * 3.4 - i * 0.09), off = (1 - e) * (320 + i * 30);
    v.at(x, y + off + (fx === 'steine' ? 24 : 9), () => { c.rotate((1 - e) * (i % 2 ? 2.4 : -2)); if (fx === 'steine') { c.scale(0.44, 0.44); c.translate(0, -58); art.sprite(c, 'kb-stein'); } else { c.fillStyle = i % 2 ? '#a9703c' : '#8f5a2e'; c.strokeStyle = '#3a2130'; c.lineWidth = 3; c.beginPath(); c.roundRect(-24, -8, 48, 16, 3); c.fill(); c.stroke(); c.strokeStyle = 'rgba(255,220,160,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-17, -3); c.lineTo(15, -3); c.stroke(); } });
  }
  if (fx === 'schnee') for (const [col, dy, r] of [['#8fb4dc', 8, 34], ['#ffffff', 0, 32]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 6; i++) { const [x, y] = at(i / 6), rr = r * q * (0.9 + 0.18 * Math.sin(i * 2.3)); c.moveTo(x + rr, y + rr + dy); c.arc(x, y + rr + dy, rr, 0, TAU); } c.rect(xa, ya + 30 + dy, xe - xa, 24 * q); c.fill(); }
  if (fx === 'glut') { // zähe Lava, die oben schon fest wird
    const n = 18; for (const [col, lw, dy] of [['#3a1a18', 40, 20], ['#ff6a1e', 28, 20], ['#ffd25a', 9, 24 + Math.sin(t * 5) * 2]]) { c.strokeStyle = col; c.lineWidth = lw * Math.min(1, q * 1.3); c.beginPath(); for (let i = 0; i <= n * q; i++) { const [x, y] = at(i / n); c.lineTo(x, y + dy + Math.sin(i * 1.7) * 2); } c.stroke(); }
    for (let i = 0; i < 6; i++) { const [x, y] = at((i + 0.5) / 6), l = (18 + 14 * Math.sin(t * 3 + i * 2)) * q; c.strokeStyle = '#ff6a1e'; c.lineWidth = 9; c.beginPath(); c.moveTo(x, y + 32); c.lineTo(x, y + 36 + l); c.stroke(); }
  }
  if (fx === 'licht') ribbon(v, i => at(i), 16, q);
  if (fx === 'binde') { const r = game.rider, on = !h.past && r.x < xe + 20; strip(c, xa, ya - 6, xa + (xe - xa) * q, ya + (ye - ya) * q - 6, 74, t); if (on) strip(c, r.x + 6, r.y - 40, (xa + xe) / 2, Math.min(ya, ye) - 210, 0, t); if (on) { c.fillStyle = '#3a2130'; c.beginPath(); c.arc((xa + xe) / 2, Math.min(ya, ye) - 210, 9, 0, TAU); c.fill(); } }
  c.restore();
  if (fx === 'feder') for (const x of [xa - 20, xe + 20]) v.at(x, (x < xe ? ya : ye) - 30, () => art.sprite(c, 'feder', 1.1, 1 + Math.exp(-b.age * 4) * Math.sin(b.age * 26) * 0.5));
}

function strip(c, xa, ya, xe, ye, sag, t) { for (const [lw, col] of [[12, '#5a4632'], [7.5, '#f1e3c0']]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let i = 0; i <= 12; i++) { const p = i / 12; c.lineTo(xa + (xe - xa) * p, ya + (ye - ya) * p + Math.sin(p * Math.PI) * sag + Math.sin(p * 9 + t * 8) * 3 * Math.sin(p * Math.PI)); } c.stroke(); } }
function ribbon(v, at, n, q, thick = 46) { const c = v.c; c.save(); c.globalCompositeOperation = 'lighter'; for (const [col, lw, dy] of [['rgba(70,120,255,.5)', thick, 20], ['rgba(60,240,170,.65)', thick * 0.6, 12], ['rgba(225,255,240,.95)', 7, 2]]) { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= n * q; i++) { const [x, y] = at(i / n); c.lineTo(x, y + dy + Math.sin(i * 0.9 + v.t * 4) * 4); } c.stroke(); } c.restore(); }
function ice(v, p) { const c = v.c; c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; for (const [col, lw, dy] of [['#3f8fc4', 17, 9], ['#a9e4fb', 11, 7], ['#ffffff', 3.5, 3]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let i = 0; i < p.length; i += 8) c.lineTo(p[i], p[i + 1] + dy); c.lineTo(p.at(-2), p.at(-1) + dy); c.stroke(); } c.fillStyle = '#c9f0ff'; for (let i = 20; i < p.length; i += 44) { const l = 12 + 14 * art.hash(i); c.beginPath(); c.moveTo(p[i] - 5, p[i + 1] + 15); c.lineTo(p[i], p[i + 1] + 15 + l); c.lineTo(p[i] + 5, p[i + 1] + 15); c.fill(); } c.restore(); }

// ---- Burgtor ----

function castle(v, game, s, h, cx, vw, front) {
  const c = v.c, w = game.world, r = game.rider, x = s.x0 + PLACES.tor.gate, g = w.groundAt(x); if (g == null || x < cx - 340 || x > cx + vw + 340) return;
  const through = h && h.how.gate !== 'drueber', round = !h && Math.abs(r.x - x) < 420; if (front && !round && !(through && !h.past)) return;
  c.save();
  if (front) { // vor dem Fahrer, aber nicht vor der Piste
    c.beginPath(); c.moveTo(through ? x + 8 : x - 340, g - 900); c.lineTo(x + 340, g - 900); for (let q = x + 340; q >= (through ? x + 8 : x - 340); q -= 20) c.lineTo(q, (w.groundAt(q) ?? g) + 2); c.closePath(); c.clip();
  }
  const shake = h ? h.beats.reduce((m, b) => b.got && b.age < 0.45 && b.age > 0.12 ? Math.max(m, 0.45 - b.age) : m, 0) * Math.sin(v.t * 70) * 14 : 0;
  c.translate(x + shake, g + 20); c.scale(0.84, 1);
  if (!front || round) doors(v, h, game.ort.here === h);
  art.sprite(c, 'kt-burg'); c.restore();
}

function doors(v, h) {
  const c = v.c, t = v.t, good = h?.good ?? 0, open = h?.gate && h.how.gate !== 'drueber' ? h.gate === 1 ? h.how.gate : 'spalt' : null, a = open ? h.gateAge ?? 0 : 0;
  const half = (side, fn) => { c.save(); fn(); c.beginPath(); side < 0 ? c.rect(-130, -290, 130, 300) : c.rect(0, -290, 130, 300); c.clip(); art.sprite(c, 'kt-tuer'); c.restore(); };
  if (open) { c.fillStyle = '#fff6cf'; const gl = c.createRadialGradient(0, -110, 10, 0, -110, 190); gl.addColorStop(0, `rgba(255,246,200,${0.9 * out(a * 3)})`); gl.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = gl; c.fillRect(-90, -240, 180, 245); }
  if (open === 'spreng') { if (a < 1.6) for (const d of [-1, 1]) half(d, () => { c.translate(d * a * 360, -a * 420 + a * a * 620); c.rotate(d * a * 3.4); }); return; }
  if (open === 'auf' || open === 'spalt') { const e = out(a * 2.4), k = open === 'auf' ? 1 - 0.84 * e : 1 - 0.5 * e; for (const d of [-1, 1]) half(d, () => { c.translate(d * 84, 0); c.scale(k, 1); c.translate(-d * 84, 0); }); return; }
  if (open === 'um') { const e = clamp(a * 2.2, 0, 1) ** 2; if (e < 1) { c.save(); c.scale(1 + e * 0.15, 1 - e * 0.96); art.sprite(c, 'kt-tuer'); c.restore(); } return; }
  const melt = h?.how.gate === 'schmelz' ? open ? 40 + 190 * out(a * 1.6) : good * 16 : 0;
  c.save(); if (melt) { c.beginPath(); c.rect(-140, -300, 280, 310); for (let i = 0; i <= 24; i++) { const q = i / 24 * TAU, d = melt * (1 + 0.1 * Math.sin(q * 5 + t * 3)); c[i ? 'lineTo' : 'moveTo'](Math.cos(q) * d, -95 + Math.sin(q) * d); } c.clip('evenodd'); } art.sprite(c, 'kt-tuer'); c.restore();
  if (melt && melt < 200) { for (const [col, lw] of [['#ff5a1e', 15], ['#ffd25a', 6]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let i = 0; i <= 24; i++) { const q = i / 24 * TAU, d = melt * (1 + 0.1 * Math.sin(q * 5 + t * 3)); c.lineTo(Math.cos(q) * d, -95 + Math.sin(q) * d); } c.stroke(); } }
  else if (good && h.how.gate !== 'drueber') { // Risse, durch die Licht fällt
    c.strokeStyle = `rgba(255,236,150,${0.75 + 0.2 * Math.sin(t * 8)})`; c.lineWidth = 3.5 + good; c.lineCap = 'round'; for (let i = 0; i < good * 3; i++) { const q = art.hash(i + 3) * TAU, l = 26 + 46 * art.hash(i + 20); c.beginPath(); c.moveTo(Math.cos(q) * 12, -95 + Math.sin(q) * 12); c.lineTo(Math.cos(q + 0.25) * l * 0.6, -95 + Math.sin(q + 0.25) * l * 0.6); c.lineTo(Math.cos(q) * l, -95 + Math.sin(q) * l); c.stroke(); }
  }
}

// ---- Riese ----

function giant(v, game, s, h) {
  const c = v.c, w = game.world, x = s.x0 + PLACES.riese.toes, g = w.groundAt(x), e = w.groundAt(x + 1500); if (g == null) return; const k = ((e ?? g + 300) - g) / 1500, t = v.t, awake = (h?.good ?? 0) > 2 || (h?.past && h.good > 1);
  const last = h?.beats.filter(b => b.got).sort((a, b) => a.age - b.age)[0], jolt = last && last.age < 0.9 ? Math.sin(last.age * 22) * Math.exp(-last.age * 4) * 0.035 : 0;
  v.at(x, g + 22, () => { c.transform(1, k, 0, 1, 0, 0); c.scale(1, 1 + Math.sin(t * (awake ? 9 : 1.7)) * (awake ? 0.006 : 0.011) + jolt); art.sprite(c, awake ? 'kr-wach' : 'kr-schlaf'); });
  const top = u => { const q = game.ort.top(u, { x0: s.x0, place: 'riese', show: s }); return q; };
  if (h?.path?.length) ice(v, h.path);
  for (const b of h?.beats ?? []) {
    if (!b.got) continue; const u = b.at + 130, X = s.x0 + u, y = top(u), q = out(b.age * 3), fx = h.how.fx;
    if (fx === 'licht') ribbon(v, p => [s.x0 + b.at - 60 + 480 * p, top(b.at - 60 + 480 * p) + 16], 18, q, 90);
    if (fx === 'schnee') { c.fillStyle = '#ffffff'; c.strokeStyle = '#8fb4dc'; c.lineWidth = 4; c.beginPath(); c.ellipse(X, y + 14, 74 * q, 34 * q, Math.atan(k), 0, TAU); c.fill(); c.stroke(); }
    if (fx === 'glut') { const gl = c.createRadialGradient(X, y + 40, 8, X, y + 40, 170); gl.addColorStop(0, `rgba(255,150,40,${0.55 + 0.15 * Math.sin(t * 6)})`); gl.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = gl; c.fillRect(X - 180, y - 130, 360, 340); }
    if (fx === 'binde') { c.lineCap = 'round'; strip(c, X - 150, top(u - 150) + 10, X + 150 * q, top(u + 150) + 10, 26, t); }
    if (fx === 'feder') v.at(X - 130, top(b.at) - 24, () => art.sprite(c, 'feder', 1.2, 1 + Math.exp(-b.age * 4) * Math.sin(b.age * 26) * 0.5));
    if (b.age < 1.3) { c.globalAlpha = clamp((1.3 - b.age) * 3, 0, 1); v.tag(X + 110, y - 150 - b.age * 60, LAUGH[b.i], '#8df0ff', 34, -0.08); c.globalAlpha = 1; }
  }
  const head = [x + 1290, top(PLACES.riese.toes + 1290)];
  if (!awake) for (let i = 0; i < 3; i++) { const p = (t * 0.45 + i / 3) % 1; c.globalAlpha = Math.sin(p * Math.PI); v.tag(head[0] - 20 + p * 90 + Math.sin(p * 9) * 12, head[1] - 20 - p * 150, 'Z', '#ffffff', 20 + p * 24, 0.2); c.globalAlpha = 1; }
  else v.tag(head[0] + 30, head[1] - 90 + Math.sin(t * 5) * 6, 'Guten Morgen!', '#ffe066', 34);
}

// ---- Wirkung nach vorn und Aufgaben ----

/** Wellen, Strahlen und Bandagen, die am Tor und beim Riesen von der Figur ausgehen. */
function spark(v, game, h) {
  const c = v.c, r = game.rider, last = h.beats.filter(b => b.got && b.age < 0.6).at(-1), fx = h.how.fx; if (!last) return; const p = last.age / 0.6; c.save(); c.lineCap = 'round';
  if (fx === 'welle' || fx === 'klang') for (let i = 0; i < 3; i++) { const f = p - i * 0.14; if (f <= 0) continue; for (const [col, lw] of [[fx === 'klang' ? '#b5701a' : '#58c94a', 15], [fx === 'klang' ? '#ffe066' : '#ffffff', 7]]) { c.globalAlpha = clamp((1 - f) * 1.5, 0, 1); c.strokeStyle = col; c.lineWidth = lw * (1 - f * 0.5); c.beginPath(); c.arc(r.x + 10, r.y - 40, 30 + f * 460, -0.62, 0.62); c.stroke(); } }
  if (h.place === 'tor') { const X = h.x0 + PLACES.tor.gate, Y = (game.world.groundAt(X) ?? r.y) - 80, q = out(p * 2); if (fx === 'binde' && p < 0.95) strip(c, r.x + 8, r.y - 36, r.x + (X - r.x) * q, r.y - 36 + (Y - r.y + 36) * q, 20, v.t); if (fx === 'licht') { c.globalAlpha = 1 - p; ribbon(v, k => [r.x + (X - r.x) * k, r.y - 40 + (Y - r.y + 40) * k], 16, q, 34); } if (fx === 'glut') { c.globalAlpha = 1 - p; for (const [col, lw] of [['#ff5a1e', 24], ['#ffd25a', 10]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(r.x + 16, r.y - 38); c.lineTo(r.x + (X - r.x) * q, r.y - 38 + (Y - r.y + 38) * q); c.stroke(); } } }
  c.restore();
}

function star(c, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.5 : r; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); }
function tasks(v, game, h) {
  const c = v.c, act = h.how.act, free = h.how.move === 'frei', o = game.ort, near = o.next?.b;
  for (const b of h.beats) {
    if (b.got !== null) continue; const wait = (b.at - h.u) / ORT.speed; if (wait > 2.4) continue;
    if (free) { const u = b.at + ORT.span / 2, x = h.x0 + u, y = o.top(u) - b.star - 30; v.at(x, y, () => { const k = 1 + Math.sin(v.t * 6 + b.i) * 0.08, g = c.createRadialGradient(0, 0, 6, 0, 0, 62); g.addColorStop(0, 'rgba(255,240,150,.8)'); g.addColorStop(1, 'rgba(255,240,150,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 62, 0, TAU); c.fill(); c.scale(k, k); star(c, 32); c.fillStyle = '#ffd23f'; c.strokeStyle = '#3a2130'; c.lineWidth = 5; c.lineJoin = 'round'; c.fill(); c.stroke(); }, Math.sin(v.t * 2 + b.i) * 0.15); continue; }
    const x = h.x0 + b.at, y = o.top(b.at) - 32, now = act === 'halt' ? wait < ORT.hold[0] : wait < (act === 'wisch' ? ORT.swipe : ORT.early); // der große Ring zieht sich zusammen und trifft den kleinen genau im richtigen Moment
    v.at(act === 'halt' && wait < 0 ? game.rider.x : x, act === 'halt' && wait < 0 ? game.rider.y - 32 : y, () => {
      c.globalAlpha = clamp((2.4 - wait) * 2, 0, 1) * (b === near ? 1 : 0.45); const col = now ? '#7dff8a' : '#ffe066';
      for (const [r, lw] of [[44, 7], [44 + clamp(wait, 0, 1.2) * 120, 5]]) { c.strokeStyle = '#3a2130'; c.lineWidth = lw + 5; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); }
      if (act === 'halt' && b.held) { c.strokeStyle = '#ffffff'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 44, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(b.held / ORT.hold[2], 0, 1)); c.stroke(); }
    });
    if (b === near) v.tag(act === 'halt' && wait < 0 ? game.rider.x : x, y - 72 + (act === 'halt' && wait < 0 ? game.rider.y - 32 - y : 0), act === 'wisch' ? ARROW[b.dir] : act === 'halt' ? 'Halten' : now ? 'Jetzt!' : 'Tippen', now ? '#7dff8a' : '#ffe066', act === 'wisch' ? 54 : 30); c.globalAlpha = 1;
  }
}
