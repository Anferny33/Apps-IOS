// Kamera, Landschaft, Partikel und Einblendungen auf dem Canvas.
import * as art from './art.js';
import { SECRETS } from './secrets.js';
import { GANG } from './gang.js';
import { GEMS } from './gems.js';
import { RAUPE } from './raupe.js';
import { GONDEL } from './gondel.js';
import { BALLON } from './ballon.js';
import { railAt } from './game.js';
import { UFO } from './ufo.js';
import { SURF } from './surf.js';
import { FLUG } from './flug.js';
import { WERK, wound } from './werk.js';
import { toys, train, catBehind, dome } from './globus-bild.js';
import { ortBack, ortFront, ortTasks, placeName } from './ort-bild.js';
import { PORTAL } from './portal.js';
import { PIZZA } from './pizza.js';
import { mapOf } from './maps.js';
import { STEP, LOOP } from './world.js';
import { petOf } from './pets.js';
import { Puppet, trailPoint, STUNT_POSE } from './pose.js';

const TAU = Math.PI * 2;
const { hash } = art;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const FONT = '"Avenir Next Condensed", "Arial Narrow", system-ui, sans-serif';

const prepared = new Map(); // Farben je Map einmal in Zahlen umgewandelt
const timesOf = look => prepared.get(look) ?? prepared.set(look, look.times.map(t => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, typeof v === 'string' ? [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)) : v])))).get(look);

const BALL = { berg: ['#ffffff', '#cfe4f7'], stadt: ['#f4fdff', '#a9e6f7'], vulkan: ['#5d5552', '#ff8a24', '#8a807b'], wueste: ['#f0c871', '#cf9a45'], rummel: ['#ffc3dc', '#ff8fc0'], gipfel: ['#ffffff', '#9fdcf2'], ski: ['#ffffff', '#dfe6f7'], globus: ['#ffffff', '#ffe3ea'] }; // Farben der Bälle
const SETS = ['', '-dusk', '-night', '']; // welches gemalte Bild zu welcher Tageszeit gehört

const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

function paletteAt(distance, TIMES) {
  const p = (distance / 750) % 4, i = Math.floor(p), f = clamp((p - i - 0.55) / 0.45, 0, 1), t = f * f * (3 - 2 * f);
  const a = TIMES[i], b = TIMES[(i + 1) % 4], out = {};
  for (const k in a) out[k] = Array.isArray(a[k]) ? a[k].map((v, j) => lerp(v, b[k][j], t)) : lerp(a[k], b[k], t);
  const raw = c => c.map((v, j) => Math.min(255, v / out.tint[j] * 255)); // hebt die spätere Tönung auf
  return { from: SETS[i], to: SETS[(i + 1) % 4], blend: t, top: raw(out.top), low: raw(out.low), sun: raw(out.sun), tint: out.tint, night: out.night };
}

/** Weicher Schneeball als kleines Bild, damit Pulverschnee keine harten Kanten hat. */
function softDot([inner, mid, outer]) {
  const d = document.createElement('canvas'); d.width = d.height = 64;
  const c = d.getContext('2d'), g = c.createRadialGradient(28, 26, 2, 32, 32, 31);
  g.addColorStop(0, `rgba(${inner},1)`); g.addColorStop(0.55, `rgba(${mid},.9)`); g.addColorStop(1, `rgba(${outer},0)`);
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return d;
}

/** Funken am Kraftort in den Farben der Superkraft. */
const ORT_TONE = { rakete: ['#ff8a1f', '#ffe066', '#ffffff'], eis: ['#8df0ff', '#ffffff'], bruell: ['#58c94a', '#ffffff'], schirm: ['#ffd25a', '#ffffff'], mond: ['#b9a2ff', '#ffffff'], werfer: ['#ff6a1e', '#ffe066'], kugel: ['#ffffff', '#cfe6ff'], glut: ['#ff5a1e', '#ffd25a'], griff: ['#f1e3c0', '#c9ae78'], duese: ['#39e0c8', '#ffb14f'], feder: ['#ff8fd0', '#8df0ff', '#ffe066'], bahn: ['#5bf0b8', '#7f9cff', '#ffffff'], glocke: ['#ffe066', '#b5701a'], flug: ['#ffffff', '#ffe9b0', '#ffc43d'], werk: ['#ffd25a', '#ff5a4a', '#ffffff'] };

