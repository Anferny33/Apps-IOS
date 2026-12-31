import { Game } from './game.js';
import { World } from './world.js';
import { Course } from './course.js';
import { Touch } from './input.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id), DT = 1 / 120, KEY = 'pulverjagd3d';
const FEEL = [['Lenkung: sanft', 92], ['Lenkung: normal', 62], ['Lenkung: direkt', 42]];
const save = { best: 0, muted: false, feel: 1, turned: false, jumped: false, flipped: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY))); } catch { /* ohne Speicher läuft alles weiter */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* dito */ } };
if (!FEEL[save.feel]) save.feel = 1;

let view, game, screen = 'loading', prev, last = 0, acc = 0, endTime = 0, trickTime = 0, model = 'Modell lädt …';
const sound = new Sound(), touch = new Touch(() => game), keys = new Set();
sound.setMuted(save.muted);

function show(name) { screen = name; document.body.dataset.screen = name; }
function newGame() {
  const seed = Number(new URLSearchParams(location.search).get('seed')) || (Math.random() * 2 ** 31) | 0;
  game = new Game({ seed, world: new World(seed), course: new Course(seed) });
  touch.reset(); keys.clear(); prev = snap(); acc = 0; endTime = 0; view.reset(game);
}
const snap = () => { const { x, y, z, angle, head } = game.rider; return { x, y, z, angle, head }; };

function start() { sound.unlock(); sound.play({ type: 'ui' }); if (game.time > 0) newGame(); show('run'); }
function pause() { if (screen !== 'run' || game.over) return; touch.reset(); keys.clear(); stick(); show('pause'); sound.quiet(); }
function menu() { newGame(); show('menu'); sound.quiet(); labels(); }
function finish() {
  const s = game.stats, record = game.score > save.best; if (record) { save.best = game.score; store(); }
  $('reason').textContent = game.overReason === 'gap' ? 'In den Abgrund gefahren' : 'Die Lawine hat dich erwischt';
  $('total').textContent = game.score.toLocaleString('de'); $('facts').textContent = `${record ? 'Neuer Rekord! ' : ''}${Math.floor(s.distance)} m · ${s.coins} Münzen · ${s.flips} ${s.flips === 1 ? 'Flip' : 'Flips'}`;
  touch.reset(); stick(); sound.quiet(); if (record) sound.play({ type: 'win' }); show('result');
}
function labels() {
  $('feel').textContent = FEEL[save.feel][0]; touch.reach = FEEL[save.feel][1]; $('best').textContent = save.best ? `Rekord ${save.best.toLocaleString('de')}` : '';
  for (const b of document.querySelectorAll('[data-mute]')) { b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9z"/>${save.muted ? '<path d="m15.5 8.5 6 7m0-7-6 7" stroke="#3a2130" stroke-width="2.2"/>' : '<path d="M16 8c2 2.200 2 5.800 0 8m2.600-11c4 4 4 10 0 14" fill="none" stroke="#3a2130" stroke-width="2"/>'}</svg>`; b.setAttribute('aria-pressed', String(save.muted)); }
}

// ---- Eingabe ----

const surface = $('view');
/** Steuerknüppel unter dem Finger zeichnen. */
function stick() {
  const s = touch.steer, on = !!s && !s.tap && screen === 'run', el = $('stick'); el.classList.toggle('on', on);
  if (on) { el.style.transform = `translate(${s.x0}px, ${s.sy}px)`; el.firstElementChild.style.transform = `translateX(${(s.x - s.x0) / touch.reach * 42}px)`; }
}
surface.addEventListener('pointerdown', e => { if (screen !== 'run' || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault(); sound.unlock(); try { surface.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ } touch.down(e.pointerId, e.clientX, e.clientY, e.timeStamp); stick(); });
surface.addEventListener('pointermove', e => { if (screen === 'run') { touch.move(e.pointerId, e.clientX, e.clientY); stick(); } });
for (const t of ['pointerup', 'pointercancel']) surface.addEventListener(t, e => { if (screen === 'run') { touch.up(e.pointerId, t === 'pointerup' ? e.timeStamp : Infinity); stick(); } });
for (const t of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, e => { if (!e.target.closest?.('button, .card')) e.preventDefault(); }, { passive: false });

const LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'], JUMP = ['Space', 'ArrowUp', 'KeyW'];
const steerKeys = () => { if (!touch.steer) game.steer = (RIGHT.some(k => keys.has(k)) ? 1 : 0) - (LEFT.some(k => keys.has(k)) ? 1 : 0); };
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'run') pause(); else if (screen === 'pause') show('run'); return; }
  if (screen !== 'run' || ![...LEFT, ...RIGHT, ...JUMP].includes(e.code)) return;
  e.preventDefault(); if (e.repeat) return;
  keys.add(e.code); if (JUMP.includes(e.code)) game.press(); steerKeys();
});
addEventListener('keyup', e => { if (!keys.delete(e.code) || !game) return; if (JUMP.includes(e.code)) game.release(); steerKeys(); });

$('start').onclick = start; $('again').onclick = () => { newGame(); start(); }; $('home').onclick = $('quit').onclick = menu;
$('pause').onpointerdown = $('pause').onclick = pause; // sofort, auch wenn der andere Daumen noch lenkt
 $('resume').onclick = () => { sound.unlock(); show('run'); };
