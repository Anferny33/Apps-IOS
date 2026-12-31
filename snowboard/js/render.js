// Kamera, Landschaft, Partikel und Einblendungen auf dem Canvas.
import * as art from './art.js';
import { STEP } from './world.js';

const TAU = Math.PI * 2;
const { hash } = art;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const FONT = '"Avenir Next Condensed", "Arial Narrow", system-ui, sans-serif';

// Vier Tageszeiten; dazwischen wird weich übergeblendet.
const TIMES = [
  { top: '#1f86d8', low: '#cdeffa', far: '#9cc8e6', mid: '#6da3d0', wood: '#2f6f85', snow: '#ffffff', shade: '#c5dcf2', deep: '#8fb6de', pine: '#1f6f66', rock: '#76809a', sun: '#fff4c2', night: 0 },
  { top: '#4a3a9a', low: '#ffb070', far: '#d08aa4', mid: '#99608f', wood: '#553a6e', snow: '#fff0e2', shade: '#eab9c0', deep: '#a878ac', pine: '#3d3a6b', rock: '#6d5678', sun: '#ffdf8f', night: 0.25 },
  { top: '#070d2e', low: '#2b5a9c', far: '#36589a', mid: '#22407c', wood: '#122650', snow: '#c4d8fa', shade: '#7f9fd6', deep: '#3f5fa3', pine: '#12315a', rock: '#3c4a78', sun: '#f3f6ff', night: 1 },
  { top: '#3f76c9', low: '#ffd3cd', far: '#c3a9d4', mid: '#8a88c2', wood: '#46608f', snow: '#fff6f6', shade: '#d6cdec', deep: '#9ba4d6', pine: '#2c5a78', rock: '#6c7196', sun: '#fff0d0', night: 0.1 },
].map(t => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, typeof v === 'string' ? [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)) : v])));

const rgb = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const darker = (c, f) => c.map(v => v * f);