export class Renderer {
  constructor(canvas, map) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', { alpha: false });
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.flakes = Array.from({ length: 80 }, (_, i) => ({ x: hash(i), y: hash(i + 99), z: 0.35 + hash(i + 7) * 0.9 }));
    this.setMap(map);
    this.resize();
  }

  /** Aussehen einer Map übernehmen; ihre Bilder müssen schon geladen sein. */
  setMap(map) {
    const look = this.look = map.look, tile = (img, k) => { const p = this.c.createPattern(img, 'repeat'); p.setTransform(new DOMMatrix().scale(k)); return p; };
    this.map = map;
    this.dot = softDot(look.dot);
    this.snow = tile(art.images.snow, 0.62);
    this.wall = look.wall ? tile(art.images.wall, 0.58) : null;
    this.reset();
  }

  reset() {
    this.proud = 0; this.spring = null; this.lid = null; this.parts = []; this.pops = []; this.hops = []; this.tolls = []; this.texts = []; this.trail = []; this.ribbon = [];
    this.scarf = null; this.cam = null; this.t = 0; this.shake = 0; this.squash = 0; this.run = 0; this.puppet = new Puppet(); this.path = []; this.steps = []; this.petJoy = 0; this.petAt = null; this.turbo = 0; this.front = null; this.waves = []; this.booms = []; this.recoil = 0; this.aimBack = false; this.leave = null; this.moon = 0; this.smear = null; this.gangTilt = null; this.beastTilt = null; this.plank = 0; this.chute = 0; this.flash = 0;
  }

  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), dpr = Math.min(2, devicePixelRatio || 1) * (this.fine ?? 1);
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
  }

  /** Kommt das Gerät nicht mit, etwas gröber zeichnen (höchstens zweimal). */
  lighten() { if ((this.fine ?? 1) > 0.6) { this.fine = (this.fine ?? 1) * 0.8; this.resize(); } }

  /** Ikarus nahe der Sonne: Sie wird riesig, und der Bildrand glüht, je weicher das Wachs wird. */
  sunny(game, dt) {
    const a = game.active?.kind === 'flug' && !game.over ? game.active : null, l = a && game.line(game.rider.x), near = a ? clamp((l.y - game.rider.y - FLUG.sun * 0.35) / (FLUG.sun * 0.6), 0, 1) : 0; this.sunUp = (this.sunUp ?? 0) + (near - (this.sunUp ?? 0)) * (1 - Math.exp(-dt * 3)); if (this.sunUp < 0.02) return;
    const c = this.c, { w, h } = this, k = this.sunUp, x = w * 0.72, y = h * (0.3 - 0.22 * k), rad = h * (0.12 + 0.24 * k), g = c.createRadialGradient(x, y, rad * 0.5, x, y, rad * 2.6);
    c.save(); c.globalAlpha = k; g.addColorStop(0, 'rgba(255,214,100,.85)'); g.addColorStop(0.3, 'rgba(255,190,80,.4)'); g.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.translate(x, y); c.rotate(this.t * 0.15); c.fillStyle = '#ffc43d'; for (let i = 0; i < 14; i++) { c.rotate(TAU / 14); const long = rad * (i % 2 ? 1.5 : 1.32) + Math.sin(this.t * 4 + i) * rad * 0.05; c.beginPath(); c.moveTo(-rad * 0.17, rad * 0.94); c.quadraticCurveTo(rad * 0.1, rad * 1.2, 0, long); c.quadraticCurveTo(rad * 0.2, rad * 1.15, rad * 0.17, rad * 0.94); c.fill(); }
    const d = c.createRadialGradient(-rad * 0.25, -rad * 0.3, rad * 0.1, 0, 0, rad); d.addColorStop(0, '#fffbe0'); d.addColorStop(0.55, '#ffe27a'); d.addColorStop(1, '#ffb52e'); c.fillStyle = d; c.beginPath(); c.arc(0, 0, rad, 0, TAU); c.fill(); c.restore();
  }

  /** Der Bildrand glüht, je weicher das Wachs wird. */
  heat(game) {
    const c = this.c, { w, h } = this, hot = game.active?.kind === 'flug' && !game.over ? game.active.heat ?? 0 : 0;
    if (hot > 0.05) { const e = c.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.62); e.addColorStop(0, 'rgba(255,90,20,0)'); e.addColorStop(1, `rgba(255,90,20,${hot * (0.5 + 0.15 * Math.sin(this.t * 14))})`); c.fillStyle = e; c.fillRect(0, 0, w, h); }
  }

  /** Höhe in der Spielwelt zu einer Stelle auf dem Bildschirm. */
  worldY(py) { return this.cam ? this.cam.y + py * this.cam.viewH / this.h : 0; }

  // ---- Ereignisse ----

  onEvent(e, game) {
    const say = (text, sub, color = '#fff') => { this.texts = this.texts.filter(t => t.age > 0.25).slice(-1); this.texts.push({ text, sub, color, age: 0 }); };
    if (e.type === 'land') { this.squash = clamp(e.impact / 600, 0.2, 1); this.puff(e.x, e.y, 6 + e.impact / 50, 130); }
    if (e.type === 'jump') this.puff(e.x, e.y, 7, 90);
    if (e.type === 'crash') { this.puff(e.x, e.y, 26, 260); this.shake = 0.5; say('Autsch!', 'Tippen zum Aufstehen', '#ffd9d9'); }
    if (e.type === 'dismount') { this.puff(e.x, e.y, 22, 240); this.shake = 0.35; say('Gerettet!', e.kind ? 'Dein Reittier hat dich abgeworfen' : ({ free: 'Weiter geht’s, nur die Serie ist weg', rentier: 'Rudi trägt dich hinüber', schirm: 'Der Schirm fängt dich auf', mond: 'Die Steuerdüsen tragen dich hinüber', rakete: 'Die Rakete zündet noch einmal', kugel: 'Der Schneeball rollt einfach hinüber', griff: 'Die Bandagen ziehen dich heraus', duese: 'Der Rucksack zündet noch einmal', feder: 'Die Federn werfen dich hinüber', bahn: 'Das Polarlicht fängt dich auf' }[e.by] ?? 'Gerade noch geschafft')); if (e.kind) this.lost = { kind: e.kind, x: e.x, y: e.y, vx: 160, vy: -260, a: 0, age: 0 }; }
    if (e.type === 'power') {
      say(e.name + '!', 'Superkraft', '#8df0ff'); this.shake = e.kind === 'bruell' ? 0.9 : 0.3; this.puff(e.x, e.y, 18, 260); this.turbo = 1;
      if (e.kind === 'bruell') this.waves = [0, -0.14, -0.28, -0.42, -0.9, -1.04, -1.18].map(age => ({ age }));
    }
    if (e.type === 'shot') { this.recoil = 1; this.aimBack = e.back; for (let i = 0; i < 6; i++) this.add(e.x - (e.back ? -20 : 20), e.y - 42, (e.back ? 1 : -1) * (80 + Math.random() * 200) + game.rider.vx * 0.6, (Math.random() - 0.5) * 120, 0.5, 3 + Math.random() * 5, 'snow', 0); }
    if (e.type === 'blast') { this.booms.push({ x: e.x, y: e.y, age: 0 }); this.shake = Math.max(this.shake, 0.28); this.puff(e.x, e.y + 10, 12, 320); }
    if (e.type === 'rescue') { say('Rettungssprung!', 'Gerade noch entkommen', '#ffe066'); this.shake = 1; this.turbo = 1; this.puff(e.x, e.y, 60, 620); this.booms.push({ x: e.x, y: e.y - 10, age: 0 }); this.spring = { x: e.x, y: e.y, age: 0 }; }
    if (e.type === 'belly') { say('Bauchrutscher!', 'Festhalten, es geht weiter', '#8df0ff'); this.puff(e.x - 30, e.y, 34, 330); this.shake = 0.6; this.squash = 1; }
    if (e.type === 'bellyUp') this.puff(e.x, e.y, 18, 240);
    if (e.type === 'loop' && e.first) say('Looping!', 'Oben beim Stern tippen', '#ffe066');
    if (e.type === 'loopStar') { this.puff(e.x, e.y + 30, 10, 160); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; this.add(e.x, e.y + 30, Math.cos(a) * 300, Math.sin(a) * 300, 0.6, 3 + i % 3, ['#ffe26a', '#ff7ac8', '#7ff0ff'][i % 3], 60); } }
    if (e.type === 'helmet') { say('Helm sei Dank!', 'Weiter geht’s, nichts passiert', '#8df0ff'); this.shake = 0.5; this.puff(e.x, e.y, 26, 300); this.lid = { x: e.x, y: e.y - 60, vx: game.rider.vx * 0.55, vy: -460, a: 0, age: 0 }; }
    if (e.type === 'item' && e.id === 'werfer') this.tube = 0.9;
    if (e.type === 'item') { if (e.id !== 'pfeife') say(...{ magnet: ['Münzmagnet!', 'Er hält den ganzen Lauf'], doppel: ['Doppelte Münzen!', 'Den ganzen Lauf lang'], startrakete: ['Startrakete!', 'Und los!'], kanone: ['Volltreffer!', 'Die Lawine bleibt zurück'], werfer: ['Feuer!', 'Die Rakete findet ihr Ziel'], gleiter: ['Gleitschirm bereit!', 'Der nächste Sprung segelt doppelt so weit'], ladung: ['Volle Ladung!', 'Deine Superkraft ist bereit'] }[e.id], '#ffe066'); this.turbo = 1; this.puff(e.x, e.y, 24, 320); }
    if (e.type === 'cool' && this.proud <= 0) this.proud = 1.35; // Siegerlächeln in die Kamera
    if (e.type === 'skyAsk') say('Hoch hinaus?', 'Jetzt nach oben wischen', '#ffe066');
    if (e.type === 'skyUp') { say('Über die Wolken!', 'Tippen trägt dich noch höher', '#8df0ff'); this.turbo = 1; }
    if (e.type === 'cushion') { this.cushionAge = 0; for (let i = 0; i < 9; i++) this.add(e.x + (Math.random() - 0.5) * 70, e.y + 6, (Math.random() - 0.5) * 260 + game.rider.vx * 0.7, 60 + Math.random() * 120, 0.4 + Math.random() * 0.3, 3 + Math.random() * 5, 'snow', -120); }
    if (e.type === 'mount' && e.kind === 'duck' && (this.duckTold = (this.duckTold ?? 0) + 1) <= 3) say('Luftkissen!', 'In der Luft immer wieder tippen', '#8df0ff');
    if (e.type === 'gliderEnd') { say(e.sky ? 'Himmelssturz!' : 'Absprung!', e.sky ? 'Halten für viele Backflips' : 'Halten für einen Backflip', '#8df0ff'); this.leave = { x: e.x, y: e.y - 60, age: 0, saucer: this.saucer }; }
    if (e.type === 'mount' && e.kind === 'glider') { if (e.from) this.lost = { kind: e.from, x: e.x, y: e.y, vx: 160, vy: -120, a: 0, age: 0 }; this.turbo = 1; this.puff(e.x, e.y, 14, 220); say(e.saucer ? 'Du fliegst das Ufo!' : 'Tippen, tippen!', 'Jeder Tipp bringt dich höher', '#8df0ff'); }
    if (e.type === 'stomp') { this.puff(e.x, e.y, 30, 330); this.shake = Math.max(this.shake, 0.3); for (let i = 0; i < 12; i++) this.add(e.x, e.y - 6, (i - 5.5) * 70 + 200, -120 - Math.random() * 220, 0.7, 2 + Math.random() * 3, i % 2 ? '#ffe9a8' : '#b9a6ff', 500); }
    if (e.type === 'freeze') for (let i = 0; i < 18; i++) this.add(e.x + Math.random() * 200, e.y, (Math.random() - 0.5) * 160, -Math.random() * 260, 0.7, 2 + Math.random() * 3, i % 2 ? '#c9f7ff' : '#7fe0ee', 500);
    if (e.type === 'werkLos') { this.shake = Math.max(this.shake, e.good ? 0.35 : 0.15); this.puff(e.x, e.y, e.good ? 24 : 12, 320); if (e.good) { this.turbo = 1; this.booms.push({ x: e.x - 20, y: e.y - 24, age: 0.15 }); this.pops.push({ x: e.x + 60, y: e.y - 60, text: `Volle Feder! +${e.coins}`, color: '#ffe066', age: 0 }); } else if (e.slip) this.pops.push({ x: e.x + 40, y: e.y - 60, text: 'Überdreht!', color: '#ffd9d9', age: 0 }); }
    if (e.type === 'teufel') { say('Schachtelteufel!', 'Flieg durch das Glockenspiel', '#ffe066'); this.shake = 0.35; this.turbo = 1; for (let i = 0; i < 30; i++) this.add(e.x, e.y - 60, (Math.random() - 0.3) * 420, -200 - Math.random() * 560, 0.8 + Math.random() * 0.5, 4 + Math.random() * 4, ['#ff5a5a', '#ffe066', '#5aa8ff', '#7dff8a'][i % 4], 500); }
    if (e.type === 'rampe') { say('Durch die Ringe!', 'Mit Trick zählt es doppelt', '#ff9db4'); this.puff(e.x, e.y, 18, 240); }
    if (e.type === 'glocke') { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; this.add(e.x, e.y, Math.cos(a) * 170 + game.rider.vx * 0.6, Math.sin(a) * 170, 0.5, 3, i % 2 ? '#ffe066' : '#ffffff', 60); } }
    if (e.type === 'glockenAlle') say('Jingle Bells!', `Alle Glocken  +${e.coins} Münzen`, '#ffe066');
    if (e.type === 'ring') { this.pops.push({ x: e.x, y: e.y, text: e.trick ? `Trick im Ring! +${e.coins}` : `+${e.coins}`, color: e.trick ? '#7dff8a' : '#ff9db4', age: 0 }); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; this.add(e.x, e.y, Math.cos(a) * 220 + game.rider.vx * 0.8, Math.sin(a) * 260, 0.5, 4, i % 2 ? '#ff4a5e' : '#ffffff', 60); } }
    if (e.type === 'ringAlle') say('Alle Zuckerringe!', `+${e.coins} Münzen`, '#ff9db4');
    if (e.type === 'trommel') { this.pops.push({ x: e.x, y: e.y - 20, text: e.good ? `Bumm! +${e.coins}` : 'Dong', color: e.good ? '#ffe066' : '#ffffff', age: 0 }); this.puff(e.x, e.y, e.good ? 16 : 8, 220); this.shake = Math.max(this.shake, e.good ? 0.25 : 0.12); if (e.i === 0 && !this.drummed) { this.drummed = true; say('Trommelwirbel!', 'Tipp genau beim Aufprall', '#ffe066'); } }
    if (e.type === 'katze') say('Miau?!', 'Eine Riesenkatze schaut in die Kugel', '#ffc27a');
    if (e.type === 'schuetteln') { say('Sie rüttelt die Kugel!', 'Alles schwebt: Tippen stößt dich hoch', '#8df0ff'); this.shake = 1.3; this.flash = Math.max(this.flash || 0, 0.35); this.puff(e.x, e.y, 40, 420); }
    if (e.type === 'landen') say('Schwerelos gelandet!', 'Die Katze winkt zum Abschied', '#ffc27a');
    if (e.type === 'geyser') { say('Geysir!', 'Halten für Backflips', '#ffd25a'); this.shake = 0.3; this.turbo = 1; for (let i = 0; i < 26; i++) this.add(e.x + (Math.random() - 0.5) * 40, e.y - 10, (Math.random() - 0.3) * 260, -200 - Math.random() * 620, 0.6 + Math.random() * 0.5, 3 + Math.random() * 5, ['#ffd25a', '#ff8a24', 'snow'][i % 3], 700); }
    if (e.type === 'boost') { this.turbo = 1; this.puff(e.x, e.y, 14, 200); }
    if (e.type === 'trick') say(e.name, `+${e.points}${e.clean ? '  perfekt' : ''}${this.turbo === 1 ? '  Turbo!' : ''}`, e.clean ? '#ffe066' : '#fff');
    if (e.type === 'stuntStart' && e.id === 'grab') for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, v = 170 + (i % 2) * 110; this.add(e.x, e.y - 30, Math.cos(a) * v + game.rider.vx * 0.9, Math.sin(a) * v + game.rider.vy * 0.8, 0.45, 3 + (i % 3), ['#ffe26a', '#8df0ff', '#ffffff'][i % 3], 60); }
    if (e.type === 'stuntStart' && e.big) { this.texts = []; this.shake = Math.max(this.shake, 0.2); this.booms.push({ x: e.x, y: e.y - 34, age: 0.12 }); const cols = e.id === 'kreisel' || e.id === 'jongleur' ? ['#8df0ff', '#ffffff', '#2f8fe6'] : ['#ffe26a', '#ff8a1f', '#d8301a']; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, v = 200 + (i % 2) * 130; this.add(e.x, e.y - 34, Math.cos(a) * v + game.rider.vx * 0.9, Math.sin(a) * v + game.rider.vy * 0.8, 0.5, 3 + (i % 3), cols[i % 3], 60); } }
    if (e.type === 'tooLow' && (this.lowTold = (this.lowTold ?? 0) + 1) <= 3) say('Zu niedrig!', 'Der große Trick braucht einen höheren Sprung', '#ffd9d9');
    if (e.type === 'stuntEnd' && e.id === 'wirbel') { this.booms.push({ x: e.x, y: e.y - 40, age: 0 }); this.shake = Math.max(this.shake, 0.25); for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, v = 160 + Math.random() * 300; this.add(e.x, e.y - 40, Math.cos(a) * v + game.rider.vx * 0.8, Math.sin(a) * v + game.rider.vy * 0.6, 0.45 + Math.random() * 0.4, 2.5 + Math.random() * 4, ['#ffe26a', '#ff8a1f', '#d8301a'][i % 3], 200); } }
    if (e.type === 'stunt') { say(e.name + '!', `+${e.coins} Münzen  Turbo!`, '#ffe066'); for (let i = 0; i < 14; i++) this.add(e.x, e.y - 30, (Math.random() - 0.3) * 360 + game.rider.vx * 0.6, -80 - Math.random() * 260, 0.6, 2.5 + Math.random() * 2, i % 3 ? '#ffd94f' : '#fff6cf', 420); }
    if (e.type === 'secret' || e.type === 'secretEnd') { this.flash = e.type === 'secret' ? 1.15 : 0.8; this.cam = null; this.pops = []; this.trail = []; this.ribbon = []; this.scarf = null; this.path = []; this.steps = []; this.parts = []; this.turbo = 1; }
    if (e.type === 'secret') say(`${SECRETS[e.kind].name}!`, 'Geheimer Ort entdeckt', '#ffe066');
    if (e.type === 'showStart' && e.ort) { say(e.ort === 'bruecke' ? 'Kaputte Brücke!' : e.ort === 'tor' ? `${placeName(e.ort, game.map)}: Tor zu!` : `Ein ${placeName(e.ort, game.map)} schläft!`, 'Tippe jetzt auf deine Superkraft', '#ffe066'); for (let i = 0; i < 18; i++) this.add(e.x, e.y, Math.cos(i / 18 * TAU) * 260 + game.rider.vx * 0.7, Math.sin(i / 18 * TAU) * 260, 0.6, 4, '#ffe066', 0); }
    if (e.type === 'ortStart') { say(`${e.name}!`, game.ort.hint, '#8df0ff'); this.turbo = Math.max(this.turbo, 0.7); this.squash = 0.6; }
    if (e.type === 'ortHit') {
      const r = game.rider, cols = ORT_TONE[e.kind] ?? ['#ffe066', '#ffffff']; this.pops.push({ x: r.x + 40, y: r.y - 70, text: ['Gut!', 'Stark!', 'Perfekt!'][e.n - 1], color: '#7dff8a', age: 0 }); this.shake = Math.max(this.shake, 0.16);
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, v = 150 + (i % 3) * 90; this.add(r.x, r.y - 26, Math.cos(a) * v + r.vx * 0.8, Math.sin(a) * v, 0.6, 3 + i % 4, cols[i % cols.length], 160); }
      if (e.fx === 'knall') this.booms.push({ x: r.x - 20, y: r.y + 4, age: 0 }); if (e.fx === 'schuss') { this.recoil = 1; this.booms.push({ x: r.x + 260, y: r.y - 60, age: 0 }); } if (e.fx === 'planken') this.waves.push({ age: 0 }, { age: -0.14 }, { age: -0.28 }); if (e.fx === 'staub' || e.fx === 'schnee') this.puff(r.x, r.y, 20, 260); if (e.fx === 'klang' || e.fx === 'steine') { this.toll = 0.4; this.tolls.push({ age: 0 }, { age: -0.15 }); }
    }
    if (e.type === 'ortMiss' && !e.soft) { this.pops.push({ x: game.rider.x + 40, y: game.rider.y - 70, text: 'Daneben', color: '#ffd9d9', age: 0 }); this.puff(e.x, e.y, 10, 160); }
    if (e.type === 'ortGate') { if (e.solved && ['spreng', 'um'].includes(e.how)) { this.shake = 0.8; this.booms.push({ x: this.ortX = e.x, y: e.y - 90, age: 0 }); this.shards(e.x, e.y - 90, 24, 520); this.puff(e.x, e.y, 30, 380); } else this.shake = Math.max(this.shake, 0.3); }
    if (e.type === 'ortDone') { say(e.solved ? `${e.name} geschafft!` : 'Gerade so durch!', `${e.good} von ${e.of} gelöst  +${e.coins} Münzen`, e.solved ? '#ffe066' : '#fff'); if (e.solved) { this.turbo = 1; for (let i = 0; i < 30; i++) this.add(e.x, e.y - 40, (Math.random() - 0.3) * 460 + game.rider.vx * 0.6, -120 - Math.random() * 340, 0.9, 4 + Math.random() * 4, ['#ffe066', '#ff8fa3', '#8df0ff', '#9dff8a'][i % 4], 420); } }
    if (e.type === 'ortPast' && game.charge >= 1) say('Vorbei!', 'Nächstes Mal vorher auf die Superkraft tippen', '#fff');
    if (e.type === 'showStart' && !e.ort) { say('Paradestrecke!', e.used ? `${e.name} hält länger` : `${e.name} ist bereit`, '#ffe066'); this.turbo = Math.max(this.turbo, 0.6); for (let i = 0; i < 18; i++) this.add(e.x, e.y, Math.cos(i / 18 * TAU) * 260 + game.rider.vx * 0.7, Math.sin(i / 18 * TAU) * 260, 0.6, 3 + Math.random() * 2, i % 2 ? '#ffe066' : '#ffffff', 200); }
    if (e.type === 'deckAhead' && e.first) say(this.look.deck.warn, 'Drüberspringen oder einbrechen', '#8df0ff');
    if (e.type === 'towerAhead' && e.first) say(this.look.tower + '!', 'An der Schanze springen führt hinauf', '#8df0ff');
    if (e.type === 'cloudOn') { this.puff(e.x, e.y, 26, 260); this.squash = Math.max(this.squash ?? 0, 0.6); }
    if (e.type === 'cloudDone') { say('Wolken-Surfer!', `+${e.coins} Münzen  Turbo!`, '#8df0ff'); this.puff(e.x, e.y, 30, 380); }
    if (e.type === 'towerTop') say('Ganz oben!', 'Bonusweg voller Münzen', '#ffe066');
    if (e.type === 'towerDone') { say('Hochweg geschafft!', `+${e.coins} Münzen  Turbo!`, '#ffe066'); for (let i = 0; i < 20; i++) this.add(e.x, e.y - 40, (Math.random() - 0.3) * 420 + game.rider.vx * 0.6, -100 - Math.random() * 300, 0.8, 2.5 + Math.random() * 2.5, ['#ffd94f', '#ffffff', '#8df0ff'][i % 3], 460); }
    if (e.type === 'mount' && e.kind === 'racer') { say('Raketenschlitten!', 'Festhalten!', '#ffb14f'); this.shake = 0.6; this.turbo = 1; this.puff(e.x + 60, e.y, 34, 420); this.shards(e.x + 70, e.y - 40, 12, 420); }
    if (e.type === 'raceEnd') { this.lost = { kind: 'racer', x: e.x + 20, y: e.y, vx: 1500, vy: -520, a: -0.35, age: 0 }; say('Abgesprungen!', 'Der Schlitten fliegt weiter', '#8df0ff'); this.puff(e.x, e.y, 16, 240); }
    if (e.type === 'plunge') { say('Tiefer Fall!', 'Halten für viele Backflips', '#8df0ff'); this.turbo = 1; }
    if (e.type === 'plungeEnd') { this.shake = 0.9; this.puff(e.x, e.y, 60, 520); say(`${e.meters} m tief gefallen!`, 'Weich gelandet  Turbo!', '#ffe066'); }
    if (e.type === 'petHelp') { this.petJoy = 0.6; if (e.tx && this.petAt) for (let i = 0; i < 26; i++) { const f = 0.35 + Math.random() * 0.25; this.add(this.petAt.x + 20, this.petAt.y, (e.tx - this.petAt.x) / f * (0.7 + Math.random() * 0.4) + game.rider.vx * 0.3, (e.ty - 20 - this.petAt.y) / f + (Math.random() - 0.5) * 90, f, 4 + Math.random() * 6, ['#ffd25a', '#ff8a24', '#e8480f'][i % 3], 0); } }
    if (e.type === 'crack') { this.shake = Math.max(this.shake, 0.22); this.shards(e.x, e.y, 6, 160); }
    if (e.type === 'breakIn') { this.shake = 0.7; this.shards(e.x + 40, e.y + 20, 34, 420); say(this.look.deck.enter, 'Viele Münzen, aber eng', '#ffe066'); }
    if (e.type === 'climbOut') this.turbo = 1;
    if (e.type === 'leap') { say('Riesensprung!', 'Halten für Backflips', '#8df0ff'); this.turbo = 1; this.shake = Math.max(this.shake, 0.25); this.puff(e.x, e.y, 24, 340); }
    if (e.type === 'flap') this.puff(e.x - 10, e.y - (game.rider.saucer ? -14 : 60), 5, 120);
    if (e.type === 'surge') { say('Die Lawine holt auf!', 'Brüll sie zurück', '#ffd9d9'); this.shake = 0.6; }
    if (e.type === 'showDone') { say('Paradestrecke geschafft!', `+${e.coins} Münzen  Turbo!`, '#ffe066'); for (let i = 0; i < 26; i++) this.add(e.x, e.y - 40, (Math.random() - 0.3) * 460 + game.rider.vx * 0.6, -120 - Math.random() * 340, 0.8, 2.5 + Math.random() * 2.5, ['#ffd94f', '#ffffff', '#ff8fc7'][i % 3], 460); }
    if (e.type === 'gap') say(this.map.gap, `+${e.points}`);
    if (e.type === 'smash') { this.chunks(e.x, e.y); if (e.roar) return; this.shake = 0.3; if (game.active?.kind !== 'werfer') say('Zertrümmert!', `+${e.points}`); }
    if (e.type === 'hit') this.chunks(e.x, e.y);
    if (e.type === 'coin') for (let i = 0; i < 5; i++) this.add(e.x, e.y, (hash(i + this.t) - 0.5) * 220 + game.rider.vx * 0.6, -hash(i * 3 + this.t) * 200, 0.4, 2.5, '#ffd94f', 0);
    if (e.type === 'gangAhead') { say(`${e.name}!`, e.first ? 'Spring über ihre Bälle' : 'Sie sind wieder da', '#ffd9d9'); }
    if (e.type === 'gangDodge') { if (e.first) say('Ausgewichen!', 'Wirf zurück: Knopf unten rechts', '#8df0ff'); this.splash(e.x, e.y + 20, 8, 200); }
    if (e.type === 'gangSplat') { say('Volltreffer!', 'Das bremst dich aus', '#ffd9d9'); this.shake = 0.6; this.splash(e.x, e.y, 34, 420, game.rider.vx * 0.7); this.smear = Array.from({ length: 6 }, (_, i) => ({ x: 0.12 + Math.random() * 0.76, y: 0.08 + Math.random() * 0.6, s: 0.07 + Math.random() * 0.1, a: Math.random() * TAU, age: -i * 0.02 })); }
    if (e.type === 'gangThrow') this.splash(e.x - 50, e.y - 30, 7, 160, game.rider.vx * 0.7);
    if (e.type === 'gangHit') { this.shake = Math.max(this.shake, 0.25); this.splash(e.x, e.y, 26, 380, game.rider.vx * 0.9); }
    if (e.type === 'gangMiss') say('Daneben!', 'Wirf, wenn sie ausholen', '#ffd9d9');
    if (e.type === 'raupeAhead') { say(`${e.name}!`, e.first ? 'Spring über ihre Haufen' : 'Da ist sie wieder', '#ffd9d9'); this.shake = 0.5; }
    if (e.type === 'raupeDump') this.puff(e.x, e.y, 14, 200);
    if (e.type === 'raupeHeap') { if (!e.smash) say('Mitten hinein!', 'Das bremst dich aus', '#ffd9d9'); this.shake = 0.45; this.splash(e.x, e.y, 36, 460, game.rider.vx * 0.6); }
    if (e.type === 'raupeClear' && e.left && game.raupe.met < 2) say('Drüber!', e.left === 1 ? 'Noch ein Haufen' : `Noch ${e.left} Haufen`, '#8df0ff');
    if (e.type === 'raupeRamp') { say('Die Rampe ist unten!', 'Fahr hinauf aufs Dach', '#ffe066'); this.plank = 0; }
    if (e.type === 'raupeRoof') { this.texts = []; this.puff(e.x, e.y, 10, 160); this.squash = Math.max(this.squash, 0.5); }
    if (e.type === 'raupeEarly') say('Zu früh!', 'Erst auf dem Knopf tippen', '#ffd9d9');
    if (e.type === 'raupeShake') { say('Abgeschüttelt!', 'Versuch es gleich noch einmal', '#ffd9d9'); this.shake = 0.7; this.puff(e.x, e.y, 20, 300); }
    if (e.type === 'raupeHit') { this.shake = 0.6; this.shards(e.x, e.y, 14, 380); say('Treffer!', 'Noch eine Rakete', '#ffe066'); }
    if (e.type === 'raupeFlee') say('Sie fährt davon!', 'Beim nächsten Mal erwischst du sie', '#fff');
    if (e.type === 'raupeBust') { this.shake = 1; this.turbo = 1; this.booms.push({ x: e.x, y: e.y - 70, age: 0 }); this.shards(e.x, e.y - 80, 26, 520); this.puff(e.x, e.y - 40, 40, 460); }
    if (e.type === 'sturmAhead') say(`${e.name}!`, e.first ? 'Lass dich hochwirbeln' : 'Er kommt genau auf dich zu', '#ffe066');
    if (e.type === 'sturmIn') { this.texts = []; this.shake = 0.4; this.puff(e.x, e.y, 20, 300); }
    if (e.type === 'sturmOut') { this.turbo = 1; this.shake = 0.3; this.puff(e.x, e.y, 26, 420); }
    if (e.type === 'sturmSpit') { say('Ausgespuckt!', 'Tippe, wenn du nach vorn schwingst', '#ffd9d9'); this.puff(e.x, e.y, 26, 340); }
    if (e.type === 'gondelAhead') say('Gondel-Schaukel!', 'Spring an die Stange', '#ffe066');
    if (e.type === 'gondelGrab') { if (!e.i) this.texts = []; this.puff(e.x, e.y - 58, 6, 90); }
    if (e.type === 'gondelDone') { this.turbo = 1; this.puff(e.x, e.y, 20, 320); }
    if (e.type === 'gondelDrop') say(e.early ? 'Losgelassen!' : 'Abgerutscht!', 'Beim Schwung nach vorn loslassen', '#ffd9d9');
    if (e.type === 'burst') { say('Bumm!', 'Die Lawine fliegt zurück', '#8df0ff'); this.shake = 1; this.booms.push({ x: e.x, y: e.y - 40, age: 0 }); this.splash(e.x, e.y - 40, 60, 620, game.rider.vx * 0.8); this.puff(e.x, e.y - 20, 50, 520); }
    if (e.type === 'chime') { this.tolls.push({ age: 0 }, { age: -0.1 }); this.toll = 0.4; this.shake = Math.max(this.shake, 0.3); say('Dong!', `Multiplikator ×${e.mult}`, '#ffe066'); }
    if (e.type === 'skim') say('Tiefflug!', 'Dicht über dem Schnee bist du am schnellsten', '#8df0ff');
    if (e.type === 'sunWarn') { say('Zu nah an der Sonne!', 'Das Wachs wird weich, flieg tiefer', '#ffb04a'); this.shake = Math.max(this.shake, 0.3); }
    if (e.type === 'molten') { say('Die Flügel schmelzen!', 'Halten für Saltos', '#ff9a5a'); this.shake = 0.7; for (let i = 0; i < 40; i++) this.add(e.x - 20 + (Math.random() - 0.5) * 60, e.y - 40 + (Math.random() - 0.5) * 50, game.rider.vx * 0.5 + (Math.random() - 0.5) * 420, -Math.random() * 300, 1.3, 3 + Math.random() * 5, ['#fff8e2', '#ffd25a', '#ff9a2e'][i % 3], 260); }
    if (e.type === 'maneuver') { this.turbo = Math.max(this.turbo, 0.7); this.texts = []; }
    if (e.type === 'maneuverDone') for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; this.add(e.x, e.y - 30, game.rider.vx * 0.6 + Math.cos(a) * 260, Math.sin(a) * 260, 0.6, 3 + i % 3, i % 2 ? '#ffe066' : '#ffffff', 60); }
    if (e.type === 'dazzle') { this.shake = Math.max(this.shake, 0.5); this.turbo = 1; say('Lichtblitz!', 'Die Lawine ist geblendet', '#8dffd8'); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; this.add(e.x, e.y - 20, Math.cos(a) * 420, Math.sin(a) * 420, 0.7, 3 + i % 4, ['#5dffc0', '#b48cff', '#ffffff'][i % 3], 40); } }
    if (e.type === 'iceTrack') { this.puff(e.x + 60, e.y + 10, 10, 160); say('Zeichne deine Bahn!', 'Mit dem Finger hoch und runter', '#9ff0ff'); }
    if (e.type === 'thaw') { this.shake = Math.max(this.shake, 0.7); say('Klirr!', 'Die Lawine zerspringt', '#9ff0ff'); }
    if (e.type === 'melt') { for (let i = 0; i < 16; i++) this.add(e.x + (Math.random() - 0.5) * 40, e.y - 10 - Math.random() * 30, (Math.random() - 0.5) * 260, -80 - Math.random() * 240, 0.5 + Math.random() * 0.3, 3 + Math.random() * 4, ['#ffe26a', '#ff8a1f', '#d8301a'][i % 3], 500); }
    if (e.type === 'boing') { this.puff(e.x, e.y, 8, 160); this.squash = Math.max(this.squash, 0.8); for (let i = 0; i < 12; i++) this.add(e.x, e.y - 6, (i - 5.5) * 50 + game.rider.vx * 0.5, -140 - Math.random() * 220, 0.7, 2.5 + Math.random() * 2, ['#ff6b9d', '#ffe066', '#5fd6ff', '#7dff8a'][i % 4], 420); }
    if (e.type === 'surfNear') say('Spring auf die Lawine!', 'Jetzt tippen', '#ffe066', this.texts = []);
    if (e.type === 'surfOn') { this.texts = []; this.turbo = 1; this.shake = 0.5; this.puff(e.x, e.y, 30, 420); }
    if (e.type === 'surfFlip') { this.pops.push({ x: e.x, y: e.y - 50, text: `+${e.points}`, color: '#ffe066', age: 0 }); this.puff(e.x, e.y + 6, 16, 260); }
    if (e.type === 'surfMiss') this.pops.push({ x: e.x, y: e.y - 50, text: 'Zu früh!', color: '#ffd9d9', age: 0.2 });
    if (e.type === 'surfDone') { this.turbo = 1; this.shake = 0.6; this.puff(e.x, e.y, 40, 520); }
    if (e.type === 'walAhead') { say('Was rumpelt da?', 'Das Eis knackt …', '#8df0ff'); this.shake = 0.9; }
    if (e.type === 'walUp') { this.shake = 1; this.puff(e.x, e.y, 60, 620); this.shards(e.x, e.y, 30, 700); }
    if (e.type === 'walIn') { this.flash = 1; say('Verschluckt!', 'Im Bauch des Riesenwals', '#ffb3e6'); }
    if (e.type === 'walOut') { this.flash = 0.9; this.turbo = 1; this.shake = 0.8; say('Hatschi!', 'Der Wal pustet dich hinaus', '#8df0ff'); }
    if (e.type === 'portalAhead') say('Ein Portal!', `Spring hindurch: ${e.name}`, '#c9a6ff');
    if (e.type === 'portalMiss') say('Knapp vorbei!', 'Gleich kommt noch eins', '#ffd9d9');
    if (e.type === 'portalIn') { this.flash = 1.2; say(`${e.name}!`, 'Kleiner Ausflug', '#c9a6ff'); }
    if (e.type === 'portalOut') { this.flash = 1.2; say('Wieder zu Hause!', this.map.name, '#8df0ff'); }
    if (e.type === 'pizzaAhead') say('Pizzabote!', 'Schnapp dir die Tasche, dann rechts auf die Pizza tippen', '#ffe066');
    if (e.type === 'pizzaBag') { say('Vier Lieferungen!', 'Mach dich bereit: gleich kommt die erste Hütte', '#ffe066'); this.puff(e.x, e.y, 14, 200); }
    if (e.type === 'pizzaFed') { this.pops.push({ x: e.x, y: e.y - 60, text: `${e.good ? 'Perfekt! ' : ''}+${e.tip}`, color: '#ffe066', age: 0 }); for (let i = 0; i < 12; i++) this.add(e.x, e.y, (Math.random() - 0.5) * 260, -Math.random() * 260, 0.7, 3 + Math.random() * 3, i % 2 ? '#ffd25a' : '#ff6b5a', 420); }
    if (e.type === 'pizzaMiss') this.pops.push({ x: e.x, y: e.y - 190, text: 'Hunger!', color: '#ffd9d9', age: 0 });
    if (e.type === 'pizzaLost') this.puff(e.x, e.y, 10, 160);
    if (e.type === 'pizzaDone') say(e.fed === e.of ? 'Alle satt!' : `${e.fed} von ${e.of} beliefert`, `${e.tip} Münzen Trinkgeld`, e.fed ? '#ffe066' : '#ffd9d9');
    if (e.type === 'ballonAhead') say('Ballon-Hüpfen!', 'Spring auf den ersten Ballon', '#ffe066');
    if (e.type === 'ballonHop') { if (!e.i) { this.texts = []; say('Boing!', 'Dazwischen ist Zeit für einen Salto', '#8df0ff'); } this.puff(e.x, e.y, 10, 170); this.squash = Math.max(this.squash, 0.7); }
    if (e.type === 'ballonDone') { this.turbo = 1; this.puff(e.x, e.y, 20, 320); }
    if (e.type === 'ballonSlip') say('Abgerutscht!', 'Komm gerade auf dem Ballon an', '#ffd9d9');
    if (e.type === 'taxiIn') { if (e.on < e.of) say(`${e.name} steigt ein!`, e.first ? 'Fängt einen Sturz für dich ab' : `${e.on} von ${e.of} an Bord`, '#8df0ff'); this.puff(e.x, e.y, 8, 140); }
    if (e.type === 'taxiOut') { for (let i = 0; i < e.lost; i++) this.hops.push({ x: e.x - 20 - i * 16, y: e.y - 30, vx: game.rider.vx * 0.55 - i * 50, vy: game.rider.vy * 0.4 - 380 - i * 60, a: 0, age: 0 }); if (!e.all) { say('Gerettet!', e.left ? `Noch ${e.left} an Bord` : 'Das Taxi ist wieder leer', '#8df0ff'); this.shake = 0.3; } }
    if (e.type === 'fever') { say('Punkterausch!', 'Alles zählt doppelt', '#ff9df0'); this.turbo = 1; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, v = 200 + (i % 3) * 90; this.add(e.x, e.y - 30, Math.cos(a) * v + game.rider.vx * 0.9, Math.sin(a) * v + game.rider.vy * 0.8, 0.7, 3 + i % 3, ['#ff9df0', '#ffe066', '#ffffff'][i % 3], 60); } }
    if (e.type === 'feverEnd') say('Rausch vorbei', 'Drei perfekte Tricks bringen ihn zurück', '#fff');
    if (e.type === 'ufoAhead') say('Ein Ufo!', 'Grün: springen. Violett: unten bleiben', '#b6ff9a');
    if (e.type === 'ufoDodge' && game.ufo.met < 2) say('Daneben!', e.left === 1 ? 'Noch einmal ausweichen' : `Noch ${e.left}-mal ausweichen`, '#8df0ff');
    if (e.type === 'ufoCatch') { say('Eingefangen!', e.lost ? `${e.lost} Münzen weg` : 'Festhalten', '#ffd9d9'); this.shake = 0.4; }
    if (e.type === 'ufoDown') { this.shake = 0.8; this.booms.push({ x: e.x, y: e.y - 20, age: 0 }); this.shards(e.x, e.y - 20, 18, 460); }
    if (e.type === 'ufoFlee') say('Es fliegt davon!', 'Beim nächsten Mal erwischst du es', '#fff');
    if (e.type === 'gangFlee') say('Sie hauen ab!', 'Beim nächsten Mal erwischst du sie', '#fff');
    if (e.type === 'gangBust') { this.shake = 0.8; this.turbo = 1; this.booms.push({ x: e.x, y: e.y - 40, age: 0 }); this.splash(e.x, e.y - 30, 50, 560, game.rider.vx * 0.9); this.shards(e.x, e.y - 30, 12, 420); this.lost = { kind: 'gang', x: e.x + 20, y: e.y - 20, vx: game.rider.vx + 260, vy: game.rider.vy - 620, a: 0, age: 0 }; }
    if (e.type === 'gem') { const col = GEMS[e.gem].color; this.pops.push({ x: e.x, y: e.y, text: `+${e.value}`, color: col, age: 0 }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, v = 130 + (i % 3) * 70; this.add(e.x, e.y, Math.cos(a) * v + game.rider.vx * 0.75, Math.sin(a) * v, 0.55, 2.5 + i % 3, i % 3 ? col : '#ffffff', 120); } }
    if (e.type === 'over') { this.shake = e.reason === 'avalanche' ? 0.9 : 0.4; }
  }

  /** Spritzer vom Ball der Gang, in den Farben der Map. */
  splash(x, y, n, v, vx = 0) { const cols = BALL[this.map.id] ?? BALL.berg; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, k = v * (0.3 + Math.random() * 0.7); this.add(x, y, Math.cos(a) * k + vx, Math.sin(a) * k - v * 0.3, 0.45 + Math.random() * 0.45, 3 + Math.random() * 6, cols[i % cols.length], 800); } }

  add(x, y, vx, vy, life, size, color, g = 500) { if (this.parts.length < 280) this.parts.push({ x, y, vx, vy, life, max: life, size, color, g }); }
  puff(x, y, n, v) { for (let i = 0; i < n; i++) this.add(x + (Math.random() - 0.5) * 34, y - 3, (Math.random() - 0.35) * v * 1.6, -Math.random() * v, 0.35 + Math.random() * 0.5, 3 + Math.random() * 7, 'snow', 380); }
  shards(x, y, n, v) { for (let i = 0; i < n; i++) this.add(x + (Math.random() - 0.5) * 150, y, (Math.random() - 0.3) * v, -Math.random() * v * 0.7, 0.9, 3 + Math.random() * 6, this.look.deck.floor[i % 2], 1000); }
  chunks(x, y) { for (let i = 0; i < 16; i++) this.add(x, y - 14, 150 + Math.random() * 420, -Math.random() * 420, 0.8, 4 + Math.random() * 6, i % 3 ? 'rock' : 'snow', 1100); }

  // ---- Bild ----

  /** mode: 'menu' | 'run' */
  draw(game, dt, board, mode = 'run', hero = {}) {
    const c = this.c, r = game.rider, w = game.surface;
    this.t += dt; this.dt = dt;
    const pal = this.pal = paletteAt(game.stats.distance, timesOf(this.look));
    const inside = game.hidden && game.hidden.kind !== 'portal'; if (inside) { pal.tint = game.hidden.kind === 'wal' ? [255, 214, 232] : [255, 255, 255]; pal.night = 0; }
    this.updateCamera(game, dt, mode);
    const { x: cx, y: cy, viewH } = this.cam, scale = this.h / viewH, viewW = this.w / scale;

    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.moon += clamp((game.active?.kind === 'mond' && !game.over ? 1 : 0) - this.moon, -dt * 0.8, dt * 1.6);
    if (inside) this.cave(pal, cx, game.hidden.kind === 'wal');
    else { this.sky(pal); this.sunny(game, dt); this.behind = game.toys?.cat ? () => catBehind(this, game) : null; this.mountains(pal, cx); }
    if (this.moon > 0) { const g = c.createLinearGradient(0, this.h * 0.3, 0, this.h * 0.75); g.addColorStop(0, 'rgba(43,35,112,0)'); g.addColorStop(1, `rgba(43,35,112,${0.5 * this.moon})`); c.fillStyle = g; c.fillRect(0, 0, this.w, this.h); }

    let sx = 0, sy = 0;
    if (this.shake > 0 && !this.calm) { this.shake -= dt; const m = Math.max(0, this.shake) * 14; sx = (Math.random() - 0.5) * m; sy = (Math.random() - 0.5) * m; }
    const k = scale * this.dpr;
    c.setTransform(k, 0, 0, k, (-cx + sx) * k, (-cy + sy) * k);

    this.gapsBack(w, pal, cx, viewW, cy, viewH);
    this.decor(w, pal, cx, viewW);
    this.shows(w, cx, viewW);
    this.omens(w, cx, viewW);
    this.whale(game, cx, viewW); this.pizzaHuts(game, cx, viewW); ortBack(this, game, cx, viewW);
    this.terrain(w, pal, cx, viewW, cy, viewH);
    this.objects(w, pal, cx, viewW); toys(this, game, cx, viewW, false);
    this.ramps(w, cx, viewW);
    this.kickers(w, cx, viewW);
    this.rings(w, cx, viewW); this.on = r; this.high(w, cx, viewW);
    this.decks(w, pal, cx, viewW, cy, viewH);
    this.updateTrails(game, dt, board.colors);
    this.roar(r, dt); this.bell(game, dt);
    if (r.plunge && !r.plunge.sky) this.clouds(r, false); this.skyClouds(w, cx, cy, viewW, viewH, false); this.hangClouds(w, cx, viewW);
    if (game.gang) this.gang(game.gang, r, dt);
    if (game.raupe) this.groomer(game.raupe, r, dt);
    if (game.ballons?.here) this.balloons(game.ballons, cx, viewW); this.taxi(game, dt);
    if (game.fever && dt && r.state !== 'dead' && Math.random() < dt * 46) this.add(r.x - 10 + (Math.random() - 0.5) * 40, r.y - 10 - Math.random() * 60, r.vx * 0.4, -30 - Math.random() * 60, 0.7, 2 + Math.random() * 3, Math.random() < 0.5 ? '#ff9df0' : '#ffe066', 30);
    if (game.gondel?.here) this.gondolas(game.gondel, cx, viewW); if (game.ufo) this.ufo(game.ufo, r, dt); if (game.sturm?.here) this.twister(game.sturm, r, false);
    if (game.surfer?.open) this.tag(r.x - 30, r.y - 104 + Math.sin(this.t * 9) * 7, '◀', '#ffe066', 44);
    if (game.surfer?.here) this.avalanche(game, cx, cy, viewH, dt); this.portals(game, cx, viewW, false); this.spout(w, game, dt);
    this.gates(w, cx, viewW, false); this.player(game, dt, board.id, mode, hero); this.gates(w, cx, viewW, true); ortFront(this, game, cx, viewW); toys(this, game, cx, viewW, true); this.portals(game, cx, viewW, true); this.pizzas(game, dt); this.pops = this.pops.filter(p => (p.age += dt) < 0.9); for (const p of this.pops) { c.globalAlpha = clamp((0.9 - p.age) * 4, 0, 1); this.tag(p.x, p.y - 30 - p.age * 60, p.text, p.color, 30); c.globalAlpha = 1; }
    this.beam(game, dt); if (game.gang) this.gangBalls(game.gang);
    if (game.sturm?.here) this.twister(game.sturm, r, true); if (game.ufo) this.ufoRings(game.ufo, r);
    for (const h of w.huts) if (h.x > cx - 160 && h.x < cx + viewW + 160) this.at(h.x, h.y + 8, () => art.rocketHut(c), Math.atan(w.slopeAt(h.x))); // vor dem Fahrer: Er verschwindet darin und kommt im Schlitten heraus
    this.particles(pal, dt);
    if (r.plunge && !r.plunge.sky) this.clouds(r, true); this.skyClouds(w, cx, cy, viewW, viewH, true);
    if (!game.hidden && !game.free && !game.surfer?.here) this.avalanche(game, cx, cy, viewH, dt);

    const world = c.getTransform();
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (Math.min(...pal.tint) < 254) { c.globalCompositeOperation = 'multiply'; c.fillStyle = rgb(pal.tint); c.fillRect(0, 0, this.w, this.h); c.globalCompositeOperation = 'source-over'; }
    if (pal.night > 0.15) { c.setTransform(world); this.lights(game, pal, cx, viewW); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); }
    if (game.active?.kind === 'werk' && game.active.wind != null && !game.over) { c.setTransform(world); this.winder(game); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); }
    if (game.ort?.here) { c.setTransform(world); ortTasks(this, game); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); }
    this.heat(game); this.streaks(game, dt);
    if (!inside && !game.above) { this.snowfall(dt, r, mode, game.toys?.floating); if (this.look.dome) dome(this, game); }
    if (this.flash > 0) { this.flash -= dt * 1.6; c.fillStyle = `rgba(255,255,255,${clamp(this.flash, 0, 1)})`; c.fillRect(0, 0, this.w, this.h); }
    this.smears(dt);
    if (mode === 'run') this.captions(dt);
  }

  /** Hintergrund eines geheimen Orts: ein breites Bild, das langsam vorbeizieht und sich am Rand spiegelt. */
  cave(pal, cx, belly) {
    const c = this.c, im = belly ? art.images.walbauch : art.images.secret, { w, h } = this;
    c.fillStyle = '#1a1430'; c.fillRect(0, 0, w, h);
    if (im) {
      const k = h * 1.04 / im.height, step = im.width * k, x = cx * 0.12, first = Math.floor(x / step);
      for (let i = first; i * step - x < w; i++) { c.save(); c.translate(i * step - x + (i % 2 ? step : 0), -h * 0.02); c.scale(i % 2 ? -k : k, k); c.drawImage(im, 0, 0); c.restore(); }
    }
    const g = c.createLinearGradient(0, h * 0.45, 0, h); g.addColorStop(0, 'rgba(10,8,30,0)'); g.addColorStop(1, 'rgba(10,8,30,.45)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const tones = belly ? ['#7ff6ff', '#ffb3e6'] : SECRETS[this.map.id].glitter;
    for (let i = 0; i < 36; i++) { // Funkeln
      const a = Math.sin(this.t * (1.2 + hash(i) * 2) + i * 5); if (a < 0) continue;
      const px = ((hash(i + 9) * w * 1.3 - cx * (0.1 + hash(i) * 0.2)) % w + w) % w, py = hash(i + 31) * h * 0.8, s = (1 + hash(i + 4) * 2.4) * a;
      c.globalAlpha = a * 0.9; c.fillStyle = i % 3 ? tones[i % 2] : '#fff'; c.beginPath(); c.moveTo(px, py - s * 3); c.lineTo(px + s, py); c.lineTo(px, py + s * 3); c.lineTo(px - s, py); c.fill();
    }
    c.globalAlpha = 1;
  }

  /** Zeichen an den geheimen Eingängen. */
  omens(w, cx, vw) {
    const c = this.c, seen = x => x > cx - 200 && x < cx + vw + 200, star = (x, y, s, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y - s * 2.6); c.lineTo(x + s * 0.8, y); c.lineTo(x, y + s * 2.6); c.lineTo(x - s * 0.8, y); c.fill(); };
    for (const g of w.gaps) if (g.secret && !g.ice && seen(g.x0)) for (let i = 0; i < 16; i++) {
      const a = Math.sin(this.t * (2 + hash(i)) + i * 3); if (a < 0.1) continue;
      c.globalAlpha = a; star(g.x0 + 20 + hash(i + 2) * (g.x1 - g.x0 - 40), Math.max(g.y0, g.y1) + 30 + hash(i + 7) * 130, 3 + a * 3, i % 2 ? '#8df0ff' : '#c9a6ff');
    }
    for (const o of w.obelisks) if (seen(o.x)) this.at(o.x, o.y + 4, () => {
      art.sprite(c, 'pine2', 1.15); const a = 0.55 + Math.sin(this.t * 3) * 0.45, g = c.createRadialGradient(0, -78, 1, 0, -78, 24);
      c.globalAlpha = o.done ? 0.25 : a; g.addColorStop(0, '#d6fff7'); g.addColorStop(0.4, 'rgba(60,220,200,.8)'); g.addColorStop(1, 'rgba(60,220,200,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, -78, 24, 0, TAU); c.fill();
      c.globalAlpha = 1; c.strokeStyle = '#1b5c58'; c.lineWidth = 2; c.beginPath(); c.moveTo(-9, -78); c.quadraticCurveTo(0, -87, 9, -78); c.quadraticCurveTo(0, -71, -9, -78); c.stroke(); c.fillStyle = '#1b5c58'; c.beginPath(); c.arc(0, -78.5, 3, 0, TAU); c.fill();
    });
    c.globalAlpha = 1;
  }

  updateCamera(game, dt, mode) {
    let r = game.rider; const w = game.world, ring = r.loop;
    if (ring) { const x = ring.x + r.turn / TAU * LOOP.shift; r = { ...r, state: 'ground', x, y: ring.y + (x - ring.x) * ring.k - ring.r * 0.55, vx: r.speed, vy: 0 }; } // im Looping steht das Bild ruhig, der Fahrer kreist
    const nearRing = !ring && w.loops?.find(l => !l.done && l.x > r.x && l.x - r.x < 700);
    const gap = w.gapAt(r.x); let ground = w.groundAt(r.x) ?? (gap ? lerp(gap.y0, gap.y1, (r.x - gap.x0) / (gap.x1 - gap.x0)) : r.y);
    if (r.plunge || (r.mount === 'glider' && r.rise > 0)) ground = Math.min(ground, r.y + 260); // beim tiefen Fall nicht bis zum Boden herauszoomen
    const alt = Math.max(0, ground - r.y), lead = r.x - game.avalanche.x;
    let wantH = mode === 'menu' ? 370 : 440 + Math.max(0, alt - 90) * 0.75 + Math.max(0, r.speed - 420) * 0.16 + (game.boost > 0 ? 22 : 0) + (game.active?.kind === 'rakete' ? 55 : 0);
    if (r.mount === 'glider') wantH = Math.max(wantH, 560);
    if (ring || nearRing) wantH = Math.max(wantH, (ring ?? nearRing).r * 2 + 210);
    if (r.plunge) wantH = r.plunge.sky ? 760 : 660; else if (r.rise > 0) wantH = 760; else if (r.mount === 'racer') wantH = Math.max(wantH, 590);
    if (gap?.big) wantH = Math.max(wantH, alt * 1.3 + 260); // Schlucht und Landung sollen zu sehen sein
    if (this.moon > 0) wantH = Math.max(wantH, alt * 1.38 + 90); // beim Mondsprung bleibt die Piste im Bild
    // Bei sehr hohen Flügen schon beim Abheben so weit herauszoomen, dass die Piste im Bild bleibt.
    const rise = r.state === 'air' && !r.plunge ? Math.max(0, w.slopeAt(r.x) * r.vx - r.vy) : 0, peak = alt + rise * rise / (2 * game.gravity), high = peak > 330;
    if (high) wantH = Math.max(wantH, peak * 1.38 + 90);
    // Nahe einer Höhle weiter weg und tiefer schauen, damit beide Ebenen ins Bild passen
    const deck = !game.hidden && mode !== 'menu' && r.mount !== 'glider' && game.surface.decks.find(d => r.x > d.x0 - 450 && r.x < d.x1 - (d.lift ? 0 : 250));
    if (deck) wantH = game.above ? 560 : Math.max(wantH, 610);
    // Vor dem Hochweg den Blick nach oben öffnen
    const tower = !deck && !game.hidden && mode !== 'menu' && r.mount !== 'glider' && !r.floor && [...game.world.towers, ...(game.world.banks ?? [])].find(t => r.x > t.x0 - 480 && r.x < t.x1 - 300);
    if (tower) wantH = Math.max(wantH, 600);
    // Langer Flug: langsam und stetig aufziehen, bis der Fahrer etwa halb so groß ist; mehr nicht, dann darf die Piste kurz aus dem Bild
    if (game.gang?.here?.lead < 900) wantH = Math.max(wantH, 470, Math.min(640, (GANG.lead + 150) / (0.8 * this.w / this.h))); // die Gang vorn soll ganz zu sehen sein
    const beast = game.raupe?.here, big = beast && beast.lead < 900;
    if (big) wantH = Math.max(wantH, beast.phase === 'ride' ? 520 : 500, Math.min(680, (Math.max(200, beast.lead) + 170) / (0.8 * this.w / this.h)));
    const wind = game.sturm?.here, lift = game.gondel?.here, saucer = game.ufo?.here;
    if (wind && !wind.over && wind.x - r.x < 800) wantH = Math.max(wantH, 640);
    if (lift && lift.phase !== 'gone' && lift.x - r.x < 1100) wantH = Math.max(wantH, 600);
    const bal = game.ballons?.here; if (bal && bal.phase !== 'gone' && bal.x - r.x < 1000) wantH = Math.max(wantH, 660);
    if (game.surfer?.here) wantH = Math.max(wantH, 620); if (game.wal?.here && game.wal.here.x - r.x < 1000) wantH = Math.max(wantH, 640); if (game.portal?.here && game.portal.here.x - r.x < 1000) wantH = Math.max(wantH, 520); if (game.pizza?.ammo) wantH = Math.max(wantH, 600);
    if (game.active?.kind === 'flug') wantH = clamp(wantH, 600, 820);
    const ort = game.ort && !game.hidden && mode !== 'menu' && (game.ort.here?.show ?? game.world.shows.find(s => s.ort && r.x > s.x0 - 800 && r.x < s.x1 && !s.over)); if (ort) wantH = ort.ort === 'tor' && (game.ort.here?.u > 1280 || (!game.ort.here && r.x > ort.x0 + 1300)) ? 740 : ort.ort === 'riese' ? 690 : 610;
    if (game.active?.dash) wantH = Math.max(wantH, 600);
    if (game.drawing) wantH = Math.max(wantH, 680); // Platz zum Zeichnen
    if (saucer?.lead < 900) wantH = Math.max(wantH, 500, Math.min(660, (UFO.lead + 130) / (0.8 * this.w / this.h)));
    if (r.soar) wantH = Math.max(wantH, 560 + 300 * Math.min(1, r.airTime / 1.6));
    if (mode !== 'menu' && !(this.moon > 0)) wantH = Math.min(wantH, r.plunge && !r.plunge.sky ? 660 : 900);
    // Wie hoch über der Piste: Berge und Wald sinken weg
    const over = game.hidden || mode === 'menu' ? 0 : clamp(((game.world.groundAt(r.x) ?? r.y) - r.y - 700) / 2300, 0, 1); this.sink = over * over * (3 - 2 * over);
    if (this.proud > 0.25 && !r.soar && !deck && !tower && r.state === 'ground') wantH = Math.min(wantH, 370); // kurz heran, damit man das Grinsen sieht
    const cam = this.cam ??= { viewH: wantH, anchor: 0.3, focus: r.y, dip: 0 };
    const ease = s => 1 - Math.exp(-dt * s);
    cam.viewH = lerp(cam.viewH, wantH, ease(this.proud > 0.25 && wantH <= 370 && mode === 'run' ? 5 : r.soar ? 2 : high ? 4 : 1.7));
    cam.anchor = lerp(cam.anchor, mode === 'menu' ? 0.3 : ring ? 0.36 : lead < 420 ? 0.34 : 0.2, ease(1.4));
    if (game.over && game.overReason === 'gap') return;
    const focus = Math.min(ground, Math.max(r.y + 90, ground - cam.viewH * 0.42)); // so tief, dass die Piste unten im Bild liegt
    cam.focus += (focus - cam.focus) * ease(11);
    const level = game.drawing ? 0.24 * (1 - clamp((alt - 250) / 450, 0, 1)) : { bruecke: 0.07, riese: 0.12 }[game.ort?.here?.place] ?? 0.24; // hoch oben auf der Eisbahn steht sie in der Bildmitte: So kann der Finger beliebig weit hinauf und hinunter
    cam.focus = clamp(cam.focus, r.y - cam.viewH * 0.32, r.y + cam.viewH * level);
    cam.x = r.x - cam.anchor * (this.w / this.h) * cam.viewH;
    cam.dip = lerp(cam.dip, game.active?.kind === 'flug' ? -0.16 * clamp((alt - 150) / 350, 0, 1) : ring || nearRing ? -0.32 : r.plunge ? 0.12 : deck ? game.above ? -0.1 : 0.2 : gap?.big ? 0.2 : tower ? -0.16 : game.gang?.here?.lead < 900 ? 0.1 : big ? beast.phase === 'ride' ? 0 : 0.08 : lift && lift.phase !== 'gone' && lift.x - r.x < 1100 ? -0.12 : 0, ease(3));
    cam.y = cam.focus - cam.viewH * ((mode === 'menu' ? 0.62 : 0.5) - cam.dip);
    if (cam.dip) cam.y = clamp(cam.y, r.y - cam.viewH * 0.84, r.y - cam.viewH * 0.2);
  }

  sky(pal) {
    const c = this.c, { w, h } = this, g = c.createLinearGradient(0, 0, 0, h * 0.8);
    g.addColorStop(0, rgb(pal.top)); g.addColorStop(1, rgb(pal.low));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (pal.night > 0.3) {
      c.fillStyle = '#fff';
      for (let i = 0; i < 70; i++) {
        c.globalAlpha = (pal.night - 0.3) * (0.4 + 0.6 * Math.abs(Math.sin(this.t * 0.8 + i)));
        const s = 0.8 + hash(i + 3) * 1.4; c.fillRect(hash(i) * w, hash(i + 50) * h * 0.55, s, s);
      }
      // Nordlicht
      for (let b = 0; b < (this.look.aurora ? 2 : 0); b++) {
        const a = (pal.night - 0.3) * 0.4, gy = h * (0.12 + b * 0.09), ag = c.createLinearGradient(0, gy, 0, gy + h * 0.26);
        ag.addColorStop(0, 'rgba(91,240,184,0)'); ag.addColorStop(0.35, b ? 'rgba(120,150,255,.8)' : 'rgba(91,240,184,.9)'); ag.addColorStop(1, 'rgba(91,240,184,0)');
        c.globalAlpha = a; c.fillStyle = ag; c.beginPath();
        for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, gy + Math.sin(x * 0.008 + this.t * 0.25 + b * 2) * h * 0.05);
        for (let x = w + 20; x >= 0; x -= 20) c.lineTo(x, gy + h * 0.24 + Math.sin(x * 0.011 + this.t * 0.2 + b) * h * 0.05);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    // Sonne oder Mond mit weichem Schein
    const moon = pal.night > 0.6, x = w * 0.74, y = h * (moon ? 0.2 : 0.17 + pal.night * 0.7), rad = h * (moon ? 0.055 : 0.06), glow = rad * (moon ? 4 : 8);
    const sg = c.createRadialGradient(x, y, rad * 0.5, x, y, glow);
    sg.addColorStop(0, rgb(pal.sun, 0.75)); sg.addColorStop(0.3, rgb(pal.sun, 0.28)); sg.addColorStop(1, rgb(pal.sun, 0));
    c.fillStyle = sg; c.fillRect(x - glow, y - glow, glow * 2, glow * 2);
    c.fillStyle = rgb(pal.sun); c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill();
    if (moon) { c.globalAlpha = 0.16; c.fillStyle = '#41579a'; c.beginPath(); c.arc(x - rad * 0.3, y - rad * 0.2, rad * 0.24, 0, TAU); c.arc(x + rad * 0.35, y + rad * 0.3, rad * 0.16, 0, TAU); c.fill(); }
    if (this.moon > 0) { // Mondsprung: der Himmel wird dunkel und ein riesiger Mond geht auf
      const m = this.moon * this.moon * (3 - 2 * this.moon), my = lerp(h * 0.95, h * 0.34, m), big = h * 0.0053;
      c.globalAlpha = m * 0.62; c.fillStyle = '#2b2370'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff';
      for (let i = 0; i < 60; i++) { c.globalAlpha = m * (0.35 + 0.6 * Math.abs(Math.sin(this.t * 1.3 + i))); const s = 1 + hash(i + 3) * 1.8; c.fillRect(hash(i) * w, hash(i + 50) * h * 0.6, s, s); }
      const mg = c.createRadialGradient(w * 0.5, my, big * 40, w * 0.5, my, big * 105);
      mg.addColorStop(0, 'rgba(255,240,190,.75)'); mg.addColorStop(1, 'rgba(255,240,190,0)');
      c.globalAlpha = m; c.fillStyle = mg; c.fillRect(w * 0.5 - big * 105, my - big * 105, big * 210, big * 210);
      this.at(w * 0.5, my, () => art.sprite(c, 'moon', big));
      c.globalAlpha = 1;
    }
    // Wolken: hinten kleiner und langsamer
    for (let i = 0; i < 6; i++) {
      const z = 0.45 + hash(i + 4) * 0.55, span = w + h * 1.6, px = ((hash(i + 20) * span - this.t * 5 * z - (this.cam.x ?? 0) * 0.014 * z) % span + span) % span - h * 0.8;
      c.globalAlpha = (0.5 + z * 0.45) * (1 - pal.night * 0.72);
      this.at(px, h * (0.08 + hash(i + 40) * 0.27), () => { c.globalAlpha *= this.look.clouds ?? 1; art.sprite(c, `cloud${i % 4}`, h * 0.00062 * z); });
    }
    c.globalAlpha = 1;
  }

  /** Gemalte Bildebene, waagerecht endlos wiederholt. */
  strip(img, off, top, height) {
    const c = this.c, W = height * img.width / img.height;
    for (let x = -(((off % W) + W) % W); x < this.w; x += W) c.drawImage(img, x, top, W + 0.6, height);
  }

  /** Ebene zur Tageszeit, zwischen zweien weich überblendet. */
  layer(pal, name, ...at) {
    const day = art.images[name], a = art.images[name + pal.from] ?? day, b = art.images[name + pal.to] ?? day;
    this.strip(a, ...at);
    if (pal.blend > 0 && a !== b) { this.c.globalAlpha = pal.blend; this.strip(b, ...at); this.c.globalAlpha = 1; }
  }

  haze(pal, y0, y1, a) {
    const c = this.c, g = c.createLinearGradient(0, y0, 0, y1), mist = pal.low.map((v, i) => lerp(v, this.look.mist[i], 0.5 * (1 - pal.night)));
    g.addColorStop(0, rgb(mist, 0)); g.addColorStop(1, rgb(mist, a));
    c.fillStyle = g; c.fillRect(0, y0, this.w, this.h - y0);
  }

  mountains(pal, cx) {
    const { h } = this, lift = -clamp((this.cam.viewH - 425) * 0.05, -4, 40);
    const down = (this.sink ?? 0) * h; // die Berge sinken nur bis zum unteren Bildrand, damit oben am Himmel immer zu sehen ist, wo man ist
    const big = this.look.huge ?? 1; this.layer(pal, 'far', cx * 0.035, h * (0.82 - 0.62 * big) - lift * 0.4 + down * 0.4, h * 0.62 * big);
    this.haze(pal, h * 0.36 + down * 0.45, h * 0.7 + down * 0.35, 0.75 - pal.night * 0.3);
    if (this.look.gondola && down < h * 0.2) { this.c.save(); this.c.globalAlpha = 1 - down / (h * 0.2); this.c.translate(0, down); this.gondola(pal, cx); this.c.restore(); }
    this.behind?.();
    this.layer(pal, 'forest', cx * 0.12 + 300, h * 0.55 - lift + down, h * 0.5);
    this.haze(pal, h * 0.52 + down, h * 0.95 + down, 0.6 - pal.night * 0.3);
  }

  gondola(pal, cx) {
    const c = this.c, { w, h } = this, y = x => h * 0.4 + x * 0.1, gap = 330;
    c.strokeStyle = '#6f86a8'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, y(0)); c.lineTo(w, y(w)); c.stroke();
    const off = cx * 0.08 + this.t * 14;
    for (let i = Math.floor(off / gap); i * gap < off + w + 40; i++) {
      const x = i * gap - off, py = y(x);
      c.beginPath(); c.moveTo(x, py); c.lineTo(x, py + 8); c.stroke();
      c.fillStyle = '#566a8c'; c.beginPath(); c.roundRect(x - 9, py + 7, 18, 14, 4.5); c.fill();
      c.fillStyle = i % 2 ? '#d8636b' : '#e6b04e'; c.beginPath(); c.roundRect(x - 8, py + 8, 16, 12, 3.8); c.fill();
      c.fillStyle = '#e3f2fb'; c.beginPath(); c.roundRect(x - 6, py + 10, 5.4, 5.5, 1.4); c.roundRect(x + 0.6, py + 10, 5.4, 5.5, 1.4); c.fill();
    }
  }

  /** Durchgehende Bodenstücke im Bild als Punktlisten. */
  runs(w, x0, x1) {
    const out = []; let cur = null;
    for (let x = Math.floor(x0 / STEP) * STEP; x <= x1 + STEP; x += STEP) {
      const y = w.gaps.some(g => g.ice && x > g.x0 && x < g.x1) ? null : w.groundAt(x); // unter der Eisbrücke bleibt der Abgrund offen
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
    const { shade, edge, track, cliff } = this.look;
    layer(this.snow, 0, 0);
    if (this.wall) { // Hausfassade unter einer Schneedecke
      layer(this.wall, 52, 7); layer('rgba(14,10,44,.28)', 52, 7); layer('rgba(14,10,44,.25)', 190, 0);
      c.strokeStyle = 'rgba(24,18,60,.55)'; c.lineWidth = 7;
      for (const p of runs) { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1] + 55 + Math.sin(p[i] * 0.011 + 52) * 7 + Math.sin(p[i] * 0.027) * 2.8); c.stroke(); }
    } else for (const [a, dy, wob] of [[0.09, 22, 8], [0.08, 58, 14], [0.09, 110, 20], [0.12, 180, 26]]) layer(`rgba(${shade},${a})`, dy, wob);
    // Lichtkante auf der Piste, darunter ein Hauch Schatten
    for (const [col, lw, dy] of [[edge[0], 9, 9], [edge[1], 7, 3]]) {
      c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'butt';
      for (const p of runs) { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1] + dy); c.stroke(); }
    }
    for (const g of w.gaps) if (g.ice && g.x1 > cx - 60 && g.x0 < cx + vw + 60) art.iceBridge(c, g, g.grow = Math.min(1, (g.grow ?? 0) + this.dt * 4));
    for (const p of w.plunges) if (p.x > cx - 10 && p.x < cx + vw + 80) { // die hohe Wand der Klippe
      const g = c.createLinearGradient(p.x, 0, p.x - 80, 0); g.addColorStop(0, `rgba(${cliff[0]},.8)`); g.addColorStop(0.4, `rgba(${cliff[1]},.4)`); g.addColorStop(1, `rgba(${cliff[2]},0)`);
      c.fillStyle = g; c.fillRect(p.x - 80, Math.max(p.y + 8, cy - 20), 80, Math.max(0, Math.min(p.foot, cy + vh + 40) - Math.max(p.y + 8, cy - 20)));
    }
    // Eiskante an Abgründen: Verlauf von hellem Eis ins Dunkle
    for (const g of w.gaps) {
      if (g.x1 < cx || g.x0 > cx + vw) continue;
      for (const [x, y, d] of [[g.x0, g.y0, -1], [g.x1, g.y1, 1]]) {
        const ice = c.createLinearGradient(x, 0, x + d * 34, 0);
        ice.addColorStop(0, `rgba(${cliff[0]},.85)`); ice.addColorStop(0.35, `rgba(${cliff[1]},.55)`); ice.addColorStop(1, `rgba(${cliff[2]},0)`);
        c.fillStyle = ice;
        if (this.wall) { c.fillRect(d < 0 ? x - 16 : x, y + 50, 16, 900); continue; } // Hauskante
        c.beginPath(); c.moveTo(x, y + 7);
        for (let i = 0; i <= 12; i++) c.lineTo(x + d * (16 + hash(i + g.x0) * 20), y + 12 + i * 34);
        c.lineTo(x, y + 420); c.fill();
      }
    }
    // Fahrspur
    c.strokeStyle = track; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath();
    let pen = false;
    for (const p of this.trail) { if (!p) { pen = false; continue; } pen ? c.lineTo(p.x, p.y + 2) : c.moveTo(p.x, p.y + 2); pen = true; }
    c.stroke();
  }

  gapsBack(w, pal, cx, vw, cy, vh) {
    const c = this.c, [mid, deep] = this.look.abyss;
    for (const g of w.gaps) {
      if (g.x1 < cx || g.x0 > cx + vw) continue;
      if (g.big) { // große Schlucht: Dunst und Tiefe folgen der Linie von Kante zu Kante, darin ziehen Nebelbänke
        const tilt = (g.y1 - g.y0) / (g.x1 - g.x0), grad = c.createLinearGradient(0, g.y0 - 90, 0, g.y0 + 240);
        grad.addColorStop(0, `rgba(${mid},0)`); grad.addColorStop(0.35, `rgba(${mid},.7)`); grad.addColorStop(1, `rgba(${deep},1)`);
        c.save(); c.transform(1, tilt, 0, 1, 0, -tilt * g.x0); c.fillStyle = grad; c.fillRect(g.x0 - 6, g.y0 - 90, g.x1 - g.x0 + 12, vh + 900);
        c.beginPath(); c.rect(g.x0, g.y0 - 90, g.x1 - g.x0, 900); c.clip();
        for (let i = 0; i < 9; i++) { const x = g.x0 + ((hash(i + 3) * 1200 + this.t * (12 + i * 3)) % (g.x1 - g.x0 + 300)) - 150; c.globalAlpha = 0.24; c.drawImage(this.dot, x - 170, g.y0 - 10 + i * 24, 340, 80); }
        c.restore(); c.globalAlpha = 1;
      }
      const top = Math.max(g.y0, g.y1) - 10 + (g.big ? 120 : 0), grad = c.createLinearGradient(0, top, 0, top + 260);
      grad.addColorStop(0, `rgba(${mid},0)`); grad.addColorStop(0.35, `rgba(${mid},.75)`); grad.addColorStop(1, `rgba(${deep},1)`);
      c.fillStyle = grad; c.fillRect(g.x0 - 6, top, g.x1 - g.x0 + 12, cy + vh + 40 - top);
      if (this.look.lava) for (const [dy, col] of [[0, '#c8330c'], [9, '#ff7a1c'], [24, '#ffc23d'], [44, '#ff8f24']]) { // brodelnde Oberfläche
        c.fillStyle = col; c.beginPath(); c.moveTo(g.x0 - 6, cy + vh + 40);
        for (let x = g.x0 - 6; x <= g.x1 + 18; x += 12) c.lineTo(Math.min(x, g.x1 + 6), top + 62 + dy + Math.sin(x * 0.045 + this.t * 2.6 + dy) * 6 + Math.sin(x * 0.11 - this.t * 3.4) * 3);
        c.lineTo(g.x1 + 6, cy + vh + 40); c.fill();
      }
    }
  }

  at(x, y, fn, rot = 0) { const c = this.c; c.save(); c.translate(x, y); if (rot) c.rotate(rot); fn(c); c.restore(); }

  /** Paradestrecken: schwebendes Ladesymbol und Wimpel am Rand der Strecke. */
  shows(w, cx, vw) {
    const c = this.c, seen = x => x > cx - 90 && x < cx + vw + 90, tone = { rakete: '#e8452c', eis: '#49b8e8', bruell: '#3fae5a', schirm: '#e0a526', mond: '#7b5bd6', werfer: '#f07f1f' };
    for (const s of w.shows) {
      if (!s.taken && seen(s.x)) this.at(s.x, s.y + Math.sin(this.t * 3) * 6, () => {
        const k = 1 + Math.sin(this.t * 5) * 0.05, g = c.createRadialGradient(0, 0, 20, 0, 0, 62); g.addColorStop(0, 'rgba(255,244,190,.85)'); g.addColorStop(1, 'rgba(255,244,190,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, 62, 0, TAU); c.fill(); art.sprite(c, `power-${s.kind}`, 0.86 * k);
      });
      if (!s.ort) for (let x = s.x0, i = 0; x <= s.x1; x += 210, i++) {
        const y = seen(x) ? w.groundAt(x) : null;
        if (y == null) continue;
        this.at(x, y, () => {
          c.lineCap = 'round'; c.strokeStyle = '#3a2130'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 6); c.lineTo(0, -66); c.stroke();
          const f = Math.sin(this.t * 7 + i) * 4; c.fillStyle = i % 2 ? '#fff8ea' : tone[s.kind]; c.lineWidth = 3; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(0, -66); c.quadraticCurveTo(-16, -62 + f, -34, -54 + f); c.quadraticCurveTo(-16, -48 + f, 0, -42); c.closePath(); c.fill(); c.stroke();
        });
      }
    }
  }

  decor(w, pal, cx, vw) {
    const c = this.c;
    for (const d of w.decor) {
      if (d.hit) continue;
      if (d.x < cx - 110) continue; if (d.x > cx + vw + 110) break;
      // Breite Dinge bis zur talseitigen Kante eingraben, der Schnee davor verdeckt den Rest
      const half = { pine: 6, cabin: 46, stand: 40, flags: 26, pylon: 16, fence: 0 }[d.kind] ?? 8, low = Math.max(d.y, w.groundAt(d.x + half) ?? d.y, w.groundAt(d.x - half) ?? d.y);
      this.at(d.x, low + 3, () => {
        if (d.kind === 'pine') art.pine(c, d.size, d.x);
        else if (d.kind === 'fence') { c.rotate(Math.atan(w.slopeAt(d.x))); art.fence(c); }
        else art[d.kind](c);
      });
    }
  }

  /** Wolken, durch die man beim tiefen Fall stürzt; ein Teil zieht vor dem Fahrer vorbei. */
  clouds(r, front) {
    const c = this.c, p = r.plunge;
    for (let i = front ? 1 : 0; i < 22; i += 2) {
      const y = p.y + 420 + i * 170, t = 0.6 + i * 0.13, x = p.x + 520 * t + (hash(i + 5) - 0.42) * 900, s = 0.32 + hash(i) * 0.3;
      if (Math.abs(y - r.y) > 700 || y > p.foot - 250) continue;
      c.globalAlpha = (front ? 0.5 : 0.85) * (this.look.clouds ?? 1); this.at(x, y, () => art.sprite(c, `cloud${i % 4}`, s));
    }
    c.globalAlpha = 1;
  }

  /** Hoher Flug: Wolkenschichten weit über der Piste, einige ziehen vor dem Fahrer vorbei. */
  skyClouds(w, cx, cy, vw, vh, front) {
    if (!(this.sink > 0)) return;
    const c = this.c, gx = front ? 900 : 430, gy = front ? 820 : 270;
    for (let j = Math.floor((cy - 200) / gy); j * gy < cy + vh + 200; j++) for (let i = Math.floor((cx - 350) / gx); i * gx < cx + vw + 350; i++) {
      const n = hash(i * 7.3 + j * 131.7 + (front ? 9 : 0)); if (n > (front ? 0.5 : 0.62)) continue;
      const x = (i + hash(n * 91 + 1)) * gx, y = (j + hash(n * 57 + 2)) * gy, high = (w.groundAt(x) ?? cy + vh) - y;
      const a = clamp((high - 600) / 700, 0, 1); if (!a) continue;
      c.globalAlpha = a * (front ? 0.45 : 0.9) * (this.look.clouds ?? 1) * (1 - this.pal.night * 0.62); this.at(x, y, () => art.sprite(c, `cloud${Math.floor(n * 97) % 4}`, (front ? 0.62 : 0.3) + n * 0.45));
    }
    c.globalAlpha = 1;
  }

  /** Schneeball-Gang: das Fahrzeug, und nach drei Treffern die kugelnden Mitfahrer. */
  gang(g, r, dt) {
    if (!art.images.gang) return;
    const c = this.c, h = g.here, t = this.t;
    if (h && h.lead < 1700) {
      const pose = h.hurt > 0 ? 2 : h.aim > 0 ? 0 : 1, jolt = h.hurt > 0 ? Math.sin(t * 46) * 0.09 * h.hurt : 0, windup = h.aim > 0 ? Math.sin((1 - h.aim / GANG.aim) * Math.PI) * 0.05 : 0;
      this.gangTilt = lerp(this.gangTilt ?? 0.3, Math.atan(h.k) - (h.hop > 4 ? 0.12 : 0), 1 - Math.exp(-dt * 9));
      if (h.hop < 3) this.at(h.x, h.y + 1, () => art.shadow(c, 0, 0, 78, 0.28), Math.atan(h.k));
      this.at(h.x, h.y + 2 + (this.map.id === 'stadt' ? Math.sin(t * 5) * 3 : Math.sin(t * 40) * 0.6), () => { c.scale(1 + windup, 1 - windup); art.sprite(c, `gang${pose}`); }, this.gangTilt + jolt);
      if (dt && h.hop < 3 && Math.random() < 0.8) this.add(h.x - 80, h.y - 3, r.vx * 0.5 - Math.random() * 90, -40 - Math.random() * 150, 0.4, 3 + Math.random() * 5, 'snow', 500);
      if (h.aim > 0) { // Achtung, gleich fliegt etwas
        const k = 1 + Math.sin(t * 24) * 0.12; this.at(h.x - 20, h.y - 178, () => { c.scale(k, k); c.font = `900 italic 46px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = '#3a2130'; c.strokeText('!', 0, 0); c.fillStyle = '#ffd25a'; c.fillText('!', 0, 0); });
      }
      if (h.hits && !h.fled) for (let i = 0; i < GANG.hits; i++) { c.fillStyle = i < h.hits ? '#d2355a' : 'rgba(255,248,234,.9)'; c.strokeStyle = '#3a2130'; c.lineWidth = 3; c.beginPath(); c.arc(h.x - 20 + i * 20, h.y + 26, 7, 0, TAU); c.fill(); c.stroke(); } // Treffer
    }
    for (const d of g.dolls) {
      if (!d.sit) { this.at(d.x, d.y - 25, () => { if (d.who === 1) c.scale(0.9, 0.9); art.sprite(c, 'gangRoll'); }, d.a); if (dt && Math.random() < 0.6) this.add(d.x, d.y - 6, d.vx * 0.5, -60 - Math.random() * 160, 0.4, 3 + Math.random() * 5, 'snow', 500); continue; }
      const land = Math.exp(-d.sit * 7) * Math.cos(d.sit * 26) * 0.28, nod = Math.sin(t * 4 + d.who * 2) * 0.05;
      this.at(d.x, d.y + 2, () => { c.scale(1.55 + land, 1.55 - land); art.sprite(c, `gangSit${d.who}`); }, Math.atan(g.game.world.slopeAt(d.x)) * 0.55 + nod);
      this.dizzy(d.x, d.y - (d.who === 2 ? 72 : 102), d.who);
    }
  }

  /** Sternchen um den Kopf. */
  dizzy(x, y, spin) {
    const c = this.c;
    for (let i = 0; i < 4; i++) { const a = this.t * 5 + i * TAU / 4 + spin; this.at(x + Math.cos(a) * 27, y + Math.sin(a) * 7, () => { c.fillStyle = '#ffd94f'; c.strokeStyle = '#3a2130'; c.lineWidth = 1.6; c.beginPath(); for (let j = 0; j < 10; j++) { const q = j / 10 * TAU - Math.PI / 2, s = j % 2 ? 3 : 6.5; c.lineTo(Math.cos(q) * s, Math.sin(q) * s); } c.closePath(); c.fill(); c.stroke(); }, a * 0.6); }
  }

  /** Wilde Pistenraupe: Haufen, Fahrzeug mit Rampe und Knopf, nach dem Notaus das Wrack und der verdatterte Fahrer. */
  groomer(g, r, dt) {
    if (!art.images.raupe) return;
    const c = this.c, h = g.here, t = this.t, w = g.game.world;
    if (g.wreck) {
      const b = g.wreck; this.at(b.x, b.y + 3, () => art.sprite(c, 'raupe2'), Math.atan(b.k));
      if (dt && Math.random() < 0.7) this.add(b.x - 20 + Math.random() * 70, b.y - 120, b.vx * 0.8 - 20 + Math.random() * 40, -90 - Math.random() * 120, 0.9, 6 + Math.random() * 9, 'smoke', -60);
    }
    if (h && h.lead < 1750) {
      const tilt = this.beastTilt = lerp(this.beastTilt ?? Math.atan(h.k), Math.atan(h.k), h.phase === 'ride' ? 1 : 1 - Math.exp(-dt * 12)), angry = h.phase !== 'plow' || h.shock > 0, down = h.phase === 'ramp' || h.phase === 'ride';
      this.plank = clamp((this.plank ?? 0) + (down ? dt * 2.2 : -dt * 4), 0, 1);
      this.at(h.x, h.y + 1, () => art.shadow(c, 0, 0, 118, 0.3), tilt);
      this.at(h.x, h.y + 3 + (h.phase === 'ride' ? 0 : Math.sin(t * 34) * 0.8), () => {
        if (h.shock > 0) c.rotate(Math.sin(t * 50) * 0.05 * h.shock);
        art.sprite(c, angry ? 'raupe1' : 'raupe0');
        if (this.plank > 0 && down) { // die Rampe klappt von oben nach hinten herunter
          const len = Math.hypot(RAUPE.roof - RAUPE.ramp, RAUPE.height), end = -Math.atan(RAUPE.height / (RAUPE.roof - RAUPE.ramp)), k = this.plank * this.plank * (3 - 2 * this.plank);
          c.save(); c.translate(RAUPE.roof + 6, -RAUPE.height); c.rotate(lerp(Math.PI / 2, end, k)); c.translate(-len, 0); art.beam(c, len + 4); c.restore();
        }
        if (h.phase === 'ride') { // der Knopf leuchtet auf, wenn man tippen muss
          const now = g.now, k = 1 + Math.sin(t * (now ? 30 : 10)) * 0.1; c.save(); c.translate(RAUPE.button, -RAUPE.height - 14); c.scale(k, k); c.strokeStyle = now ? '#7dff8a' : '#ffd25a'; c.lineWidth = now ? 7 : 4; c.beginPath(); c.arc(0, 0, now ? 36 : 30, 0, TAU); c.stroke(); c.restore();
          c.save(); c.translate(RAUPE.button, -RAUPE.height - 96 + Math.sin(t * 9) * 5); c.font = `900 italic 26px ${FONT}`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = '#3a2130'; c.fillStyle = now ? '#7dff8a' : '#ffd25a'; c.strokeText(now ? 'Jetzt!' : '▼', 0, 0); c.fillText(now ? 'Jetzt!' : '▼', 0, 0); c.restore();
        }
      }, tilt);
      if (dt && Math.random() < 0.9) this.add(h.x - 95, h.y - 4, r.vx * 0.5 - Math.random() * 120, -40 - Math.random() * 190, 0.5, 4 + Math.random() * 7, 'snow', 500);
      if (h.warn > 0) { const k = 1 + Math.sin(t * 24) * 0.12; this.at(h.x, h.y - 205, () => { c.scale(k, k); c.font = `900 italic 50px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = '#3a2130'; c.strokeText('!', 0, 0); c.fillStyle = '#ffd25a'; c.fillText('!', 0, 0); }); }
    }
    for (const o of g.heaps) { o.age += dt; if (o.hit) continue; const k = Math.min(1, o.age * 6); this.at(o.x, o.y + 6, () => { c.scale(1, k); art.sprite(c, `heap${o.size}`); }, Math.atan(w.slopeAt(o.x)) * 0.85); }
    for (const d of g.dolls) {
      if (!d.sit) { this.at(d.x, d.y - 32, () => art.sprite(c, 'raupeRoll', 1.1), d.a); if (dt && Math.random() < 0.7) this.add(d.x, d.y - 6, d.vx * 0.5, -60 - Math.random() * 160, 0.4, 3 + Math.random() * 5, 'snow', 500); continue; }
      const land = Math.exp(-d.sit * 7) * Math.cos(d.sit * 26) * 0.28; this.at(d.x, d.y + 2, () => { c.scale(1.3 + land, 1.3 - land); art.sprite(c, 'raupeSit'); }, Math.atan(w.slopeAt(d.x)) * 0.5 + Math.sin(t * 4) * 0.05); this.dizzy(d.x, d.y - 118, 0);
    }
  }

  /** Tore der geheimen Orte: drinnen das Ausgangstor, draußen dasselbe gespiegelt. front: der Teil, hinter dem der Fahrer verschwindet. */
  gates(w, cx, vw, front) {
    if (!art.images.schatz) return;
    const c = this.c, list = [...(w.gate ? [{ ...w.gate, kind: this.map.id, out: false }] : []), ...(w.mouths ?? []).map(m => ({ ...m, out: true }))];
    for (const g of list) {
      if (g.x < cx - 340 || g.x > cx + vw + 340) continue;
      this.at(g.x, g.y + 9, () => {
        if (g.out) c.scale(-1, 1);
        if (front) { c.beginPath(); c.rect(13, -260, 400, 360); c.clip(); }
        art.sprite(c, `tor-${g.kind}`); if (front || g.out) return;
        const k = 0.75 + Math.sin(this.t * 5) * 0.15, light = c.createRadialGradient(4, -44, 4, 4, -44, 74); light.addColorStop(0, `rgba(255,252,225,${k})`); light.addColorStop(0.45, `rgba(255,236,160,${k * 0.6})`); light.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = light; c.beginPath(); c.arc(4, -44, 74, 0, TAU); c.fill(); // Tageslicht im Tor
      }, Math.atan(w.slopeAt(g.x)) * 0.9);
      if (!front && !g.out) this.tag(g.x - 30, g.y - 205 + Math.sin(this.t * 6) * 5, 'Ausgang', '#ffe066', 30);
    }
  }

  /** Text mit dunklem Rand in der Spielwelt. */
  tag(x, y, text, color, size = 26, rot = 0) { const c = this.c; this.at(x, y, () => { c.font = `900 italic ${size}px ${FONT}`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = size * 0.27; c.strokeStyle = '#3a2130'; c.fillStyle = color; c.strokeText(text, 0, 0); c.fillText(text, 0, 0); }, rot); }

  /** Riesenwal: steckt hinter der Piste im Eis, kommt hoch, und später schaut nur noch der Rücken mit dem Blasloch heraus. */
  whale(game, cx, vw) {
    const c = this.c, h = game.wal?.here, o = game.wal?.out; if (game.hidden || !art.images.wal) return;
    if (h && h.x < cx + vw + 400 && h.x > cx - 400) {
      const u = h.up, p = u < 1 ? 1 - (1 - u) ** 3 : 1, k = game.world.slopeAt(h.x);
      if (u) this.at(h.x, h.y + 46 + (1 - p) * 440 + Math.sin(this.t * 2) * 5, () => art.sprite(c, 'wal'), Math.atan(k) * 0.5);
    }
    if (o && o.x < cx + vw + 300 && o.x > cx - 300) { const q = Math.min(1, o.age * 4) * clamp((5 - o.age) * 1.2, 0, 1); this.at(o.x, o.y + 30 + (1 - q) * 130, () => art.sprite(c, 'walrueck'), Math.atan(game.world.slopeAt(o.x)) * 0.8); if (o.age < 1.4) this.jet(o.x, o.y - 50, 330 * Math.sin(Math.min(1, o.age / 1.4) * Math.PI), 34); }
  }

  /** Wasserstrahl nach oben. */
  jet(x, y, high, wide) {
    const c = this.c; if (high < 4) return;
    for (const [w, col] of [[1, 'rgba(120,205,245,.75)'], [0.55, 'rgba(225,250,255,.95)']]) { c.fillStyle = col; c.beginPath(); c.moveTo(x - wide * w * 0.5, y); for (let i = 0; i <= 8; i++) c.lineTo(x - wide * w * (0.5 + i * 0.05) + Math.sin(this.t * 22 + i) * 4, y - high * i / 8); c.quadraticCurveTo(x, y - high - wide * 1.3, x + wide * w * 0.9, y - high); for (let i = 8; i >= 0; i--) c.lineTo(x + wide * w * (0.5 + i * 0.05) + Math.sin(this.t * 24 + i * 2) * 4, y - high * i / 8); c.fill(); }
  }
  /** Ausgang aus dem Walbauch: eine Fontäne, die einen mitnimmt. */
  spout(w, game, dt) {
    const s = w.spout; if (!s || game.hidden?.kind !== 'wal') return;
    this.jet(s.x, s.y + 6, 560 + Math.sin(this.t * 9) * 24, 74); if (dt && Math.random() < 0.9) this.add(s.x + (Math.random() - 0.5) * 60, s.y, (Math.random() - 0.5) * 300, -200 - Math.random() * 400, 0.7, 3 + Math.random() * 6, Math.random() < 0.5 ? '#c9f4ff' : '#7fd6f6', 700);
    this.tag(s.x - 20, s.y - 230 + Math.sin(this.t * 6) * 6, 'Ausgang ▲', '#ffe066', 30);
  }

  /** Portale: vor dem Fahrer der Ring zum Hindurchspringen, drüben am Ende der große zurück und hinter ihm der, aus dem er kam. */
  portals(game, cx, vw, front) {
    const p = game.portal; if (!p || !art.images.reise) return;
    const list = [], w = game.world;
    if (p.here && !game.hidden) list.push({ x: p.here.x, y: p.here.y, s: 1, look: mapOf(p.here.to).look, tag: '▼' });
    if (p.back && !game.hidden) list.push({ x: p.back.x, y: p.back.y, s: clamp((5 - p.back.age) * 1.5, 0, 1), look: this.look });
    if (game.hidden?.kind === 'portal' && w.ring) list.push({ x: w.ring.x, y: w.ring.y - 120, s: 1.75, look: mapOf(p.home).look, tag: 'Nach Hause' });
    const c = this.c;
    for (const g of list) {
      if (g.s <= 0 || g.x < cx - 260 || g.x > cx + vw + 260) continue;
      this.at(g.x, g.y, () => {
        c.scale(g.s * 0.62, g.s); c.beginPath(); if (front) c.rect(0, -160, 160, 320); else c.rect(-160, -160, 320, 320); c.clip();
        if (!front) { // im Ring schimmert der Himmel der anderen Map
          const [top, low] = [g.look.times[0].top, g.look.times[0].low], f = c.createRadialGradient(0, 0, 4, 0, 0, 84); f.addColorStop(0, '#ffffff'); f.addColorStop(0.3, low); f.addColorStop(0.85, top); f.addColorStop(1, 'rgba(160,120,255,.2)'); c.globalAlpha = 0.9; c.fillStyle = f; c.beginPath(); c.arc(0, 0, 82, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 4; c.lineCap = 'round'; for (let i = 0; i < 5; i++) { c.beginPath(); for (let j = 0; j < 12; j++) { const a = this.t * -3 + i * TAU / 5 + j * 0.17, d = 76 - j * 5.6; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.stroke(); } c.globalAlpha = 1;
        }
        c.rotate(this.t * 0.5); art.sprite(c, 'portal');
      }, 0);
      if (front && g.tag) this.tag(g.x, g.y - 128 * g.s + Math.sin(this.t * 7) * 6, g.tag, '#ffe066', 30);
    }
  }

  /** Pizzahütten und die Tasche am Rand. */
  pizzaHuts(game, cx, vw) {
    const h = game.pizza?.here, c = this.c, w = game.world; if (!h || game.hidden || !art.images.reise) return;
    const target = game.pizza.target;
    for (const o of h.huts) {
      if (o.x < cx - 200 || o.x > cx + vw + 200) continue;
      const low = Math.max(o.y, w.groundAt(o.x + 78) ?? o.y), hop = o.fed && o.fed < 1.6 ? Math.abs(Math.sin(o.fed * 9)) * 0.06 * (1.6 - o.fed) : 0;
      this.at(o.x, low + 4, () => art.sprite(c, `pizza-${game.map}`, 1 - hop * 0.6, 1 + hop));
      if (o === target) this.tag(o.x + 10, low - 205 + Math.sin(this.t * 9) * 7, '▼', '#ffe066', 38); else if (o.fed) this.tag(o.x + 10, low - 205, '♥', '#ff8fa3', 34);
    }
  }
  pizzas(game) {
    const p = game.pizza, c = this.c; if (!p || game.hidden || !art.images.reise) return;
    const n = p.next, { x: cx, viewH } = this.cam, edge = cx + this.w / this.h * viewH; if (n && (n.x > edge - 60 || n.y - 60 > this.cam.y + viewH)) { // noch nicht im Bild: Wegweiser am rechten Rand, der schneller pocht, je näher sie ist
      const k = 1 - clamp((n.x - game.rider.x - PIZZA.far) / (PIZZA.soon - PIZZA.far), 0, 1), beat = 1 + Math.abs(Math.sin(this.t * (4 + k * 6))) * 0.16, x = edge - 120, y = Math.min(game.rider.y + 10, this.cam.y + viewH * 0.55);
      this.at(x, y, () => { c.scale(beat * 0.5, beat * 0.5); c.fillStyle = '#fff8ea'; c.strokeStyle = '#3a2130'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 112, 0, TAU); c.fill(); c.stroke(); c.scale(0.86, 0.86); c.translate(0, 84); art.sprite(c, `pizza-${game.map}`); }); this.tag(x + 78, y + 12, '▶', '#ffe066', 40); this.tag(x, y + 92, `${Math.max(1, Math.round((n.x - game.rider.x) / 25))} m`, '#ffe066', 26);
    }
    if (p.here && !p.here.on) { const b = p.here.bag; this.at(b.x, b.y - 8 - Math.abs(Math.sin(this.t * 4)) * 12, () => art.sprite(c, 'ranzen'), Math.sin(this.t * 4) * 0.08); this.tag(b.x, b.y - 96 + Math.sin(this.t * 8) * 6, '▼', '#ffe066', 30); }
    for (const s of p.shots) { const f = clamp(s.t / s.time, 0, 1); this.at(s.from.x + (s.to.x - s.from.x) * f, s.from.y + (s.to.y - s.from.y) * f - Math.sin(f * Math.PI) * 70, () => art.sprite(c, 'pizza'), f * 9); }
  }

  /** Heißluftballons: Der Nullpunkt der Bilder ist die Kuppe, auf der man federt. */
  balloons(b, cx, vw) {
    const c = this.c, h = b.here;
    for (let i = BALLON.count - 1; i >= 0; i--) {
      const p = b.top(i); if (p.x < cx - 160 || p.x > cx + vw + 160) continue;
      const q = Math.exp(-h.hit[i] * 4.5) * Math.sin(Math.min(h.hit[i], 2) * 15 + 1.2) * (h.hit[i] < 2 ? 0.2 : 0), s = BALLON.size[i];
      this.at(p.x, p.y + q * 40, () => art.sprite(c, 'ballon', s * (1 + q * 0.6), s * (1 - q)), i ? Math.sin(this.t * 1.1 + i) * 0.03 : 0);
      if (h.phase === 'wait' && i === 0) this.tag(p.x, p.y - 34 + Math.sin(this.t * 8) * 6, '▼', '#ffd25a', 30);
    }
  }

  /** Tier-Taxi: das winkende Tier am Rand und alle, die gerade abgesprungen sind. */
  taxi(game, dt) {
    const c = this.c, g = game.taxi?.guest;
    if (g) { const hop = g.missed ? 0 : Math.abs(Math.sin(this.t * 7)) * 9; this.at(g.x, g.y + 2, () => { art.shadow(c, 0, 0, 17); c.translate(0, -hop); art.sprite(c, 'duckWave', 1.05); }, 0); if (!g.missed) this.tag(g.x, g.y - 76 - hop, '!', '#ffd25a', 30); }
    this.hops = this.hops.filter(d => { d.age += dt; d.vy += 1100 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += 5 * dt; const y = game.world.groundAt(d.x); if (y != null && d.y > y) { d.y = y; d.vy *= -0.35; d.vx *= 0.8; d.a = 0; } return d.age < 2.2; });
    for (const d of this.hops) { c.globalAlpha = clamp((2.2 - d.age) * 3, 0, 1); this.at(d.x, d.y, () => art.sprite(c, 'duckCall', 0.8), d.a); } c.globalAlpha = 1;
  }

  /** Wirbelsturm mit kreisendem Treibgut. front: was vor dem Fahrer liegt. */
  twister(g, r, front) {
    if (!art.images.wunder) return;
    const c = this.c, h = g.here, t = this.t, grow = clamp(h.age * 1.5, 0, 1), fade = h.over ? clamp(1 - (r.x - h.x) / 1100, 0, 1) : 1;
    const funnel = a => { c.globalAlpha = a * fade; this.at(h.x, h.y + 6, () => { c.transform(1 + Math.sin(t * 9) * 0.025, 0, Math.sin(t * 2.3) * 0.07, grow, 0, 0); art.sprite(c, 'sturm'); }); c.globalAlpha = 1; };
    const bits = near => { for (let i = 0; i < 9; i++) { const a = t * (3.4 + (i % 3) * 0.6) + i * 2.4, z = -Math.sin(a); if (z > 0 !== near) continue; const p = (i + 1) / 10, rad = 50 + 125 * p; c.globalAlpha = fade; this.at(h.x + Math.cos(a) * rad + Math.sin(t * 2.3) * 0.07 * -540 * p, h.y - 30 - p * 470 * grow - Math.sin(a) * 10, () => art.sprite(c, `treib${i % 5}`, (0.72 + z * 0.16) * grow), t * 2 + i); } c.globalAlpha = 1; };
    if (!front) { bits(false); funnel(1); if (!h.on) bits(true); return; }
    if (!h.on) return;
    if (!h.front) funnel(0.72); bits(true);
    if (g.now) this.tag(r.x, r.y - 78, 'Jetzt!', '#7dff8a');
  }

  /** Seilbahn mit drei Gondeln, an jeder hängt eine Schaukel. */
  gondolas(g, cx, vw) {
    if (!art.images.wunder) return;
    const c = this.c, h = g.here, line = x => g.game.line(x).y - GONDEL.cable, a = Math.max(cx - 40, h.zone.x0 - 400), b = Math.min(cx + vw + 40, h.zone.x1 + 900), rope = (w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let x = a; x <= b + 30; x += 30) c.lineTo(Math.min(x, b), line(Math.min(x, b))); c.stroke(); };
    if (b <= a) return; c.lineCap = 'round'; c.lineJoin = 'round';
    for (let x = Math.ceil(a / 900) * 900; x < b; x += 900) { const y = line(x), foot = g.game.world.groundAt(x); if (foot == null) continue; for (const [w, col] of [[17, '#3a2130'], [11, '#8b93a8']]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x + 3, foot + 9); c.lineTo(x, y - 6); c.moveTo(x - 24, y - 4); c.lineTo(x + 24, y + 14); c.stroke(); } }
    rope(7, '#3a2130'); rope(3, '#c9d2e6');
    for (let i = 0; i < GONDEL.count; i++) {
      const p = g.cab(i); if (p.x < cx - 160 || p.x > cx + vw + 160) continue;
      const mine = h.phase === 'swing' && i === h.i, th = mine ? g.theta(h) : Math.sin(this.t * 1.7 + i) * 0.06, q = g.bar(i, th), y0 = p.y + GONDEL.cabin - 4;
      for (const [w, col] of [[5, '#3a2130'], [2.2, '#d9b98a']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const s of [-1, 1]) { c.moveTo(p.x + s * 16, y0); c.lineTo(q.x + s * 24 * Math.cos(th) , q.y - s * 24 * Math.sin(th) - 14); } c.stroke(); }
      this.at(p.x, p.y, () => art.sprite(c, 'gondel'), Math.sin(this.t * 1.3 + i) * 0.02 + th * -0.05); this.at(q.x, q.y, () => art.sprite(c, 'schaukel'), -th);
      if (h.phase === 'wait' && i === 0) this.tag(q.x, q.y + 44 + Math.sin(this.t * 8) * 6, '▲', '#ffd25a', 30);
      if (mine) this.tag(q.x + 60, q.y - 40, g.now ? 'Jetzt!' : '', '#7dff8a', 30);
    }
  }

  /** Ufo: Jagd, Absturz und das leere Ufo, das auf einen wartet. */
  ufo(g, r, dt) {
    this.saucer = r.saucer; if (!art.images.ufo) return;
    const c = this.c, h = g.here, t = this.t;
    if (h && h.lead < 1750) {
      const fall = h.phase === 'fall', bob = Math.sin(t * 3.4) * 5, l = g.game.line(h.x); this.at(h.x, l.y + 1, () => art.shadow(c, 0, 0, 62, 0.22), Math.atan(l.k));
      if (h.aim > 0) { const p = 1 - h.aim / UFO.aim; c.globalAlpha = 0.35 + p * 0.5; c.strokeStyle = h.top ? '#c25bff' : '#6dff5a'; c.lineWidth = 5 + p * 5; c.beginPath(); c.ellipse(h.x - 6, h.y + 18, 88 - p * 40, 26 - p * 8, 0, 0, TAU); c.stroke(); c.globalAlpha = 1; this.tag(h.x, h.y - 92, h.top ? 'Unten bleiben' : 'Springen!', h.top ? '#e0a6ff' : '#9dff8a', 25); }
      this.at(h.x, h.y + bob, () => art.sprite(c, fall ? h.t < 0.35 ? 'ufo1' : 'ufo2' : 'ufo0'), fall ? Math.sin(h.t * 9) * 0.25 * Math.exp(-h.t) : Math.sin(t * 2.1) * 0.06 + (h.aim > 0 ? -0.1 : 0.05));
      if (fall && dt && Math.random() < 0.6) this.add(h.x - 30 + Math.random() * 60, h.y - 10, r.vx * 0.8, -60 - Math.random() * 90, 0.7, 5 + Math.random() * 7, 'smoke', -40);
      if (fall && h.t > 0.5) this.tag(h.x, h.y - 100, 'Einsteigen!', '#ffd25a', 24);
    }
    for (const d of g.dolls) {
      if (!d.sit) { this.at(d.x, d.y - 24, () => art.sprite(c, 'ufoRoll', 1.1), d.a); continue; }
      const land = Math.exp(-d.sit * 7) * Math.cos(d.sit * 26) * 0.28; this.at(d.x, d.y + 2, () => { c.scale(1.4 + land, 1.4 - land); art.sprite(c, 'ufoSit'); }, Math.atan(g.game.world.slopeAt(d.x)) * 0.5 + Math.sin(t * 4) * 0.05); this.dizzy(d.x, d.y - 104, 0);
    }
  }
  ufoRings(g, r) {
    if (!art.images.ufo) return;
    const c = this.c, t = this.t;
    for (const o of g.rings) { const k = 1 + Math.sin(t * 22) * 0.08; for (let i = 2; i >= 0; i--) { c.globalAlpha = i ? 0.2 : 1; this.at(o.x + i * 22, o.y, () => art.sprite(c, o.top ? 'ringHigh' : 'ringLow', k * (1.3 - i * 0.12)), 0.35); } c.globalAlpha = 1; }
    if (g.held) for (let i = 0; i < 3; i++) this.at(r.x, r.y - 8 - i * 24 + Math.sin(t * 9 + i) * 5, () => art.sprite(c, 'ringLow', 1.15), Math.sin(t * 12 + i) * 0.12);
  }

  gangBalls(g) {
    if (!art.images.gang) return;
    const c = this.c;
    for (const b of g.balls) {
      const y = g.game.line(b.x).y; if (!b.passed) this.at(b.x, y + 1, () => art.shadow(c, 0, 0, 24, 0.3), Math.atan(g.game.line(b.x).k));
      for (let i = 3; i > 0; i--) { c.globalAlpha = 0.13; this.at(b.x + i * 15, b.y - i * 2, () => art.sprite(c, 'gangBall', 1 - i * 0.12), b.a); } c.globalAlpha = 1;
      this.at(b.x, b.y, () => art.sprite(c, 'gangBall'), b.a);
    }
    for (const b of g.back) { for (let i = 3; i > 0; i--) { c.globalAlpha = 0.16; this.at(b.x - i * 20, b.y + i * 3, () => art.sprite(c, 'gangBall', 0.85 - i * 0.12), b.a); } c.globalAlpha = 1; this.at(b.x, b.y, () => art.sprite(c, 'gangBall', 0.85), b.a); }
  }

  /** Nach einem Treffer kleben Kleckse auf dem Bild und rutschen herunter. */
  smears(dt) {
    if (!this.smear) return;
    const c = this.c, col = BALL[this.map.id] ?? BALL.berg; let live = false;
    for (const s of this.smear) {
      s.age += dt; if (s.age < 0) { live = true; continue; } const a = clamp(1.5 - s.age, 0, 1) * 0.92; if (!a) continue; live = true;
      const R = s.s * this.h * clamp(s.age * 14, 0, 1); c.globalAlpha = a;
      this.at(s.x * this.w, s.y * this.h + s.age * s.age * this.h * 0.07, () => { for (const [k, tone] of [[1.06, col[1]], [1, col[0]]]) { c.fillStyle = tone; c.beginPath(); const at = i => { const q = i / 11 * TAU, n = R * k * (0.72 + 0.42 * hash((i % 11) + s.a * 9)); return [Math.cos(q) * n, Math.sin(q) * n]; }; for (let i = 0; i <= 11; i++) { const [x, y] = at(i), [u, v] = at(i + 1); if (!i) c.moveTo((x + u) / 2, (y + v) / 2); else c.quadraticCurveTo(x, y, (x + u) / 2, (y + v) / 2); } c.fill(); } }, s.a);
    }
    c.globalAlpha = 1; if (!live) this.smear = null;
  }

  /** Die Feder des Rettungssprungs bleibt im Schnee zurück und wippt aus. */
  coil(dt) {
    const s = this.spring; if (!s) return;
    if ((s.age += dt) > 1.6 || !art.images.rettung) { if (s.age > 1.6) this.spring = null; return; }
    const c = this.c, im = art.images.rettung, k = 120 / im.height, pop = 1 + Math.cos(s.age * 24) * 0.45 * Math.exp(-s.age * 3.4);
    this.at(s.x, s.y + 8, () => { c.globalAlpha = Math.min(1, (1.6 - s.age) * 3); c.scale(k * (1.2 - 0.2 * pop), k * pop); c.drawImage(im, -im.width / 2, -im.height); c.globalAlpha = 1; });
  }

  /** Der verbrauchte Schutzhelm fliegt davon. */
  helmet(dt) {
    const h = this.lid, im = art.images.helm; if (!h) return;
    h.age += dt; h.vy += 900 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.a -= dt * 9; if (h.age > 1.4) { this.lid = null; return; }
    if (im) this.at(h.x, h.y, () => { const k = 46 / im.width; this.c.scale(k, k); this.c.drawImage(im, -im.width / 2, -im.height / 2); }, h.a);
  }

  /** Luftkissen unter dem Board: pralle Luftringe, die sich beim Tippen aufblähen. */
  airbag(r, dt) {
    this.puffed = clamp((this.puffed ?? 0) + (r.puff > 0 && r.state === 'air' ? dt * 9 : -dt * 5), 0, 1); this.cushionAge = (this.cushionAge ?? 9) + dt;
    if (this.puffed <= 0) return;
    const c = this.c, pop = 1 + 0.35 * Math.exp(-this.cushionAge * 9), s = this.puffed;
    this.at(r.x, r.y + 9, () => {
      const g = c.createRadialGradient(0, -3, 4, 0, 0, 54); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.55, 'rgba(190,240,255,.7)'); g.addColorStop(1, 'rgba(141,240,255,0)');
      c.save(); c.scale(s * pop, s * (0.34 + 0.05 * Math.sin(this.t * 22)) / Math.sqrt(pop)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 54, 0, TAU); c.fill(); c.restore();
      c.lineCap = 'round'; c.strokeStyle = '#ffffff';
      for (let i = 0; i < 3; i++) { const f = (this.t * 2.4 + i / 3) % 1; c.globalAlpha = s * (1 - f) * 0.8; c.lineWidth = 3.2 * (1 - f) + 0.8; c.beginPath(); c.ellipse(0, 6 + f * 26, 30 + f * 26, 6 + f * 5, 0, 0, TAU); c.stroke(); }
      c.globalAlpha = 1;
    }, clamp(r.vy / 2200, -0.2, 0.3));
  }

  /** Loopings: hintere Stützen, dann die Schiene als Ring mit Lämpchen; oben der Stern zum Antippen. */
  rings(w, cx, vw) {
    const c = this.c, tones = this.look.loop ?? ['#5a1f4e', '#ff5fa8', '#ffd3e8', '#ffe066'];
    for (const l of w.loops ?? []) {
      if (l.x + l.r + 260 < cx || l.x - l.r - 420 > cx + vw) continue;
      const on = l.done && l.star, at = a => [l.x + LOOP.shift * a / TAU + Math.sin(a) * (l.r + 7), l.y + l.k * LOOP.shift * a / TAU - (1 - Math.cos(a)) * (l.r + 7) + 7];
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (const a of [1.9, 2.6, 3.7, 4.4]) { const [x, y] = at(a), foot = x + (a < Math.PI ? 46 : -46), g = w.groundAt(foot) ?? y; for (const [col, lw] of [['#3a2130', 13], [this.look.loopPost ?? '#ffc531', 8]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y); c.lineTo(foot, g + 6); c.stroke(); } }
      const path = (off = 0) => { c.beginPath(); for (let a = 0; a <= TAU + 0.01; a += TAU / 72) { const [x, y] = at(a); c.lineTo(x + Math.sin(a) * off, y + Math.cos(a) * off); } };
      for (const [col, lw, off] of [['#3a2130', 21, 0], [tones[1], 15, 0], [tones[2], 3.4, -4.5], [tones[0], 2.6, 4.5]]) { c.strokeStyle = col; c.lineWidth = lw; path(off); c.stroke(); }
      for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * TAU, [x, y] = at(a), lit = (Math.floor(this.t * 7) + i) % 3 === 0; c.fillStyle = lit ? '#fffbe0' : tones[3]; c.beginPath(); c.arc(x + Math.sin(a) * 1.5, y + Math.cos(a) * 1.5, lit ? 4.6 : 3.2, 0, TAU); c.fill(); }
      for (const o of l.coins) if (!o.taken) { const [x, y] = at(o.a); this.at(x - Math.sin(o.a) * 38, y - Math.cos(o.a) * 38, () => art.coin(c, this.t * 4 + o.a * 3)); }
      const [sx, sy] = at(Math.PI), s = (on ? 25 : 19) + Math.sin(this.t * 7) * 2.5; // Stern innen unter dem Scheitel
      this.at(sx, sy + 44, () => { c.rotate(Math.sin(this.t * 2) * 0.2); c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? s * 0.46 : s, a = i / 10 * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fillStyle = on ? '#fffbe0' : '#ffd23f'; c.strokeStyle = '#3a2130'; c.lineWidth = 4; c.stroke(); c.fill(); });
      if (l.first) for (let i = 0; i < 4; i++) { // Schwungpfeile davor
        const x = l.x - 70 - i * 62, y = w.groundAt(x); if (y == null) continue; const glow = 0.4 + 0.6 * Math.max(0, Math.sin(this.t * 10 + i * 1.3));
        this.at(x, y - 4, () => { for (const [col, lw, al] of [['#3a2130', 11, 0.85], ['#ffe066', 6, glow]]) { c.strokeStyle = col; c.globalAlpha = al; c.lineWidth = lw; c.beginPath(); c.moveTo(-9, -15); c.lineTo(7, -5); c.lineTo(-9, 5); c.stroke(); } c.globalAlpha = 1; }, Math.atan(w.slopeAt(x)));
      }
    }
  }

  /** Wolken über einem Steilhang, zwischen denen man hindurchsegelt. */
  hangClouds(w, cx, vw) {
    const c = this.c;
    for (const h of w.hangs) for (let i = 0; i < 7; i++) {
      const x = h.x0 + 260 + i * 330, s = 0.3 + hash(h.x0 + i) * 0.28; if (x > h.x1 || x < cx - 260 || x > cx + vw + 260) continue;
      c.globalAlpha = 0.85 * (this.look.clouds ?? 1); this.at(x, (w.groundAt(x) ?? h.y) - 330 - hash(h.x0 + i * 3) * 420, () => art.sprite(c, `cloud${i % 4}`, s));
    }
    c.globalAlpha = 1;
  }

  /** Schanzen im Snowpark: blaue Kante mit Streifen und Fahnen an der Absprungkante. */
  kickers(w, cx, vw) {
    const c = this.c;
    for (const k of w.kickers) {
      if (k.x1 < cx - 60 || k.x0 > cx + vw + 60) continue;
      const line = (from, to, dy) => { c.beginPath(); for (let x = from; x <= to; x += STEP) c.lineTo(x, w.groundAt(x) + dy); c.stroke(); };
      c.lineCap = 'butt'; c.lineJoin = 'round';
      for (const [col, lw, dy] of [['#1d2740', 17, 11], ['#1f7fe0', 12, 11], ['#8fd2ff', 2.6, 6.5]]) { c.strokeStyle = col; c.lineWidth = lw; line(k.x0, k.x1, dy); }
      c.strokeStyle = '#ffffff'; c.lineWidth = 12; for (let x = Math.ceil(k.x0 / STEP) * STEP + 20; x < k.x1 - 10; x += 50) line(x, x + STEP, 11);
      const y = w.groundAt(k.x1);
      this.at(k.x1 - 5, y, () => { c.lineCap = 'round'; c.strokeStyle = '#1d2740'; c.lineWidth = 4.5; c.beginPath(); c.moveTo(0, 4); c.lineTo(0, -74); c.stroke(); const f = Math.sin(this.t * 7 + k.x0) * 4; c.fillStyle = ['#ff4f7b', '#ffc531', '#18b6c4'][Math.floor(hash(k.x0) * 3)]; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, -74); c.quadraticCurveTo(-18, -70 + f, -36, -61 + f); c.quadraticCurveTo(-18, -54 + f, 0, -48); c.closePath(); c.fill(); c.stroke(); });
    }
  }

  /** Absprungrampen: leuchtende Pfeile auf dem Schnee und zwei Fahnen am Rand. */
  ramps(w, cx, vw) {
    const c = this.c;
    for (const l of [...w.leaps, ...w.towers.map(t => ({ x: t.x0 }))]) {
      if (l.x < cx - 260 || l.x - 300 > cx + vw) continue;
      for (let i = 0; i < 4; i++) {
        const x = l.x - 30 - i * 58, y = w.groundAt(x); if (y == null) continue;
        const on = 0.45 + 0.55 * Math.max(0, Math.sin(this.t * 9 + i * 1.3));
        this.at(x, y - 4, () => { c.lineCap = c.lineJoin = 'round'; for (const [col, lw] of [['#3a2130', 11], ['#ffc531', 6]]) { c.strokeStyle = col; c.globalAlpha = col === '#3a2130' ? 0.85 : on; c.lineWidth = lw; c.beginPath(); c.moveTo(-9, -15); c.lineTo(7, -5); c.lineTo(-9, 5); c.stroke(); } }, Math.atan(w.slopeAt(x)));
      }
      c.globalAlpha = 1;
    }
  }

  /** Hochweg: Stützen, dann die Plattformen mit ihren Münzen. */
  high(w, cx, vw) {
    const c = this.c, list = w.floors.filter(f => f.x1 > cx - 60 && f.x0 < cx + vw + 60), y = (f, x) => f.y0 + (f.y1 - f.y0) * (x - f.x0) / (f.x1 - f.x0);
    for (const f of list) {
      if (f.tower.cloud) { this.bank(w, f, y); continue; }
      const n = Math.max(2, Math.round((f.x1 - f.x0) / 330));
      for (let i = 0; i < n; i++) {
        const x = f.x0 + 70 + (f.x1 - f.x0 - 140) * i / (n - 1), base = f.top ? w.floors.find(o => !o.top && x > o.x0 && x < o.x1) : null;
        if (f.top && !base) continue; // über einer Lücke steht nichts
        const foot = base ? y(base, x) + 4 : (w.groundAt(x) ?? y(f, x)) + 13;
        this.at(x, y(f, x) + 14, () => art.post(c, foot - y(f, x) - 14));
        if (!base) this.at(x, foot - 13, () => { c.fillStyle = this.look.edge[1]; c.beginPath(); c.moveTo(-40, 6); c.quadraticCurveTo(-20, -9, 0, -8); c.quadraticCurveTo(22, -9, 42, 6); c.lineTo(42, 19); c.lineTo(-40, 19); c.fill(); }, Math.atan(w.slopeAt(x)));
      }
    }
    for (const f of list) if (!f.tower.cloud) this.at(f.x0, f.y0, () => art.beam(c, Math.hypot(f.x1 - f.x0, f.y1 - f.y0)), Math.atan((f.y1 - f.y0) / (f.x1 - f.x0)));
    if (list.length) for (const o of w.coins) if (!o.taken && o.x > cx - 40 && o.x < cx + vw + 40) this.at(o.x, o.y, () => o.gem != null ? art.gem(c, o.gem, this.t * 3 + o.x * 0.01, GEMS[o.gem].color) : art.coin(c, this.t * 4 + o.x * 0.01));
  }

  /** Eine Wolke zum Surfen: dicke Wattebäusche mit heller Oberkante, die unter dem Board nachgeben. */
  bank(w, f, y) {
    const c = this.c, r = this.on, a = Math.atan((f.y1 - f.y0) / (f.x1 - f.x0)), dip = x => r?.floor === f ? 13 * Math.exp(-(((x - r.x) / 95) ** 2)) : 0, n = Math.ceil((f.x1 - f.x0) / 92);
    const at = i => f.x0 + 34 + (f.x1 - f.x0 - 68) * i / n, bob = i => Math.sin(this.t * 1.6 + i * 1.7 + f.x0) * 2.5;
    c.globalAlpha = 0.95; for (let i = 0; i <= n; i += 2) { const x = at(i); this.at(x, y(f, x) + 58 + bob(i), () => art.sprite(c, `cloud${i % 4}`, 0.27 + hash(f.x0 + i) * 0.08), a * 0.6); }
    c.globalAlpha = 1;
    for (const [col, dy, rad] of [['#b9cfec', 25, 30], ['#e6f0fc', 21, 28], ['#ffffff', 17, 23]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= n; i++) { const x = at(i), q = rad * (0.82 + hash(f.x0 + i * 3) * 0.36), top = y(f, x) + dy + dip(x) + bob(i) * 0.4 + (q - rad) * 0.5; c.moveTo(x + q * 2.1, top); c.ellipse(x, top, q * 2.1, q, a, 0, TAU); } c.fill(); }
  }

  /** Zweite Ebene: die Höhle unter der Piste, ihre Decke mit den brüchigen Stellen und alles, was darin liegt. */
  decks(w, pal, cx, vw, cy, vh) {
    const c = this.c, im = art.images.ebene, [light, mid, dark] = this.look.deck?.floor ?? [];
    for (const d of w.decks) {
      const b = d.below, xa = Math.max(d.x0 - 40, cx - 20), end = d.lift ? d.lift + 150 : d.x1, xb = Math.min(end, cx + vw + 20);
      if (xb <= xa) continue;
      const xs = []; for (let x = Math.ceil(xa / STEP) * STEP; x < xb; x += STEP) xs.push(x); xs.unshift(xa); xs.push(xb);
      const wall = x => Math.min(1, Math.sqrt(Math.max(0, Math.min((x - d.x0 + 40) / 130, d.lift ? (end - x) / 130 : 1)))); // runde Enden
      const roof = x => { const r = b.roofAt(x - (x >= d.x1 && !d.lift ? 0.5 : 0)), f = b.groundAt(x); return f - (f - r) * wall(x); };
      const holes = [...d.thin.map(t => t.broken), d.out].filter(Boolean);
      c.save(); c.beginPath();
      xs.forEach((x, i) => i ? c.lineTo(x, roof(x)) : c.moveTo(x, roof(x)));
      for (let i = xs.length - 1; i >= 0; i--) c.lineTo(xs[i], b.groundAt(xs[i]) + 3);
      c.closePath();
      for (const h of holes) { const y0 = w.groundAt(h.x0) - 1, y1 = w.groundAt(h.x1) - 1; c.moveTo(h.x0, y0); c.lineTo(h.x1, y1); c.lineTo(h.x1 - 8, y1 + 95); c.lineTo(h.x0 + 12, y0 + 95); c.closePath(); }
      c.clip();
      c.fillStyle = dark; c.fillRect(xa, cy - 20, xb - xa, vh + 40);
      c.save();
      if (im) { // zieht langsamer vorbei als die Piste und folgt ihr in der Höhe
        const H = 560, k = H / im.height, step = im.width * k, off = cx * 0.55, first = Math.floor((cx - off) / step);
        const m1 = clamp(cx + vw, d.x0 + 700, end), m0 = clamp(cx, d.x0 - 100, m1 - 700), mid = (m0 + m1) / 2, tilt = (b.groundAt(m1 - 1) - b.groundAt(m0)) / (m1 - 1 - m0), y = (b.groundAt(m0) + b.groundAt(m1 - 1)) / 2 - H + 120;
        c.transform(1, tilt, 0, 1, 0, y - tilt * mid);
        for (let i = first; i * step + off < cx + vw; i++) { c.save(); c.translate(i * step + off + (i & 1 ? step : 0), 0); c.scale(i & 1 ? -k : k, k); c.drawImage(im, 0, 0); c.restore(); }
      }
      c.restore();
      // Schatten unter der Decke und Dunst am Boden
      c.lineJoin = 'round';
      for (const [lw, a] of [[90, 0.16], [52, 0.2], [22, 0.3]]) { c.strokeStyle = `rgba(10,8,26,${a})`; c.lineWidth = lw; c.beginPath(); xs.forEach((x, i) => i ? c.lineTo(x, roof(x)) : c.moveTo(x, roof(x))); c.stroke(); }
      for (const s of b.spikes) if (!s.hit && s.x > cx - 120 && s.x < cx + vw + 120) { const h = Math.max(120, s.tip - b.roofAt(s.x) + 14); art.deckPart(c, 'spike', s.x - h * 0.594, s.tip - h, h * 1.1875, h); }
      c.restore();
      if (this.wall) { c.fillStyle = '#1c2432'; c.beginPath(); xs.forEach((x, i) => i ? c.lineTo(x, b.groundAt(x) + 6) : c.moveTo(x, b.groundAt(x) + 6)); c.lineTo(xb, cy + vh + 40); c.lineTo(xa, cy + vh + 40); c.fill(); } // unter dem Bahnhof ist kein Haus
      for (const [col, lw, dy] of [[dark, 20, 10], [mid, 13, 7], [light, 5, 2]]) { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'butt'; c.beginPath(); xs.forEach((x, i) => { const y = b.groundAt(x) + dy; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); }
      this.objects(b, pal, cx, vw);
      if (d.lift && d.lift < cx + vw + 90 && d.lift > cx - 90) this.at(d.lift + 20, b.groundAt(d.lift + 20) + 13, () => art.geyser(c, this.t + d.lift), Math.atan(b.slopeAt(d.lift + 20)));
      // Decke über dem See: Platten, an den brüchigen Stellen gesprungen, in den Löchern nichts
      if (d.lake < cx - 40 || d.x0 > cx + vw + 40) continue;
      c.save();
      if (holes.length) { c.beginPath(); c.rect(cx - 100, cy - 100, vw + 200, vh + 200); for (const h of holes) c.rect(h.x0, w.groundAt(h.x0) - 40, h.x1 - h.x0, 170); c.clip('evenodd'); }
      const n = 5, len = (d.lake - d.x0) / n;
      for (let i = 0; i < n; i++) { const x = d.x0 + i * len; if (x < cx + vw + 20 && x + len > cx - 20) this.at(x, w.groundAt(x), () => art.deckPart(c, 'slab', -1, -5, len + 2, 76), Math.atan(0.07)); }
      for (const t of d.thin) {
        if (t.x0 > cx + vw + 20 || t.x1 < cx - 20) continue;
        const j = t.touched && !t.broken ? 3 : 0, glow = 0.5 + 0.5 * Math.sin(this.t * 5);
        this.at(t.x0 + (Math.random() - 0.5) * j, w.groundAt(t.x0) + (Math.random() - 0.5) * j, () => {
          art.deckPart(c, 'thin', -6, -8, 192, 82);
          if (!t.broken) { c.globalAlpha = 0.25 + glow * 0.45; c.strokeStyle = '#ffe066'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(4, -9); c.lineTo(176, -9); c.stroke(); c.globalAlpha = 1; }
        }, Math.atan(0.07));
      }
      c.restore();
    }
  }

  objects(w, pal, cx, vw) {
    const c = this.c, seen = x => x > cx - 90 && x < cx + vw + 90, look = this.look.rail;
    for (const v of w.vents) if (seen(v.x)) this.at(v.x, v.y + 13, () => art.geyser(c, this.t + v.x, v.secret), Math.atan(w.slopeAt(v.x)));
    for (const r of w.rails) {
      if (r.x1 < cx || r.x0 > cx + vw) continue;
      if (r.lights) { this.polar(r, cx, vw); continue; } if (r.frost) { this.iceRail(r, cx, vw); continue; } if (this.look.train && !r.secret && art.images.globus) { train(this, w, r, cx, vw); continue; }
      const k = (r.y1 - r.y0) / (r.x1 - r.x0), n = Math.ceil((r.x1 - r.x0) / (look.every ?? 90)), neon = r.secret ? (Math.sin(this.t * 23) + Math.sin(this.t * 9) > -0.9 ? '#ffd23f' : '#7a5a10') : look.neon?.[Math.floor(hash(r.x0) * 3)];
      c.lineCap = 'butt';
      for (let i = 0; i <= n; i++) {
        const x = r.x0 + 6 + (r.x1 - r.x0 - 12) * i / n, g = w.groundAt(x);
        if (g == null) continue;
        for (const [col, lw] of [[look.post[0], look.post[2]], [look.post[1], look.post[2] * 0.63]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x, r.y0 + k * (x - r.x0)); c.lineTo(x, g + 5); c.stroke(); }
      }
      c.lineCap = 'round';
      const beam = look.beam ?? [[`${neon}2e`, 30, 4], [`${neon}55`, 18, 4], ['#1c1838', 11, 4], [neon, 8, 4], ['#ffffff', 2.6, 3]];
      for (const [col, lw, dy] of beam) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(r.x0, r.y0 + dy); c.lineTo(r.x1, r.y1 + dy); c.stroke(); }
    }
    for (const k of w.rocks) if (!k.hit && seen(k.x)) this.at(k.x, k.y, () => art.rock(c, k.size, k.x), Math.atan(w.slopeAt(k.x)) * 0.5);
    for (const m of w.mounts) {
      if (m.taken || !seen(m.x)) continue;
      this.at(m.x, m.y + 2, () => m.kind === 'glider' ? (c.translate(0, 26 + Math.sin(this.t * 2.6) * 5), art.glider(c, this.t * 1.1, 0.35)) : m.kind === 'duck' ? art.herd(c, this.t, w.slopeAt(m.x)) : m.kind === 'yeti' ? art.yeti(c, null, this.t) : (art.shadow(c, 0, -1, 56), art.snowmobile(c, this.t, false)), m.kind === 'snowmobile' ? Math.atan(w.slopeAt(m.x)) : 0);
      const by = m.y - ({ yeti: 122, duck: 72, glider: 66 }[m.kind] ?? 80) + Math.sin(this.t * 6) * 6;
      c.fillStyle = '#ffc531'; c.strokeStyle = '#3a2130'; c.lineWidth = 3.4; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(m.x - 12, by - 12); c.lineTo(m.x + 12, by - 12); c.lineTo(m.x, by + 5); c.closePath(); c.stroke(); c.fill();
    }
    for (const o of w.coins) if (!o.taken && seen(o.x)) this.at(o.x, o.y, () => o.gem != null ? art.gem(c, o.gem, this.t * 3 + o.x * 0.01, GEMS[o.gem].color) : art.coin(c, this.t * 4 + o.x * 0.01));
  }

  updateTrails(game, dt, colors) {
    const r = game.rider, tr = this.trail;
    const on = r.state === 'ground' || r.state === 'crash';
    if (on && dt && !r.floor) tr.push({ x: r.x - 8, y: r.y - 3 }); else if (tr.length && tr[tr.length - 1]) tr.push(null);
    while (tr.length > 260) tr.shift();
    if (on && dt && r.speed > 200 && Math.random() < r.speed / 900) {
      this.add(r.x - (r.mount === 'duck' ? 48 : 26), r.y - 2, r.vx * 0.35 - Math.random() * 90, r.vy * 0.3 - 40 - Math.random() * 110, 0.3 + Math.random() * 0.35, 2 + Math.random() * 5, 'snow', 420);
    }
    if (r.belly > 0 && on && dt) for (let i = 0; i < 2; i++) this.add(r.x + 40 - Math.random() * 90, r.y - 2, r.vx * 0.55 + Math.random() * 120, r.vy * 0.5 - 20 - Math.random() * 90, 0.3 + Math.random() * 0.3, 2 + Math.random() * 5, 'snow', 420);
    if (r.state === 'grind' && dt) for (let i = 0; i < 2; i++) this.add(r.x - 14, r.y, -Math.random() * 160 + r.vx * 0.4, -60 - Math.random() * 160, 0.25 + Math.random() * 0.2, 2, Math.random() < 0.5 ? '#ffe066' : '#ff9d3c', 700);
    if (['meteor', 'phoenix'].includes(r.stunt?.id) && dt) for (let i = 0; i < 3; i++) this.add(r.x - 62 - Math.random() * 50, r.y - 24 - Math.random() * 60, r.vx * 0.4 + (Math.random() - 0.5) * 100, r.vy * 0.3 - 40 - Math.random() * 90, 0.35 + Math.random() * 0.4, 2 + Math.random() * 4, ['#ffe26a', '#ff8a1f', '#d8301a'][i], -60);
    if (r.stunt?.id === 'handstand' && dt) for (let i = 0; i < 3; i++) this.add(r.x - 14, r.y, -Math.random() * 200 + r.vx * 0.4, -80 - Math.random() * 220, 0.35, 2.4, i % 2 ? '#ffe066' : '#8df0ff', 600);
    if (r.stunt?.id === 'wirbel' && dt) for (let i = 0; i < 3; i++) this.add(r.x + (Math.random() - 0.5) * 80, r.y - Math.random() * 90, r.vx * 0.55 + (Math.random() - 0.5) * 120, r.vy * 0.4 - 60 - Math.random() * 160, 0.35 + Math.random() * 0.35, 2 + Math.random() * 4, ['#ffe26a', '#ff8a1f', '#d8301a'][i], -120);
    const kind = game.active?.kind;
    if (kind === 'rakete') { colors = ['#ff7a2f', '#ffd94f']; if (dt) for (let i = 0; i < 2; i++) this.add(r.x - 34, r.y - 22, r.vx * 0.3 - 120 - Math.random() * 160, 60 + Math.random() * 90, 0.35 + Math.random() * 0.3, 3 + Math.random() * 4, ['#ffe066', '#ff9d3c', 'snow'][i + (Math.random() < 0.3 ? 1 : 0)], -120); }
    if (kind === 'eis') { colors = ['#7fe0ee', '#e4fbff']; if (dt && Math.random() < 0.7) this.add(r.x - 20, r.y - 4, r.vx * 0.4, -60 - Math.random() * 120, 0.5, 2 + Math.random() * 2.5, Math.random() < 0.5 ? '#c9f7ff' : '#7fe0ee', 380); }
    if (kind === 'mond') { colors = ['#8f7bff', '#ffe9a8']; if (dt && Math.random() < 0.6) this.add(r.x - 14, r.y - 20 - Math.random() * 20, r.vx * 0.5, -20 + Math.random() * 60, 0.8, 1.5 + Math.random() * 2, Math.random() < 0.5 ? '#ffe9a8' : '#cabfff', 40); }
    if (kind === 'glut') { colors = ['#ff6a1f', '#ffd94f']; if (dt) for (let i = 0; i < 2; i++) this.add(r.x - 10 - Math.random() * 40, r.y - 2, r.vx * 0.15, -40 - Math.random() * 130, 0.5 + Math.random() * 0.4, 3 + Math.random() * 4, ['#ffe26a', '#ff8a1f', '#d8301a'][(Math.random() * 3) | 0], -40); }
    if (kind === 'duese') { colors = ['#3fe6ff', '#ffffff']; if (dt) for (let i = 0; i < (game.holding ? 3 : 1); i++) this.add(r.x - 22, r.y - 18, r.vx * 0.5 - 60 * Math.random(), r.vy * 0.4 + 120 + Math.random() * 160, 0.35 + Math.random() * 0.2, 2.5 + Math.random() * 3.5, ['#8df0ff', '#ffffff', '#3fb6ff'][i], -60); }
    if (kind === 'bahn') { colors = ['#5dffc0', '#b48cff']; if (dt && Math.random() < 0.7) this.add(r.x - 20, r.y - 2, r.vx * 0.3, 20 + Math.random() * 90, 0.8, 2 + Math.random() * 3, Math.random() < 0.5 ? '#8dffd8' : '#c9a6ff', -20); }
    if (kind === 'flug') { colors = ['#ffe066', '#fff3c4']; const hot = game.active.heat ?? 0; if (dt && Math.random() < 0.25 + hot) this.add(r.x - 30 - Math.random() * 30, r.y - 40 + Math.random() * 30, r.vx * 0.35, 30 + Math.random() * 80, 1, 2 + Math.random() * 3, Math.random() < hot ? '#ff9a2e' : '#fff8e2', hot > 0.3 ? 420 : 60); }
    if (kind === 'feder') colors = ['#ff8fc7', '#ffe066'];
    if (kind === 'werk') { colors = ['#ffd25a', '#ff5a4a']; if (dt && game.active.dash) { this.turbo = Math.max(this.turbo, 0.5); for (let i = 0; i < 2; i++) this.add(r.x - 24, r.y - 30 + Math.random() * 30, r.vx * 0.25, (Math.random() - 0.5) * 220, 0.45, 2 + Math.random() * 3, ['#ffe066', '#ff8a1f', '#ffffff'][(Math.random() * 3) | 0], 200); } }
    // Farbband bei Extratempo
    if (dt) { this.ribbon.push((game.boost > 0 || r.mount === 'racer' || kind === 'rakete' || ['eis', 'mond', 'glut', 'duese', 'feder', 'bahn', 'flug'].includes(kind) || game.active?.dash) && r.state !== 'dead' ? { x: r.x, y: r.y - 14 } : null); if (this.ribbon.length > 26) this.ribbon.shift(); }
    const c = this.c, rb = this.ribbon; c.lineCap = 'round';
    for (let i = 1; i < rb.length; i++) {
      const a = rb[i - 1], b = rb[i]; if (!a || !b) continue;
      const f = i / rb.length;
      for (const [o, col] of [[-6, colors[1]], [4, colors[0]]]) { c.globalAlpha = f * 0.75; c.strokeStyle = col; c.lineWidth = 2 + f * 9; c.beginPath(); c.moveTo(a.x, a.y + o); c.lineTo(b.x, b.y + o); c.stroke(); }
    }
    c.globalAlpha = 1;
  }

  /** Ein Streifen Eis entlang einer Höhenlinie. */
  ice(x0, x1, at, deep) {
    const c = this.c; c.lineJoin = 'round'; c.lineCap = 'butt';
    const line = (dy, lw, col) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); let on = false; for (let x = x0; ; x = Math.min(x1, x + 12)) { const y = at(x); if (y == null) on = false; else { on ? c.lineTo(x, y + dy) : c.moveTo(x, y + dy); on = true; } if (x >= x1) break; } c.stroke(); };
    line(deep, deep * 2, 'rgba(120,215,240,.5)'); line(7, 14, 'rgba(190,243,255,.85)'); line(1, 3, '#ffffff');
    c.fillStyle = '#fff'; for (let x = Math.ceil(x0 / 46) * 46; x < x1; x += 46) { const s = Math.sin(this.t * 5 + x), y = at(x); if (s < 0.2 || y == null) continue; const q = s * 5; c.beginPath(); c.moveTo(x, y + 12 - q * 2); c.lineTo(x + q * 0.6, y + 12); c.lineTo(x, y + 12 + q * 2); c.lineTo(x - q * 0.6, y + 12); c.fill(); }
  }

  /** Eisbahn in der Luft: wächst mit dem Strahl, unten hängen Eiszapfen. */
  iceRail(r, cx, vw) {
    const c = this.c, x0 = Math.max(r.x0, cx - 20), x1 = Math.min(r.x1, cx + vw + 20); if (x1 <= x0) return; const at = x => railAt(r, x).y;
    for (let x = Math.ceil(x0 / 22) * 22; x < x1 - 8; x += 22) { const y = at(x) + 10, n = Math.min(1, (x1 - x) / 120, (r.x1 - x) / 160, (x - r.x0) / 60), d = (12 + hash(x) * 30) * n; c.fillStyle = hash(x + 3) < 0.5 ? 'rgba(150,228,246,.9)' : 'rgba(205,246,255,.9)'; c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x + (hash(x + 1) - 0.5) * 5, y + d); c.lineTo(x + 8, y); c.fill(); }
    c.lineCap = 'round'; c.strokeStyle = '#3b8fb0'; c.lineWidth = 20; c.beginPath(); for (let x = x0; x < x1; x += 12) c.lineTo(x, at(x) + 7); c.lineTo(x1, at(x1) + 7); c.stroke(); this.ice(x0, x1, at, 8);
  }

  /** Der Strahl aus ihren Händen auf die Stelle, an der das Eis gerade entsteht. */
  beam(game, dt) {
    const a = game.active, r = game.rider; if (!game.drawing || game.over || ['dead', 'crash', 'roof', 'loop'].includes(r.state) || r.stunt || Math.abs(r.spin) > 4) return;
    const c = this.c, k = Math.min(1, (a.time - a.left) * 6, a.left * 4), cos = Math.cos(r.angle), sin = Math.sin(r.angle), hx = r.x + 21 * cos + 33 * sin, hy = r.y + 21 * sin - 33 * cos, rail = a.rail, tx = rail.x1, ty = rail.y1 + 4, L = Math.hypot(tx - hx, ty - hy) || 1, nx = -(ty - hy) / L, ny = (tx - hx) / L;
    c.save(); c.globalAlpha = k; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [w0, w1, col] of [[12, 78, 'rgba(90,205,250,.34)'], [8, 46, 'rgba(150,232,255,.62)'], [4, 18, 'rgba(255,255,255,.95)']]) { c.fillStyle = col; c.beginPath(); for (const side of [1, -1]) for (let i = 0; i <= 8; i++) { const f = side > 0 ? i / 8 : 1 - i / 8, w = (w0 + (w1 - w0) * f) * 0.5 * side + Math.sin(this.t * 31 + f * 11) * 3 * f; c.lineTo(hx + (tx - hx) * f + nx * w, hy + (ty - hy) * f + ny * w); } c.fill(); }
    for (let i = 0; i < 3; i++) { const p = (this.t * 2.6 + i / 3) % 1, x = hx + (tx - hx) * p + nx * Math.sin(p * 9 + i * 2) * 14 * p, y = hy + (ty - hy) * p + ny * Math.sin(p * 9 + i * 2) * 14 * p, s = 4 + p * 9; c.strokeStyle = '#fff'; c.lineWidth = 2.4; for (let j = 0; j < 3; j++) { const q = this.t * 5 + j * TAU / 6; c.beginPath(); c.moveTo(x - Math.cos(q) * s, y - Math.sin(q) * s); c.lineTo(x + Math.cos(q) * s, y + Math.sin(q) * s); c.stroke(); } } // Schneeflocken im Strahl
    const g = c.createRadialGradient(hx, hy, 1, hx, hy, 23); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, 'rgba(160,236,255,.9)'); g.addColorStop(1, 'rgba(120,220,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(hx, hy, 23, 0, TAU); c.fill(); c.restore();
    if (dt) for (let i = 0; i < 2; i++) this.add(tx + (Math.random() - 0.5) * 50, ty - 4, r.vx * 0.5 + (Math.random() - 0.3) * 260, -60 - Math.random() * 220, 0.5, 2 + Math.random() * 4, Math.random() < 0.5 ? '#ffffff' : '#8fe6f5', 600);
  }

  /** Polarlicht-Bahn: unter der hellen Kante wehen grüne und violette Schleier. */
  polar(r, cx, vw) {
    const c = this.c, a = Math.max(r.x0, cx - 20), b = Math.min(r.x1, cx + vw + 20), t = this.t; if (b <= a) return;
    for (let x = Math.floor(a / 14) * 14; x < b; x += 14) {
      const y = railAt(r, x).y, n = Math.sin(x * 0.011 + t * 1.3), deep = 62 + 34 * Math.sin(x * 0.023 - t * 2.1) + 18 * n, fade = Math.min(1, (x - r.x0) / 200, (r.x1 - x) / 200), g = c.createLinearGradient(0, y, 0, y + deep);
      g.addColorStop(0, `rgba(${n > 0 ? '40,235,150' : '40,200,235'},${0.8 * fade})`); g.addColorStop(0.5, `rgba(140,70,245,${0.5 * fade})`); g.addColorStop(1, 'rgba(150,60,255,0)'); c.fillStyle = g; c.fillRect(x, y, 14, deep);
    }
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [w, col] of [[11, 'rgba(20,70,90,.55)'], [7, '#5dffc0'], [2.6, '#f4fff9']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let x = a; x < b; x += 10) c.lineTo(x, railAt(r, x).y + 2); c.stroke(); }
  }

  /** Ringe der Kuhglocke, und die Glocke selbst schwingt über dem Kopf. */
  bell(game, dt) {
    const c = this.c, r = game.rider, on = game.active?.kind === 'glocke'; c.lineCap = 'round';
    this.tolls = this.tolls.filter(v => (v.age += dt) < 0.75);
    for (const v of this.tolls) { const f = v.age / 0.75; if (f < 0) continue; for (const [col, lw] of [['#b5701a', 15], ['#ffe066', 8]]) { c.globalAlpha = Math.min(1, (1 - f) * 1.5); c.strokeStyle = col; c.lineWidth = lw * (1 - f * 0.5); c.beginPath(); c.arc(r.x, r.y - 70, 30 + f * 500, 0, TAU); c.stroke(); } }
    c.globalAlpha = 1; this.toll = Math.max(0, (this.toll ?? 0) - dt); if (!on) return;
    const s = Math.min(1, (game.active.time - game.active.left) * 5, game.active.left * 4) * (1 + 0.16 * (this.toll / 0.4)); this.at(r.x + 4, r.y - 148, () => art.sprite(c, 'glocke', s), Math.sin(game.active.left * Math.PI / 0.8) * 0.5);
  }

  /** Anzeige beim Aufziehen: ein Ring, der sich füllt, mit grünem Bereich zum Loslassen. */
  winder(game) {
    const c = this.c, r = game.rider, k = wound(game.active), from = -Math.PI * 0.75, span = Math.PI * 1.5, at = v => from + span * clamp(v / WERK.over, 0, 1), good = k >= WERK.green[0] && k <= WERK.green[1] + 0.02; c.save(); c.translate(r.x, r.y - 32); c.lineCap = 'butt';
    for (const [a, b, col, lw] of [[0, WERK.over, '#3a2130', 19], [0, WERK.over, 'rgba(255,248,234,.85)', 12], [WERK.green[0], WERK.green[1], '#58d96a', 12], [WERK.green[1], WERK.over, '#ff6a5a', 12]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(0, 0, 74, at(a), at(b)); c.stroke(); }
    const q = at(k); c.rotate(q); c.fillStyle = good ? '#7dff8a' : '#ffd23f'; c.strokeStyle = '#3a2130'; c.lineWidth = 4; c.beginPath(); c.moveTo(60, 0); c.lineTo(94, -11); c.lineTo(94, 11); c.closePath(); c.fill(); c.stroke(); c.restore();
    if (good) this.tag(r.x, r.y - 126, 'Loslassen!', '#7dff8a', 30);
  }

  /** Schallwellen des Brüllers, sie laufen der Lawine entgegen. */
  roar(r, dt) {
    if (!this.waves.length) return;
    const c = this.c; c.lineCap = 'round';
    this.waves = this.waves.filter(v => (v.age += dt) < 0.8);
    for (const v of this.waves) if (v.age > 0) {
      const f = v.age / 0.8, rad = 30 + f * 520;
      for (const [col, lw] of [['#58c94a', 17], ['#ffffff', 8]]) { c.globalAlpha = Math.min(1, (1 - f) * 1.6); c.strokeStyle = col; c.lineWidth = lw * (1 - f * 0.5); c.beginPath(); c.arc(r.x, r.y - 40, rad, Math.PI * 0.72, Math.PI * 1.34); c.stroke(); }
    }
    c.globalAlpha = 1;
  }

  player(game, dt, board, mode, { look = '', scarf, outfit } = {}) {
    const c = this.c, r = game.rider;
    if (this.lost) {
      const l = this.lost; l.age += dt; l.vy += 900 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.a += 4 * dt;
      if (l.age > 1.5) this.lost = null;
      else this.at(l.x, l.y - 30, () => { c.translate(0, 30); l.kind === 'duck' ? art.sprite(c, 'duck2') : l.kind === 'racer' ? art.racer(c, this.t) : l.kind === 'gang' ? art.snowmobile(c, this.t, false) : l.kind === 'yeti' ? art.yeti(c, this.t * 2) : art.snowmobile(c, this.t); }, l.a);
    }
    if (r.state === 'dead') return;
    this.squash = Math.max(0, this.squash - dt * 3.2);
    this.run += dt * clamp(r.speed / 260, 1.2, 3.2);
    const air = r.state === 'air', flip = air && Math.abs(r.spin) > 4, crash = r.state === 'crash', fly = r.mount === 'glider', big = ['yeti', 'snowmobile', 'racer'].includes(r.mount);
    const name = r.state === 'roof' && game.host === game.ort ? game.ort.pose : big ? (r.mount === 'yeti' && !(r.belly > 0) ? 'cling' : 'sit') : fly && !r.saucer || r.state === 'roof' && game.host === game.gondel && game.gondel.here?.phase !== 'fly' ? 'hang' : fly ? 'sit' : r.state === 'roof' && game.host === game.surfer ? game.surfer.here?.flip > 0 ? 'grab' : 'surf' : r.state === 'roof' && game.host !== game.raupe ? 'air' : flip ? 'grab' : !crash && game.active?.dash ? 'super' : !crash && game.active?.kind === 'werk' && game.active.wind != null ? 'tuck' : !crash && game.active?.kind === 'eis' && !r.mount ? 'cast' : !crash && game.active?.kind === 'flug' && !r.mount ? game.active.man?.id === 'sturz' ? 'super' : game.active.man?.id === 'looping' ? 'tuck' : 'wings' : air ? 'air' : crash ? 'air' : r.state === 'grind' ? 'grind' : r.mount ? 'surf' : 'ride';
    const stunt = r.stunt && !r.mount ? { id: r.stunt.id, phase: clamp(1 - r.stunt.left / r.stunt.time, 0, 1) } : null;
    // Kleine Zusatzbewegungen: in die Knie nach der Landung, Arme im Fahrtwind, Balance auf der Schiene
    const t = this.t, wave = Math.sin(t * 5), fast = clamp((r.speed - 380) / 500, 0, 1), add = {};
    if (big) { add.hy = Math.sin(t * 13) * 0.5 + this.squash * 2; add.head = Math.sin(t * 6) * 0.04; if (air) { add.ru = add.rl = -0.5; add.fu = add.fl = -0.5; } }
    else if (fly) { const s = Math.sin(t * 3.2); add.hx = s * 1.5; add.torso = s * 0.05; add.rx = s * 2; add.fx = s * 2; }
    else if (crash) { add.ru = Math.sin(t * 21) * 0.9; add.fu = Math.cos(t * 19) * 0.9; add.rl = Math.sin(t * 25); add.fl = Math.cos(t * 23); add.hy = 4; }
    else if (air) { const v = clamp(r.vy / 700, -1, 1); if (!flip) { add.ru = v * 0.35; add.rl = v * 0.5; add.fu = -v * 0.35; add.fl = -v * 0.5; add.hy = v * 2.5; } }
    else if (r.state === 'grind') { const b = Math.sin(t * 8); add.torso = b * 0.09; add.ru = b * 0.35; add.fu = b * 0.35; add.hx = b * 1.2; }
    else { add.hy = this.squash * 8 + fast * 2.6 + wave * 0.5; add.torso = fast * 0.16 + this.squash * 0.2 + wave * 0.02; add.ru = wave * 0.1 + fast * 0.25 + this.squash * 0.5; add.rl = wave * 0.16; add.fu = wave * 0.08 - this.squash * 0.5; add.fl = -wave * 0.12; add.head = -fast * 0.08; }
    if (mode === 'menu') { add.hy = wave * 0.7 - 1; }
    const world = c.getTransform();
    if (this.proud > 0) this.proud = r.state === 'crash' || r.state === 'dead' || stunt || flip || fly ? 0 : this.proud - dt;
    const cool = this.proud > 0 ? 1 - this.proud / 1.35 : 0;
    const pose = this.puppet.update(stunt ? STUNT_POSE[stunt.id] : cool && !big && name === 'ride' ? 'cool' : name, dt, stunt ? {} : add), rocket = game.active?.kind === 'rakete' ? t : null, jet = game.active?.kind === 'duese' ? { t, full: game.holding } : null, launcher = (game.active?.kind === 'werfer' || this.tube > 0) && !crash ? this.recoil : null, figure = opts => art.rider(c, pose, { tail: (_, neck) => this.drawScarf(world, neck, r, dt, scarf), look, scarf, outfit, rocket, jet, launcher, wings: this.wing > 0.01 ? { open: this.wing, beat: Math.sin(this.beat) * (game.holding ? 1 : 0.28) } : null, key: this.key, back: this.aimBack, stunt, cool, ...opts });
    this.recoil = Math.max(0, this.recoil - dt * 5); this.tube = Math.max(0, (this.tube ?? 0) - dt);
    this.shells(game, dt);
    // Schatten am Boden zeigt, wo man landet
    const ground = game.under(r.x, r.y);
    if (ground != null && !r.loop && r.state !== 'roof') { const up = clamp(1 - (ground - r.y) / 420, 0, 1); this.at(r.x, ground + 1, () => art.shadow(c, 0, 0, (big ? 50 : 36) * (0.5 + up * 0.5), 0.3 * up), Math.atan(game.slopeAt(r.x))); }
    if (r.invuln > 0 && !r.mount && !r.plunge && !r.loop && r.state !== 'roof' && !game.active && !(ground - r.y > 300) && Math.sin(this.t * 34) > 0.5) c.globalAlpha = 0.55;
    this.followers(r, dt); this.buddy(game, dt);
    const pivot = big ? 40 : 28; this.airbag(r, dt); this.coil(dt); this.helmet(dt);
    this.key = (this.key ?? 0.5) + dt * (game.active?.dash ? -46 : game.active?.wind != null ? 7 + wound(game.active) * 5 : game.active?.ort && game.active.kind === 'werk' ? 12 : 0.5);
    this.wing = clamp((this.wing ?? 0) + (game.active?.kind === 'flug' && !crash ? dt * 5 : -dt * 3), 0, 1); this.beat = (this.beat ?? 0) + dt * (game.holding ? 15 : 4);
    this.chute = clamp(this.chute + ((game.active?.kind === 'schirm' || r.wing === 2) && (air || game.ort?.here) && !fly ? dt * 4 : -dt * 3.5), 0, 1);
    if (this.chute > 0) this.at(r.x, r.y - pivot - 8, () => art.canopy(c, this.chute), Math.sin(t * 1.7) * 0.07 + clamp(r.vy / 2600, -0.2, 0.2));
    c.save(); if (r.loop) { c.translate(r.x, r.y); c.rotate(r.angle); } else { c.translate(r.x, r.y - pivot + 2); c.rotate(r.angle); c.translate(0, pivot); }
    if (flip && !r.mount) { // Schwungbögen beim Backflip, sie laufen Nase und Heck hinterher
      c.lineCap = 'round';
      for (const from of [0.15, Math.PI + 0.15]) for (let i = 0; i < 9; i++) { c.strokeStyle = `rgba(255,255,255,${0.55 * (1 - i / 9)})`; c.lineWidth = 4 * (1 - i / 10); c.beginPath(); c.arc(0, -28, 47, from + i * 0.13, from + i * 0.13 + 0.15); c.stroke(); }
    }
    const slide = r.mount === 'yeti' && r.belly > 0 && art.belly(c, this.t, this.map.id);
    if (slide) { c.translate(slide[0], slide[1]); figure({ seated: true }); } else if (r.mount === 'yeti') { // huckepack: erst die Person, dann der Läufer davor; auf dem Kamel sitzt man im Sattel
      const phase = air ? 0.05 : this.run * 0.8, bob = Math.abs(Math.sin(phase * TAU)) * 5, saddle = art.cut('yeti0').seat;
      if (saddle) { art.yeti(c, phase); c.translate(saddle[0], saddle[1] - bob); figure({ seated: true }); } else {
      c.save(); c.translate(-29, -67 - bob); c.rotate(0.1); c.scale(0.86, 0.86); figure({ seated: true }); c.restore();
      art.yeti(c, phase); }
    } else if (r.mount === 'racer') {
      const [sx, sy] = art.RACER.seat; c.save(); c.translate(sx, sy); figure({ seated: true }); c.restore(); art.racer(c, this.t);
    } else if (r.mount === 'snowmobile') {
      const { seat } = art.snowmobile(c, this.t);
      for (let i = (game.taxi?.on ?? 0) - 1; i >= 0; i--) { c.save(); c.translate(seat[0] - 20 - i * 15, seat[1] + 5 - (i % 2) * 7 + Math.sin(t * 9 + i * 2) * 1.5); art.sprite(c, 'duckWave', 0.62 - i * 0.04); c.restore(); }
      const rim = art.cut('sled').rim; if (rim) { c.beginPath(); c.rect(-220, -460, 440, 460 + rim); c.clip(); } c.translate(seat[0], seat[1]); figure({ seated: true }); // in der Tasse: die Beine sind darin
    } else if (r.mount === 'duck') {
      const back = art.duck(c, this.t * 5); c.translate(-5, back); figure({});
    } else if (fly && r.saucer) { // im erbeuteten Ufo
      c.translate(0, Math.sin(t * 5) * 3); c.save(); c.translate(0, -34); art.sprite(c, 'ufo2'); c.restore(); c.save(); c.beginPath(); c.rect(-70, -190, 140, 143); c.clip(); c.translate(4, -50); figure({ seated: true }); c.restore();
    } else if (fly) { // an der Stange unter dem Glider; gegen Ende stottert der Antrieb
      const low = r.fly < 1.6 && !(r.rise > 0) && Math.sin(t * 26) > 0.2;
      c.save(); c.translate(2, -58); art.glider(c, t * (game.holding ? 2.6 : 1.3), low ? 0.25 : game.holding ? 1.2 : 0.75); c.restore();
      figure({ board });
    } else {
      const own = game.active?.kind;
      if (own === 'kugel') { // oben auf dem rollenden Schneeball, der immer größer wird
        const p = 1 - game.active.left / game.active.time, rad = 24 + 34 * Math.sqrt(p), ball = art.cut('schneeball'), s = rad / ball.rad; this.rolled = (this.rolled ?? 0) + dt * r.speed / rad;
        c.save(); c.translate(0, -rad + 2); c.rotate(this.rolled); art.sprite(c, 'schneeball', s); c.restore(); c.translate(Math.sin(t * 9) * 2, -rad * 2 + 5); c.rotate(Math.sin(t * 9) * 0.06);
        if (dt && (r.state === 'ground' || game.ort?.here)) for (let i = 0; i < 2; i++) this.add(r.x - rad * 0.6, r.y - 4, r.vx * 0.3, -60 - Math.random() * 160, 0.4, 3 + Math.random() * 5, 'snow', 420);
      } else if (own === 'feder') { const gap = clamp((game.ort?.here ? r.y + Math.max(0, game.ort.here.lift) : ground ?? r.y) - r.y + 7, 9, 30); c.translate(0, -5); c.save(); c.scale(1, gap / 30); art.sprite(c, 'feder'); c.restore(); }
      const man = own === 'flug' && game.active.man; if (man) { // Rolle und Schraube drehen sich um die Längsachse
        const p = clamp(man.t / man.time, 0, 1), s = p * p * (3 - 2 * p), turns = man.id === 'rolle' ? 1 : man.id === 'schraube' ? 2 : 0;
        if (turns) { const k = Math.cos(s * TAU * turns), orbit = man.id === 'schraube' ? 34 * Math.sin(p * Math.PI) : 0; c.translate(Math.cos(s * TAU * 2) * orbit * 0.4, Math.sin(s * TAU * 2) * orbit - 28); c.scale(1, Math.abs(k) < 0.14 ? 0.14 * (Math.sign(k) || 1) : k); c.translate(0, 28); }
      }
      if (own === 'griff') this.bandages(game); if (own === 'werk' && game.active.wind != null) { const k = wound(game.active); c.translate((Math.random() - 0.5) * k * 2.4, (Math.random() - 0.5) * k * 2.4); }
      figure({ board });
    }
    c.restore(); c.globalAlpha = 1;
  }

  /** Bandagen schnellen zu den Münzen, die gerade herangezogen werden. */
  bandages(game) {
    const c = this.c, r = game.rider, world = c.getTransform(), list = game.world.coins.filter(o => !o.taken && o.pulled && Math.hypot(o.x - r.x, o.y - r.y) > 50).slice(0, 5);
    c.restore(); c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; // in Weltkoordinaten
    list.forEach((o, i) => { for (const [w, col] of [[9, '#5a4632'], [5.5, '#f1e3c0']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let k = 0; k <= 10; k++) { const p = k / 10; c.lineTo(r.x + 6 + (o.x - r.x - 6) * p, r.y - 32 + (o.y - r.y + 32) * p + Math.sin(p * 9 + this.t * 16 + i) * 9 * Math.sin(p * Math.PI)); } c.stroke(); } });
    c.setTransform(world);
  }

  /** Raketen, Treffer und der Glider, der nach dem Absprung allein weiterfliegt. */
  shells(game, dt) {
    const c = this.c;
    for (const s of game.shots) {
      if (dt) this.add(s.x, s.y, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.45, 3 + Math.random() * 4, 'snow', -40);
      this.at(s.x, s.y, () => art.shell(c, this.t), s.a);
    }
    this.booms = this.booms.filter(b => (b.age += dt) < 0.55);
    for (const b of this.booms) this.at(b.x, b.y, () => art.boom(c, b.age / 0.55));
    const l = this.leave;
    if (l && (l.age += dt) < 1.8) { l.x += (game.rider.vx + 260 * l.age) * dt; l.y -= (60 + 330 * l.age) * dt; this.at(l.x, l.y, () => l.saucer ? art.sprite(c, 'ufo2') : art.glider(c, this.t * 2.6, 1.2), -0.35); } else this.leave = null;
  }

  /** Die übrigen Enten rutschen in der Spur hinterher. */
  followers(r, dt) {
    if (!r.herd) { this.path = []; return; }
    const c = this.c, p = this.path;
    if (dt) { p.unshift({ x: r.x, y: r.y, a: r.state === 'air' ? clamp(Math.atan2(r.vy, r.vx), -0.7, 0.7) : r.angle }); if (p.length > 90) p.pop(); }
    (r.mount === 'duck' ? [66, 122] : [88, 146, 198]).forEach((want, i) => {
      const q = trailPoint(p, want);
      if (q) this.at(q.x, q.y + 2, () => { c.scale(0.84 - i * 0.07, 0.84 - i * 0.07); art.duck(c, this.t * 5 + i * 1.7 + 1); }, q.a);
    });
  }

  /** Begleiter: folgt der Spur des Fahrers mit etwas Abstand, manche fliegen darüber. */
  buddy(game, dt) {
    const pet = petOf(game.pet), r = game.rider, p = this.steps, c = this.c;
    if (!pet || r.state === 'dead') return;
    if (dt) { p.unshift({ x: r.x, y: r.y, a: r.state === 'air' ? clamp(Math.atan2(r.vy, r.vx), -0.7, 0.7) : r.state === 'crash' ? 0 : r.angle }); if (p.length > 130) p.pop(); }
    this.petJoy = Math.max(0, this.petJoy - dt);
    const want = (r.herd ? 236 : ['yeti', 'snowmobile', 'racer'].includes(r.mount) ? 116 : 86) - Math.min(1, this.petJoy * 2) * 16, q = trailPoint(p, want) ?? (p.length ? { ...p.at(-1), x: r.x - want } : null);
    if (!q) return;
    const t = this.t, frame = this.petJoy > 0 ? 2 : Math.floor(t * (pet.fly ? 7 : 9)) & 1, bob = pet.fly ? Math.sin(t * 4) * 5 : pet.id === 'husky' ? -Math.abs(Math.sin(t * 14)) * 4 : 0;
    if (pet.fly) { const g = game.under(q.x, q.y); if (g != null && g - q.y < 160) this.at(q.x, g + 1, () => art.shadow(c, 0, 0, 14, 0.16)); }
    this.at(q.x, q.y + 2 - pet.fly + bob, () => { c.scale(1.28, 1.28); art.petSprite(c, pet.id, frame); }, q.a * (pet.fly ? 0.4 : 1));
    this.petAt = { x: q.x, y: q.y - pet.fly - 18 };
  }

  /** Tempolinien nach einem gestandenen Backflip. */
  streaks(game, dt) {
    const c = this.c, { w, h } = this;
    this.turbo = (game.boost > 0 || game.active?.kind === 'rakete' || game.rider.mount === 'racer' || game.rider.plunge) && !game.over ? Math.max(0.35, this.turbo - dt * 0.7) : Math.max(0, this.turbo - dt * 2.5);
    if (this.turbo <= 0 || this.calm) return;
    c.strokeStyle = '#fff'; c.lineCap = 'round';
    if (game.rider.plunge) { // senkrechte Striche nach oben
      const v = clamp(game.rider.vy / 1500, 0, 1);
      for (let i = 0; i < 26; i++) { const z = 0.6 + hash(i + 11), len = h * (0.12 + hash(i + 31) * 0.25) * v, y = h + len - ((this.t * 2.6 * z + hash(i)) % 1) * (h + len * 2); c.globalAlpha = v * (0.2 + hash(i + 5) * 0.35); c.lineWidth = 1 + z * 1.6; c.beginPath(); c.moveTo(hash(i + 71) * w, y); c.lineTo(hash(i + 71) * w - len * 0.12, y - len); c.stroke(); }
      c.globalAlpha = 1; return;
    }
    for (let i = 0; i < 16; i++) {
      const z = 0.6 + hash(i + 11), len = w * (0.08 + hash(i + 31) * 0.13), x = w + len - ((this.t * 1.5 * z + hash(i)) % 1) * (w + len * 2), y = h * (0.08 + hash(i + 71) * 0.84);
      c.globalAlpha = this.turbo * (0.18 + hash(i + 5) * 0.32); c.lineWidth = 1 + z * 1.3;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y + len * 0.12); c.stroke();
    }
    c.globalAlpha = 1;
  }

  /** Schal als kleine Punktkette, die dem Hals in Weltkoordinaten folgt. */
  drawScarf(world, neck, r, dt, id) {
    const c = this.c, p = world.inverse().multiply(c.getTransform()).transformPoint(new DOMPoint(neck.x, neck.y));
    if (!this.scarf || Math.hypot(this.scarf[0].x - p.x, this.scarf[0].y - p.y) > 200) this.scarf = Array.from({ length: 8 }, (_, i) => ({ x: p.x - i * 6, y: p.y }));
    const s = this.scarf; s[0] = { x: p.x, y: p.y };
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], b = s[i];
      b.y += 70 * dt + Math.sin(this.t * 17 - i * 1.1) * (r.speed / 520) * dt * 60;
      b.x -= 60 * dt;
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; b.x = a.x + (b.x - a.x) / d * 5.8; b.y = a.y + (b.y - a.y) / d * 5.8;
    }
    c.save(); c.setTransform(world); art.tail(c, id, s); c.restore();
  }

  particles(pal, dt) {
    const c = this.c;
    this.parts = this.parts.filter(p => (p.life -= dt) > 0);
    for (const p of this.parts) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const f = p.life / p.max; c.globalAlpha = Math.min(1, f * 1.6);
      if (p.color === 'snow') { const q = p.size * (2.4 - f); c.drawImage(this.dot, p.x - q, p.y - q, q * 2, q * 2); continue; }
      if (p.color === 'smoke') { c.globalAlpha = f * 0.5; c.fillStyle = '#4a4550'; c.beginPath(); c.arc(p.x, p.y, p.size * (2.6 - 1.6 * f), 0, TAU); c.fill(); continue; }
      c.fillStyle = p.color === 'rock' ? this.look.rubble : p.color;
      c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }

  avalanche(game, cx, cy, vh, dt) {
    // Wird sie zurückgeworfen, rollt die Front sichtbar zurück statt zu springen.
    const real = game.avalanche.x, ax = this.front = this.front == null || real > this.front ? real : Math.max(real, this.front - 1500 * dt);
    const c = this.c, w = game.surface, frozen = game.active?.kind === 'eis', t = this.still = frozen ? this.still ?? this.t : this.t;
    if (ax < cx - 330) return;
    const gy = x => w.groundAt(x) ?? (w.gapAt(x)?.y0 ?? 0);
    // Die Front lehnt nach hinten: jede höhere Reihe liegt weiter zurück.
    const base = gy(ax), full = clamp(Math.ceil((base - cy) / 74) + 1, 3, 9), crest = this.crest = clamp((this.crest ?? 0) + (game.surfer?.here ? dt * 2.4 : -dt * 1.5), 0, 1), rows = Math.round(lerp(full, 3, crest)), ceiling = lerp(cy - 60, Math.max(cy - 60, base - 118), crest), back = row => ax - 150 - row * 34;
    const { mass, spray } = this.look;
    c.fillStyle = mass ?? this.snow; c.beginPath(); c.moveTo(back(rows), ceiling); for (let x = back(rows); crest > 0.01 && x > cx - 60; x -= 60) c.lineTo(x, ceiling + (gy(x) - base) * crest); c.lineTo(cx - 60, ceiling + (gy(cx - 60) - base) * crest);
    for (let x = cx - 60; x < ax - 150; x += 24) c.lineTo(x, gy(x) + 14);
    c.lineTo(ax - 150, gy(ax - 150) + 14); c.fill();
    for (let row = rows - 1; row >= 0; row--) {
      for (let col = crest > 0.01 ? 6 : 2; col >= 0; col--) {
        const i = row * 3 + col, x = back(row) - col * 120 + 50 + Math.sin(t * 3.1 + i * 2.3) * 14;
        if (x < cx - 220) continue;
        const y = Math.min(gy(x), base + 80) - row * 74 + 18 + Math.sin(t * 4.2 + i * 1.9) * 12, s = 0.95 + hash(i + 3) * 0.35 + Math.sin(t * 5 + i) * 0.04;
        this.at(x, y, () => art.sprite(c, `puff${i % 4}`, s), Math.sin(t * 2.4 + i * 1.3) * 0.09);
      }
    }
    if (game.active?.kind === 'griff') for (let i = 0; i < 4; i++) { // gefesselt: Bandagen liegen um die Front
      const y = base - 24 - i * 52, x = ax - 40 - i * 30, w2 = Math.sin(this.t * 6 + i) * 5; for (const [col, lw] of [['#6b5636', 17], ['#efe0b8', 12]]) { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 210, y - 40 + w2); c.quadraticCurveTo(x - 20, y + 26, x + 46, y - 30 + w2); c.stroke(); }
    }
    if (frozen) { c.globalAlpha = 0.95; for (let i = 0; i < 4; i++) { const x = ax - 30 - i * 74; this.at(x, gy(x) + 12 - (i % 2) * 40 - i * 16, () => art.sprite(c, 'crystals', 1.5 + hash(i) * 0.8), -0.25 + hash(i + 5) * 0.5); } c.globalAlpha = 1; return; } // erstarrt
    if (dt && Math.random() < 0.8) this.add(ax + 40, gy(ax + 40) - Math.random() * 160, 260 + Math.random() * 320, -Math.random() * 220, 0.5 + Math.random() * 0.5, (4 + Math.random() * 9) * (this.look.lava ? 0.5 : 1), spray[Math.floor(Math.random() * spray.length)], 420);
  }

  /** Lichter, die nach der Abendtönung leuchten: Hüttenfenster, Scheinwerfer, Münzen. */
  lights(game, pal, cx, vw) {
    const c = this.c, w = game.surface, r = game.rider, k = clamp(pal.night * 1.1, 0, 1), seen = x => x > cx - 90 && x < cx + vw + 90;
    const glow = (x, y, rad, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, rgb(col, a * k)); g.addColorStop(1, rgb(col, 0)); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
    c.globalCompositeOperation = 'lighter';
    for (const d of w.decor) if (d.kind === 'cabin' && seen(d.x)) {
      const low = Math.max(d.y, w.groundAt(d.x + 46) ?? d.y), [wx, wy] = art.cut('cabin').window;
      glow(d.x + wx, low + 3 + wy, 46, [255, 170, 60], 0.5);
    }
    const lamp = art.cut('pine1').window; if (lamp) for (const d of w.decor) if (d.kind === 'pine' && seen(d.x) && Math.floor(hash(d.x) * 3) === 1) { const s = d.size * (0.8 + hash(d.x + 5) * 0.16); glow(d.x + lamp[0] * (hash(d.x + 9) > 0.5 ? s : -s), d.y + 3 + lamp[1] * s, 74, [255, 190, 90], 0.75); }
    for (const o of w.coins) if (!o.taken && seen(o.x)) glow(o.x, o.y, 22, [255, 190, 60], 0.4);
    if (r.mount === 'snowmobile' && r.state !== 'dead') this.at(r.x, r.y - 38, () => {
      c.translate(art.cut('sled').lamp[0], 40 + art.cut('sled').lamp[1]);
      for (const [open, a] of [[0.2, 0.1], [0.13, 0.12], [0.06, 0.14]]) { // drei Kegel ineinander geben einen weichen Rand
        const g = c.createRadialGradient(0, 0, 4, 0, 0, 260); g.addColorStop(0, `rgba(255,226,160,${a * k})`); g.addColorStop(1, 'rgba(255,226,160,0)');
        c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 260, 0.06 - open, 0.06 + open); c.fill();
      }
      glow(0, 0, 16, [255, 236, 190], 0.8);
    }, r.angle);
    c.globalCompositeOperation = 'source-over';
  }

  snowfall(dt, r, mode, wild) {
    const c = this.c, { w, h } = this, v = mode === 'run' && r.state !== 'dead' ? r.vx : 40, { color, fall, size, alpha } = this.look.flakes;
    c.fillStyle = color;
    for (const f of this.flakes) {
      f.x = ((f.x - (v * 0.35 * f.z + 14) * dt / w) % 1 + 1) % 1; f.y = ((f.y + (38 + 46 * f.z) * fall * dt / h) % 1 + 1) % 1;
      c.globalAlpha = (0.35 + f.z * 0.4) * alpha; c.beginPath(); c.arc(f.x * w, f.y * h, f.z * size, 0, TAU); c.fill();
      if (wild) for (let i = 1; i < 4; i++) { const a = this.t * (1.4 + f.z) + f.x * 9 + i * 2.1; c.beginPath(); c.arc(((f.x + i * 0.27 + Math.sin(a) * 0.07) % 1) * w, ((f.y + i * 0.31 + Math.cos(a) * 0.12 + 1) % 1) * h, f.z * size * 1.3, 0, TAU); c.fill(); }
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
      c.strokeStyle = '#3a2130';
      c.font = `900 ${big}px ${FONT}`; c.lineWidth = big * 0.2; c.strokeText(t.text, 0, 0); c.fillStyle = t.color; c.fillText(t.text, 0, 0);
      c.font = `800 ${big * 0.48}px ${FONT}`; c.lineWidth = big * 0.14; c.strokeText(t.sub, 0, big * 0.6); c.fillStyle = '#fff'; c.fillText(t.sub, 0, big * 0.6);
      c.restore();
    });
  }
}