$('feel').onclick = () => { save.feel = (save.feel + 1) % FEEL.length; store(); labels(); };
for (const b of document.querySelectorAll('[data-mute]')) b.onclick = () => { save.muted = !save.muted; sound.unlock(); sound.setMuted(save.muted); store(); labels(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); sound.suspend(); } });
addEventListener('blur', pause);

// ---- Anzeige ----

const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
function hud(dt) {
  const s = game.stats, r = game.rider, near = 1 - Math.min(1, Math.max(0, r.x - game.avalanche.x) / 1000);
  text('score', game.score.toLocaleString('de')); text('meters', `${Math.floor(s.distance)} m`); text('coins', String(s.coins)); text('mult', `×${game.mult}`);
  $('combo').classList.toggle('on', game.mult > 1); $('comboBar').style.setProperty('--p', `${game.comboTime / 5 * 100}%`);
  $('chase').style.width = `${near * 100}%`; $('chase').parentElement.classList.toggle('near', near > 0.6);
  trickTime -= dt; $('trick').classList.toggle('on', trickTime > 0);
  let hint = '';
  if (!save.turned) hint = 'Finger ziehen: lenken'; else if (!save.jumped) hint = 'Kurz tippen: springen'; else if (!save.flipped && r.state === 'air' && r.airTime > 0.12) hint = 'Neu drücken und halten: Backflip';
  if (hint) text('hint', hint); $('hint').classList.toggle('on', !!hint);
  if (!save.turned && Math.abs(game.steer) > 0.4 && game.time > 1) { save.turned = true; store(); }
}

function react(e) {
  sound.play(e); view.event(e);
  if (e.type === 'jump' && save.turned && !save.jumped) { save.jumped = true; store(); }
  if (e.type === 'trick') { text('trick', `${e.name} +${e.points}`); trickTime = 1.4; if (game.stats.flips && !save.flipped) { save.flipped = true; store(); } }
}

// Bildrate messen und bei Bedarf die Auflösung senken
const meter = { n: 0, t: 0, slow: 0, tries: [] };
function measure(dt) {
  meter.n++; meter.t += dt;
  if (meter.t < 0.5) return;
  const fps = meter.n / meter.t, i = view.gl.info.render;
  $('tech').textContent = `${Math.round(fps)} Bilder/s · ${i.calls} Aufrufe · ${Math.round(i.triangles / 1000)}k · ${view.quality.toFixed(2)}x · ${model}`;
  meter.slow = fps < 50 && screen === 'run' ? meter.slow + 1 : 0; meter.n = meter.t = 0;
  if (screen !== 'run' || meter.done) return;
  const was = meter.tries.at(-1);
  if (was && ++was.wait === 4 && fps < was.fps * 1.1) { view.quality = was.quality; meter.done = true; size(); } // brachte nichts (Stromsparmodus): wieder scharf stellen
  else if (meter.slow >= 4 && view.quality > 1) { meter.tries.push({ fps, quality: view.quality, wait: 0 }); view.quality = Math.max(1, view.quality - 0.25); meter.slow = 0; size(); }
}
const upright = matchMedia('(orientation: portrait) and (max-width: 820px)'); // dann verdeckt der Hinweis zum Drehen das Spiel
function size() { view.resize(innerWidth, innerHeight); if (upright.matches) pause(); if (game && screen !== 'loading') view.draw(game.rider, 0, screen !== 'menu'); }

function frame(now) {
  requestAnimationFrame(frame);
  const real = Math.min(0.25, (now - last) / 1000 || 0), dt = Math.min(0.05, real); last = now;
  const running = screen === 'run';
  if (running) {
    acc += dt;
    while (acc >= DT) { prev = snap(); touch.update(); game.step(DT); acc -= DT; }
    for (const e of game.drainEvents()) react(e);
    if (game.over && (endTime += dt) > 1) finish();
    hud(dt); if (screen === 'run') sound.update(game);
  }
  const a = running ? acc / DT : 1, r = game.rider, mix = k => prev[k] + (r[k] - prev[k]) * a, turn = Math.abs(r.angle - prev.angle) > 3;
  if (screen !== 'pause') view.draw({ x: mix('x'), y: mix('y'), z: mix('z'), angle: turn ? r.angle : mix('angle'), head: mix('head') }, dt, screen !== 'menu');
  measure(real);
}

async function boot() {
  try {
    const { View } = await import('./view.js');
    view = new View(surface);
  } catch (e) { $('loading').textContent = `3D startet auf diesem Gerät nicht (${String(e?.message ?? e).slice(0, 90)})`; return; }
  size(); addEventListener('resize', size); upright.addEventListener?.('change', size); newGame(); labels(); show('menu'); requestAnimationFrame(frame);
  const { probe } = await import('./probe.js');
  model = await probe('assets/tanne.glb', (geo, mat) => view.useTree(geo, mat));
}
boot();
if (new URLSearchParams(location.search).has('test')) window.__spiel = { touch, sound, get game() { return game; }, get view() { return view; }, get screen() { return screen; }, start, step(n) { for (let i = 0; i < n; i++) { prev = snap(); touch.update(); game.step(DT); for (const e of game.drainEvents()) react(e); } } };