function paletteAt(distance) {
  const p = (distance / 750 + 0.0) % 4, i = Math.floor(p), f = clamp((p - i - 0.55) / 0.45, 0, 1), t = f * f * (3 - 2 * f);
  const a = TIMES[i], b = TIMES[(i + 1) % 4], out = {};
  for (const k in a) out[k] = Array.isArray(a[k]) ? a[k].map((v, j) => lerp(v, b[k][j], t)) : lerp(a[k], b[k], t);
  const s = {};
  for (const k in out) s[k] = Array.isArray(out[k]) ? rgb(out[k]) : out[k];
  s.pineShade = rgb(darker(out.pine, 0.8)); s.rockShade = rgb(darker(out.rock, 0.78));
  s.farShade = rgb(darker(out.far, 0.88)); s.midShade = rgb(darker(out.mid, 0.86));
  s.trunk = '#5a3d2b'; s.lowA = out.low; s.phase = p;
  return s;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', { alpha: false });
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.flakes = Array.from({ length: 80 }, (_, i) => ({ x: hash(i), y: hash(i + 99), z: 0.35 + hash(i + 7) * 0.9 }));
    this.reset();
    this.resize();
  }

  reset() {
    this.parts = []; this.texts = []; this.trail = []; this.ribbon = [];
    this.scarf = null; this.cam = null; this.t = 0; this.shake = 0; this.squash = 0; this.arms = 0; this.tuck = 0;
  }

  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), dpr = Math.min(2, devicePixelRatio || 1);
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
  }

  // ---- Ereignisse ----

  onEvent(e, game) {
    const say = (text, sub, color = '#fff') => { this.texts = this.texts.filter(t => t.age > 0.25).slice(-1); this.texts.push({ text, sub, color, age: 0 }); };
    if (e.type === 'land') { this.squash = clamp(e.impact / 600, 0.2, 1); this.puff(e.x, e.y, 6 + e.impact / 50, 130); }
    if (e.type === 'jump') this.puff(e.x, e.y, 7, 90);
    if (e.type === 'crash') { this.puff(e.x, e.y, 26, 260); this.shake = 0.5; say('Autsch!', 'Tippen zum Aufstehen', '#ffd9d9'); }
    if (e.type === 'dismount') { this.puff(e.x, e.y, 22, 240); this.shake = 0.35; say('Gerettet!', 'Dein Reittier hat dich abgeworfen'); this.lost = { kind: e.kind, x: e.x, y: e.y, vx: 160, vy: -260, a: 0, age: 0 }; }
    if (e.type === 'trick') say(e.name, `+${e.points}${e.clean ? '  perfekt gelandet' : ''}`, e.clean ? '#ffe066' : '#fff');
    if (e.type === 'gap') say('Abgrund!', `+${e.points}`);
    if (e.type === 'smash') { this.chunks(e.x, e.y); this.shake = 0.3; say('Zertrümmert!', `+${e.points}`); }
    if (e.type === 'hit') this.chunks(e.x, e.y);
    if (e.type === 'coin') for (let i = 0; i < 5; i++) this.add(e.x, e.y, (hash(i + this.t) - 0.5) * 220 + game.rider.vx * 0.6, -hash(i * 3 + this.t) * 200, 0.4, 2.5, '#ffd94f', 0);
    if (e.type === 'over') { this.shake = e.reason === 'avalanche' ? 0.9 : 0.4; }
  }

  add(x, y, vx, vy, life, size, color, g = 500) { if (this.parts.length < 280) this.parts.push({ x, y, vx, vy, life, max: life, size, color, g }); }
  puff(x, y, n, v) { for (let i = 0; i < n; i++) this.add(x + (Math.random() - 0.5) * 34, y - 3, (Math.random() - 0.35) * v * 1.6, -Math.random() * v, 0.35 + Math.random() * 0.5, 3 + Math.random() * 7, 'snow', 380); }
  chunks(x, y) { for (let i = 0; i < 16; i++) this.add(x, y - 14, 150 + Math.random() * 420, -Math.random() * 420, 0.8, 4 + Math.random() * 6, i % 3 ? 'rock' : 'snow', 1100); }

  // ---- Bild ----

  /** mode: 'menu' | 'run' */
  draw(game, dt, boardColors, mode = 'run') {
    const c = this.c, r = game.rider, w = game.world;
    this.t += dt;
    const pal = this.pal = paletteAt(game.stats.distance);
    this.updateCamera(game, dt, mode);
    const { x: cx, y: cy, viewH } = this.cam, scale = this.h / viewH, viewW = this.w / scale;

    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.sky(pal);
    this.mountains(pal, cx);

    let sx = 0, sy = 0;
    if (this.shake > 0 && !this.calm) { this.shake -= dt; const m = Math.max(0, this.shake) * 14; sx = (Math.random() - 0.5) * m; sy = (Math.random() - 0.5) * m; }
    const k = scale * this.dpr;
    c.setTransform(k, 0, 0, k, (-cx + sx) * k, (-cy + sy) * k);

    this.gapsBack(w, pal, cx, viewW, cy, viewH);
    this.decor(w, pal, cx, viewW);
    this.terrain(w, pal, cx, viewW, cy, viewH);
    this.objects(w, pal, cx, viewW);
    this.updateTrails(game, dt, boardColors);
    this.player(game, pal, dt, boardColors, mode);
    this.particles(pal, dt);
    this.avalanche(game, pal, cx, viewH, dt);

    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.snowfall(dt, r, mode);
    if (mode === 'run') this.captions(dt);
  }

  updateCamera(game, dt, mode) {
    const r = game.rider, w = game.world;
    const gap = w.gapAt(r.x), ground = w.groundAt(r.x) ?? (gap ? lerp(gap.y0, gap.y1, (r.x - gap.x0) / (gap.x1 - gap.x0)) : r.y);
    const alt = Math.max(0, ground - r.y), lead = r.x - game.avalanche.x;
    const wantH = mode === 'menu' ? 400 : 450 + Math.max(0, alt - 90) * 0.75 + Math.max(0, r.speed - 420) * 0.16;
    const cam = this.cam ??= { viewH: wantH, anchor: 0.3, focus: r.y };
    const ease = s => 1 - Math.exp(-dt * s);
    cam.viewH = lerp(cam.viewH, wantH, ease(2.6));
    cam.anchor = lerp(cam.anchor, mode === 'menu' ? 0.3 : lead < 420 ? 0.4 : 0.27, ease(1.4));
    if (game.over && game.overReason === 'gap') return;
    const focus = Math.min(ground, r.y + 90);
    cam.focus += (focus - cam.focus) * ease(11);
    cam.focus = clamp(cam.focus, r.y - cam.viewH * 0.32, r.y + cam.viewH * 0.3);
    cam.x = r.x - cam.anchor * (this.w / this.h) * cam.viewH;
    cam.y = cam.focus - cam.viewH * (mode === 'menu' ? 0.62 : 0.5);
  }

  sky(pal) {
    const c = this.c, { w, h } = this, g = c.createLinearGradient(0, 0, 0, h * 0.8);
    g.addColorStop(0, pal.top); g.addColorStop(1, pal.low);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (pal.night > 0.3) {
      c.fillStyle = '#fff';
      for (let i = 0; i < 70; i++) {
        c.globalAlpha = (pal.night - 0.3) * (0.4 + 0.6 * Math.abs(Math.sin(this.t * 0.8 + i)));
        const s = 0.8 + hash(i + 3) * 1.4; c.fillRect(hash(i) * w, hash(i + 50) * h * 0.55, s, s);
      }
      // Nordlicht
      for (let b = 0; b < 2; b++) {
        const a = (pal.night - 0.3) * 0.4, gy = h * (0.12 + b * 0.09), ag = c.createLinearGradient(0, gy, 0, gy + h * 0.26);
        ag.addColorStop(0, 'rgba(91,240,184,0)'); ag.addColorStop(0.35, b ? 'rgba(120,150,255,.8)' : 'rgba(91,240,184,.9)'); ag.addColorStop(1, 'rgba(91,240,184,0)');
        c.globalAlpha = a; c.fillStyle = ag; c.beginPath();
        for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, gy + Math.sin(x * 0.008 + this.t * 0.25 + b * 2) * h * 0.05);
        for (let x = w + 20; x >= 0; x -= 20) c.lineTo(x, gy + h * 0.24 + Math.sin(x * 0.011 + this.t * 0.2 + b) * h * 0.05);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    // Sonne oder Mond
    const moon = pal.night > 0.6, x = w * 0.72, y = h * (moon ? 0.2 : 0.2 + pal.night * 0.9), rad = h * (moon ? 0.06 : 0.085);
    c.fillStyle = pal.sun;
    c.globalAlpha = 0.16; c.beginPath(); c.arc(x, y, rad * 1.9, 0, TAU); c.fill();
    c.globalAlpha = 0.95; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill();
    if (moon) { c.globalAlpha = 0.14; c.fillStyle = '#41579a'; c.beginPath(); c.arc(x - rad * 0.3, y - rad * 0.2, rad * 0.24, 0, TAU); c.arc(x + rad * 0.35, y + rad * 0.3, rad * 0.16, 0, TAU); c.fill(); }
    // Wolkenbänke
    c.fillStyle = pal.snow;
    for (let i = 0; i < 5; i++) {
      const span = w + 320, px = ((hash(i + 20) * span - this.t * (3 + i) - (this.cam.x ?? 0) * 0.012) % span + span) % span - 160, py = h * (0.1 + hash(i + 40) * 0.26), l = 60 + hash(i) * 90;
      c.globalAlpha = 0.42 * (1 - pal.night * 0.75);
      c.beginPath(); c.roundRect(px, py, l, 9, 5); c.roundRect(px + l * 0.2, py - 7, l * 0.5, 10, 5); c.roundRect(px - l * 0.2, py + 7, l * 0.8, 7, 4); c.fill();
    }
    c.globalAlpha = 1;
  }

  mountains(pal, cx) {
    const c = this.c, { w, h } = this;
    const range = (par, base, hgt, gap, body, side, seed) => {
      const off = cx * par, i0 = Math.floor((off - gap * 2) / gap), i1 = Math.ceil((off + w + gap * 2) / gap);
      for (let i = i0; i <= i1; i++) {
        const x = i * gap - off + (hash(i + seed) - 0.5) * gap * 0.5, H = hgt * (0.6 + hash(i * 3 + seed) * 0.55), W = H * (0.95 + hash(i * 5 + seed) * 0.35), top = base - H;
        const kink = (hash(i * 7 + seed) - 0.5) * W * 0.16;
        c.fillStyle = body; c.beginPath(); c.moveTo(x - W, base + 2); c.lineTo(x - W * 0.45, top + H * 0.5); c.lineTo(x, top); c.lineTo(x + W * 0.42, top + H * 0.38); c.lineTo(x + W, base + 2); c.fill();
        c.fillStyle = side; c.beginPath(); c.moveTo(x, top); c.lineTo(x + W * 0.42, top + H * 0.38); c.lineTo(x + W, base + 2); c.lineTo(x + W * 0.18, base + 2); c.lineTo(x + kink + W * 0.1, top + H * 0.55); c.fill();
        c.fillStyle = pal.snow; c.globalAlpha = 0.9; c.beginPath(); c.moveTo(x, top); c.lineTo(x - W * 0.27, top + H * 0.3); c.lineTo(x - W * 0.13, top + H * 0.26); c.lineTo(x - W * 0.04, top + H * 0.38); c.lineTo(x + W * 0.09, top + H * 0.24); c.lineTo(x + W * 0.19, top + H * 0.31); c.lineTo(x + W * 0.31, top + H * 0.28); c.fill(); c.globalAlpha = 1;
      }
      c.fillStyle = body; c.fillRect(0, base, w, h - base);
    };
    range(0.03, h * 0.7, h * 0.42, h * 0.46, pal.far, pal.farShade, 1);
    // Dunst zwischen den Ketten
    const [a, b, d] = pal.lowA.map(v => v | 0), g = c.createLinearGradient(0, h * 0.42, 0, h * 0.74);
    g.addColorStop(0, `rgba(${a},${b},${d},0)`); g.addColorStop(1, `rgba(${a},${b},${d},.6)`); c.fillStyle = g; c.fillRect(0, h * 0.42, w, h * 0.4);
    range(0.075, h * 0.82, h * 0.34, h * 0.5, pal.mid, pal.midShade, 60);
    this.gondola(pal, cx);
    // Waldhang
    const off = cx * 0.17, ridge = x => h * 0.74 + Math.sin(x * 0.0041) * h * 0.05 + Math.sin(x * 0.0113 + 2) * h * 0.022;
    c.fillStyle = pal.wood; c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, ridge(x + off));
    c.lineTo(w + 12, h); c.fill();
    c.beginPath();
    const gap = Math.max(9, h * 0.034);
    for (let i = Math.floor(off / gap) - 1; i * gap < off + w + gap; i++) {
      const wx = i * gap + hash(i) * gap * 0.6, x = wx - off, y = ridge(wx) + 3, s = h * (0.035 + hash(i + 9) * 0.05);
      c.moveTo(x - s * 0.33, y); c.lineTo(x, y - s); c.lineTo(x + s * 0.33, y);
    }
    c.fill();
  }

  gondola(pal, cx) {
    const c = this.c, { w, h } = this, y = x => h * 0.36 + x * 0.1, gap = 330;
    c.strokeStyle = pal.wood; c.globalAlpha = 0.75; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, y(0)); c.lineTo(w, y(w)); c.stroke();
    const off = cx * 0.11 + this.t * 14;
    for (let i = Math.floor(off / gap); i * gap < off + w + 40; i++) {
      const x = i * gap - off, py = y(x);
      c.beginPath(); c.moveTo(x, py); c.lineTo(x, py + 9); c.stroke();
      c.fillStyle = i % 2 ? '#e8452c' : '#ffc531'; c.beginPath(); c.roundRect(x - 9, py + 9, 18, 13, 4); c.fill();
      c.fillStyle = pal.night > 0.4 ? '#fff0b0' : '#dff4ff'; c.fillRect(x - 6.5, py + 11.5, 13, 5);
    }
    c.globalAlpha = 1;
  }

  /** Durchgehende Bodenstücke im Bild als Punktlisten. */
  runs(w, x0, x1) {
    const out = []; let cur = null;
    for (let x = Math.floor(x0 / STEP) * STEP; x <= x1 + STEP; x += STEP) {
      const y = w.groundAt(x);
      if (y == null) { cur = null; continue; }
      if (!cur) out.push(cur = []);
      cur.push(x, y);
    }
    return out;
  }

  terrain(w, pal, cx, vw, cy, vh) {
    const c = this.c, runs = this.runs(w, cx - 20, cx + vw + 20), bottom = cy + vh + 40;
    const layer = (fill, dy, wob) => {
      c.fillStyle = fill;
      for (const p of runs) {
        c.beginPath(); c.moveTo(p[0], bottom);
        for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1] + dy + (wob ? Math.sin(p[i] * 0.011 + dy) * wob + Math.sin(p[i] * 0.027) * wob * 0.4 : 0));
        c.lineTo(p[p.length - 2], bottom); c.fill();
      }
    };
    layer(pal.snow, 0, 0); layer(pal.shade, 34, 9); layer(pal.deep, 105, 20);
    // blaue Eiskante an Abgründen
    c.strokeStyle = pal.deep; c.lineWidth = 7; c.lineCap = 'butt';
    for (const g of w.gaps) {
      if (g.x1 < cx || g.x0 > cx + vw) continue;
      for (const [x, y] of [[g.x0 - 3, g.y0], [g.x1 + 3, g.y1]]) { c.beginPath(); c.moveTo(x, y + 12); c.lineTo(x, bottom); c.stroke(); }
    }
    // Fahrspur
    c.strokeStyle = pal.shade; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath();
    let pen = false;
    for (const p of this.trail) { if (!p) { pen = false; continue; } pen ? c.lineTo(p.x, p.y + 2) : c.moveTo(p.x, p.y + 2); pen = true; }
    c.stroke();
  }

  gapsBack(w, pal, cx, vw, cy, vh) {
    const c = this.c;
    for (const g of w.gaps) {
      if (g.x1 < cx || g.x0 > cx + vw) continue;
      const top = Math.max(g.y0, g.y1) - 10, grad = c.createLinearGradient(0, top, 0, top + 260);
      grad.addColorStop(0, 'rgba(12,26,66,0)'); grad.addColorStop(0.35, 'rgba(12,26,66,.75)'); grad.addColorStop(1, 'rgba(7,14,42,1)');
      c.fillStyle = grad; c.fillRect(g.x0 - 6, top, g.x1 - g.x0 + 12, cy + vh + 40 - top);
    }
  }

  at(x, y, fn, rot = 0) { const c = this.c; c.save(); c.translate(x, y); if (rot) c.rotate(rot); fn(c); c.restore(); }

  decor(w, pal, cx, vw) {
    for (const d of w.decor) {
      if (d.x < cx - 80) continue; if (d.x > cx + vw + 80) break;
      this.at(d.x, d.y + 3, c => {
        if (d.kind === 'pine') art.pine(c, d.size, pal, d.x);
        else if (d.kind === 'cabin') art.cabin(c, pal, pal.night);
        else if (d.kind === 'snowman') art.snowman(c, pal);
        else if (d.kind === 'fence') { c.rotate(Math.atan(w.slopeAt(d.x))); art.fence(c, pal); }
        else art.warning(c);
      });
    }
  }

  objects(w, pal, cx, vw) {
    const c = this.c, seen = x => x > cx - 90 && x < cx + vw + 90;
    for (const r of w.rails) {
      if (r.x1 < cx || r.x0 > cx + vw) continue;
      const k = (r.y1 - r.y0) / (r.x1 - r.x0), n = Math.ceil((r.x1 - r.x0) / 90);
      c.strokeStyle = '#4a567f'; c.lineWidth = 5; c.lineCap = 'butt';
      for (let i = 0; i <= n; i++) {
        const x = r.x0 + 6 + (r.x1 - r.x0 - 12) * i / n, g = w.groundAt(x);
        if (g == null) continue;
        c.beginPath(); c.moveTo(x, r.y0 + k * (x - r.x0)); c.lineTo(x, g + 6); c.stroke();
      }
      c.lineCap = 'round'; c.lineWidth = 8; c.strokeStyle = '#d1345b'; c.beginPath(); c.moveTo(r.x0, r.y0 + 4); c.lineTo(r.x1, r.y1 + 4); c.stroke();
      c.lineWidth = 2.4; c.strokeStyle = '#ffd3dc'; c.beginPath(); c.moveTo(r.x0, r.y0 + 2); c.lineTo(r.x1, r.y1 + 2); c.stroke();
    }
    for (const k of w.rocks) if (!k.hit && seen(k.x)) this.at(k.x, k.y, () => art.rock(c, k.size, pal, k.x), Math.atan(w.slopeAt(k.x)) * 0.5);
    for (const m of w.mounts) {
      if (m.taken || !seen(m.x)) continue;
      this.at(m.x, m.y + 2, () => m.kind === 'yeti' ? art.yeti(c, this.t, { running: false, wave: 1 }) : art.snowmobile(c, this.t, 0), m.kind === 'yeti' ? 0 : Math.atan(w.slopeAt(m.x)));
      const by = m.y - (m.kind === 'yeti' ? 112 : 78) + Math.sin(this.t * 6) * 6;
      c.fillStyle = '#ffc531'; c.strokeStyle = '#22315e'; c.lineWidth = 3; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(m.x - 12, by - 12); c.lineTo(m.x + 12, by - 12); c.lineTo(m.x, by + 5); c.closePath(); c.stroke(); c.fill();
    }
    for (const o of w.coins) if (!o.taken && seen(o.x)) this.at(o.x, o.y, () => art.coin(c, this.t * 4 + o.x * 0.01));
  }

  updateTrails(game, dt, colors) {
    const r = game.rider, tr = this.trail;
    const on = r.state === 'ground' || r.state === 'crash';
    if (on && dt) tr.push({ x: r.x - 8, y: r.y - 3 }); else if (tr.length && tr[tr.length - 1]) tr.push(null);
    while (tr.length > 260) tr.shift();
    if (on && dt && r.speed > 200 && Math.random() < r.speed / 900) {
      this.add(r.x - 22, r.y - 2, r.vx * 0.35 - Math.random() * 90, r.vy * 0.3 - 40 - Math.random() * 110, 0.3 + Math.random() * 0.35, 2 + Math.random() * 5, 'snow', 420);
    }
    if (r.state === 'grind' && dt) for (let i = 0; i < 2; i++) this.add(r.x - 14, r.y, -Math.random() * 160 + r.vx * 0.4, -60 - Math.random() * 160, 0.25 + Math.random() * 0.2, 2, Math.random() < 0.5 ? '#ffe066' : '#ff9d3c', 700);
    // Farbband bei Extratempo
    if (dt) { this.ribbon.push(game.boost > 0 && r.state !== 'dead' ? { x: r.x, y: r.y - 14 } : null); if (this.ribbon.length > 26) this.ribbon.shift(); }
    const c = this.c, rb = this.ribbon; c.lineCap = 'round';
    for (let i = 1; i < rb.length; i++) {
      const a = rb[i - 1], b = rb[i]; if (!a || !b) continue;
      const f = i / rb.length;
      for (const [o, col] of [[-6, colors[1]], [4, colors[0]]]) { c.globalAlpha = f * 0.75; c.strokeStyle = col; c.lineWidth = 2 + f * 9; c.beginPath(); c.moveTo(a.x, a.y + o); c.lineTo(b.x, b.y + o); c.stroke(); }
    }
    c.globalAlpha = 1;
  }

  player(game, pal, dt, colors, mode) {
    const c = this.c, r = game.rider;
    if (this.lost) {
      const l = this.lost; l.age += dt; l.vy += 900 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.a += 4 * dt;
      if (l.age > 1.5) this.lost = null;
      else this.at(l.x, l.y - 30, () => { c.translate(0, 30); l.kind === 'yeti' ? art.yeti(c, this.t) : art.snowmobile(c, this.t); }, l.a);
    }
    if (r.state === 'dead') return;
    this.squash = Math.max(0, this.squash - dt * 3.2);
    const air = r.state === 'air', flip = air && Math.abs(r.spin) > 4;
    this.arms += ((air ? 0.9 : r.state === 'grind' ? 0.6 : Math.sin(this.t * 5) * 0.12) - this.arms) * Math.min(1, dt * 9);
    this.tuck += ((flip ? 1 : 0) - this.tuck) * Math.min(1, dt * 12);
    const pose = { crouch: clamp((mode === 'menu' ? 0.1 : 0.32) + this.squash * 0.6 + (r.speed - 500) / 1600, 0, 1), arms: this.arms, tuck: this.tuck, board: colors };
    if (r.state === 'crash') { pose.arms = Math.sin(this.t * 22); pose.crouch = 0.9; }
    if (r.invuln > 0 && !r.mount && Math.sin(this.t * 34) > 0.5) c.globalAlpha = 0.55;
    const pivot = r.mount ? 34 : 23;
    let neck = null, seat = 0;
    c.save(); c.translate(r.x, r.y - pivot + 2); c.rotate(r.angle); c.translate(0, pivot);
    if (r.mount === 'yeti') {
      const bob = art.yeti(c, air ? 0.3 : this.t); seat = -62 - bob; c.translate(-9, seat); c.scale(0.86, 0.86); pose.crouch = 0.75;
      neck = art.rider(c, pose);
    } else if (r.mount === 'snowmobile') {
      art.snowmobile(c, this.t, pal.night); c.translate(-20, -21); neck = art.rider(c, { ...pose, sit: true, crouch: 0.15, tuck: 0 }); seat = -21;
    } else neck = art.rider(c, pose);
    const m = c.getTransform();
    c.restore(); c.globalAlpha = 1;
    this.drawScarf(m, neck, r, dt);
  }

  /** Schal als kleine Punktkette, die dem Hals in Weltkoordinaten folgt. */
  drawScarf(m, neck, r, dt) {
    const c = this.c, k = c.getTransform(), p = k.inverse().multiply(m).transformPoint(new DOMPoint(neck.x, neck.y));
    if (!this.scarf || Math.hypot(this.scarf[0].x - p.x, this.scarf[0].y - p.y) > 200) this.scarf = Array.from({ length: 7 }, (_, i) => ({ x: p.x - i * 6, y: p.y }));
    const s = this.scarf; s[0] = { x: p.x, y: p.y };
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], b = s[i];
      b.y += 70 * dt + Math.sin(this.t * 17 - i * 1.1) * (r.speed / 520) * dt * 60;
      b.x -= 60 * dt;
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; b.x = a.x + (b.x - a.x) / d * 6.2; b.y = a.y + (b.y - a.y) / d * 6.2;
    }
    c.lineJoin = c.lineCap = 'round';
    for (const [w, col] of [[7, '#d1345b'], [2.2, '#ffd3dc']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); s.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke(); }
  }

  particles(pal, dt) {
    const c = this.c;
    this.parts = this.parts.filter(p => (p.life -= dt) > 0);
    for (const p of this.parts) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const f = p.life / p.max; c.globalAlpha = Math.min(1, f * 1.6);
      c.fillStyle = p.color === 'snow' ? pal.snow : p.color === 'rock' ? pal.rock : p.color;
      c.beginPath(); c.arc(p.x, p.y, p.size * (p.color === 'snow' ? 1.5 - f * 0.6 : 1), 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }

  avalanche(game, pal, cx, vh, dt) {
    const c = this.c, ax = game.avalanche.x, w = game.world;
    if (ax < cx - 260) return;
    const t = this.t, gy = x => w.groundAt(x) ?? (w.gapAt(x)?.y0 ?? 0);
    const base = gy(ax), blob = (x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
    for (const [col, dx, up, seed] of [[pal.deep, 26, 40, 5], [pal.shade, 6, 14, 9], [pal.snow, -22, -14, 2]]) {
      c.fillStyle = col; c.beginPath();
      for (let i = 0; i < 24; i++) {
        const row = i % 4, x = ax + dx - Math.floor(i / 4) * 62 - row * 17, roll = Math.sin(t * (5 + hash(i + seed) * 4) + i * 1.7);
        const y = Math.max(gy(Math.max(x, ax - 420)), base - 300) - row * (52 + Math.floor(i / 4) * 9) - up + roll * 10;
        blob(x + Math.cos(t * 6 + i) * 9, y, 46 + hash(i * 2 + seed) * 30 + roll * 5);
      }
      c.fill();
    }
    const edge = Math.min(ax - 330, cx + this.w / this.h * vh + 60);
    if (edge > cx - 60) { // hinter der Front ist alles weiß, bis hinunter zum Boden
      c.fillStyle = pal.snow; c.beginPath(); c.moveTo(edge, this.cam.y - 40); c.lineTo(cx - 60, this.cam.y - 40);
      for (let x = cx - 60; x < edge; x += 20) c.lineTo(x, gy(x) + 12);
      c.lineTo(edge, gy(edge) + 12); c.fill();
    }
    if (dt && Math.random() < 0.8) this.add(ax + 40, gy(ax + 40) - Math.random() * 160, 260 + Math.random() * 320, -Math.random() * 220, 0.5 + Math.random() * 0.5, 4 + Math.random() * 9, 'snow', 420);
  }

  snowfall(dt, r, mode) {
    const c = this.c, { w, h } = this, v = mode === 'run' && r.state !== 'dead' ? r.vx : 40;
    c.fillStyle = '#fff';
    for (const f of this.flakes) {
      f.x = ((f.x - (v * 0.35 * f.z + 14) * dt / w) % 1 + 1) % 1; f.y = (f.y + (38 + 46 * f.z) * dt / h) % 1;
      c.globalAlpha = 0.35 + f.z * 0.4; c.beginPath(); c.arc(f.x * w, f.y * h, f.z * 1.9, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }

  captions(dt) {
    const c = this.c, { w, h } = this, big = clamp(h * 0.105, 26, 46);
    this.texts = this.texts.filter(t => (t.age += dt) < 1.5);
    c.textAlign = 'center'; c.lineJoin = 'round';
    this.texts.forEach((t, i) => {
      const n = this.texts.length - 1 - i, pop = t.age < 0.16 ? 0.6 + t.age / 0.16 * 0.5 : 1 + Math.max(0, 0.26 - t.age);
      c.save(); c.globalAlpha = clamp((1.5 - t.age) * 3, 0, 1) * (n ? 0.75 : 1);
      c.translate(w * 0.56, h * 0.3 + n * big * 1.35 - t.age * 8); c.transform(1, 0, -0.12, 1, 0, 0); c.scale(pop * (n ? 0.7 : 1), pop * (n ? 0.7 : 1));
      c.strokeStyle = 'rgba(16,28,70,.85)';
      c.font = `900 ${big}px ${FONT}`; c.lineWidth = big * 0.2; c.strokeText(t.text, 0, 0); c.fillStyle = t.color; c.fillText(t.text, 0, 0);
      c.font = `800 ${big * 0.48}px ${FONT}`; c.lineWidth = big * 0.14; c.strokeText(t.sub, 0, big * 0.6); c.fillStyle = '#fff'; c.fillText(t.sub, 0, big * 0.6);
      c.restore();
    });
  }
}
