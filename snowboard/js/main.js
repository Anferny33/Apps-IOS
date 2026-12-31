// Verbindet Eingabe, Spielschleife, Oberfläche und Speicher.
import { Game, POWERS } from './game.js';
import { loadArt, sprite, rider } from './art.js';
import { Renderer } from './render.js';
import { Sound } from './audio.js';
import { BOARDS, loadSave, writeSave, missionProgress, missionText, finishRun, buyBoard, selectBoard, HEROES, buyHero, selectHero, unlockAll, TEST_KEY } from './progress.js';

const $ = id => document.getElementById(id);
const DT = 1 / 120;
const query = new URLSearchParams(location.search);
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const num = n => Math.floor(n).toLocaleString('de-DE');

CanvasRenderingContext2D.prototype.roundRect ??= function (x, y, w, h) { this.rect(x, y, w, h); };

// Testmodus: alles freigeschaltet, mit eigenem Spielstand. Der echte bleibt unberührt.
const TEST_ON = 'pulverjagd.testmodus';
let test = false;
try { test = storage.getItem(TEST_ON) === '1'; } catch { /* Speicher gesperrt */ }
const profile = on => on ? unlockAll(loadSave(storage, TEST_KEY)) : loadSave(storage);
let save = profile(test), other = null; // other: der gerade nicht benutzte Spielstand
let game, screen = 'menu', acc = 0, last = 0, overTime = 0, toastTime = 0, updated = false;
const doneToasts = new Set();
// Ohne die Bilder gibt es nichts zu sehen: erst laden, dann das Startbild zeigen.
try { await loadArt(); } catch {
  document.getElementById('loading').textContent = 'Die Bilder konnten nicht geladen werden. Prüfe die Verbindung und öffne das Spiel neu.';
  throw new Error('Bilder fehlen');
}
const view = new Renderer($('view')), sound = new Sound();
sound.setMuted(save.muted);

const board = () => BOARDS.find(b => b.id === save.board), hero = () => HEROES.find(h => h.id === save.hero);
// Während eines Laufs wird er so gespeichert, als wäre er jetzt zu Ende. Beendet iOS die
// pausierte App, bleibt alles erhalten; fährt man weiter, überschreibt der Endstand das.
let settled = true;
const store = () => writeSave(storage, settled ? save : finishRun(save, game.stats, game.score).save, test ? TEST_KEY : undefined);
const persist = s => { save = s; store(); };

function newGame() {
  const seed = Number(query.get('seed')) || (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  game = new Game({ seed, board: board().mods, power: hero().power });
  if (test) game.charge = 1; // im Testmodus gleich einsatzbereit
  view.reset(); acc = 0; overTime = 0; settled = true; doneToasts.clear();
  toastTime = 0; $('toast').classList.remove('on');
}

function show(name) { screen = name; document.body.dataset.screen = name; if (name !== 'run') { game.release(); pointer = null; sound.quiet(); } }

// ---- Oberfläche ----

function renderMissions(ul, missions, stats, forceDone = []) {
  ul.replaceChildren(...missions.map(m => {
    const p = missionProgress(m, stats), done = p.done || forceDone.includes(m);
    const li = document.createElement('li'), label = document.createElement('div'), val = document.createElement('span'), bar = document.createElement('i');
    label.textContent = missionText(m); val.textContent = done ? 'geschafft' : `${num(p.value)}/${num(p.goal)}`;
    bar.style.setProperty('--p', `${done ? 100 : p.value / p.goal * 100}%`);
    li.classList.toggle('done', done); li.append(label, val, bar); return li;
  }));
}

/** Kleines Bild aus dem Bildbogen: Breite in CSS-Pixeln, Ausschnitt in Spieleinheiten mit Ursprung (ox, oy). */
function picture(width, uw, uh, ox, oy, paint) {
  const cv = document.createElement('canvas'), dpr = Math.min(3, devicePixelRatio || 1), k = width * dpr / uw;
  cv.width = Math.round(width * dpr); cv.height = Math.round(uh * k); cv.style.width = `${width}px`; cv.style.height = `${uh * k / dpr}px`;
  const c = cv.getContext('2d'); c.scale(k, k); c.translate(ox, oy); paint(c);
  return cv;
}
const boardPicture = (id, width) => picture(width, 82, 10, 41, 9, c => sprite(c, `board-${id}`));
const emblem = (power, width) => picture(width, 66, 66, 33, 33, c => sprite(c, `power-${power}`));
const facePicture = h => picture(30, 30, 30, 14, 27, c => sprite(c, `${h.look}head`));
function heroPicture(h) { const cv = picture(150, 72, 72, 38, 70, c => rider(c, undefined, h)); cv.style.width = 'auto'; cv.style.height = ''; return cv; }

function refresh() {
  $('test').setAttribute('aria-pressed', test); $('test').textContent = test ? 'Testmodus: alles frei' : 'Testmodus: aus';
  const b = board();
  $('best').textContent = save.best ? `Rekord ${num(save.best)}` : 'Fahr der Lawine davon.';
  $('swatch').replaceChildren(boardPicture(b.id, 52)); $('face').replaceChildren(facePicture(hero()));
  $('power').replaceChildren(emblem(hero().power, 58)); $('power').classList.add('has');
  document.querySelectorAll('[data-purse]').forEach(e => { e.textContent = num(save.coins); });
  document.querySelectorAll('[data-missions]').forEach(ul => renderMissions(ul, save.missions, game.stats));
  document.querySelectorAll('[data-mute]').forEach(e => {
    e.setAttribute('aria-label', save.muted ? 'Ton einschalten' : 'Ton ausschalten');
    e.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>${save.muted ? '<path d="m16 9 5 6m0-6-5 6" fill="none" stroke="#d1345b" stroke-width="2.2" stroke-linecap="round"/>' : '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="#3a2130" stroke-width="2" stroke-linecap="round"/>'}</svg>`;
  });
}

let tab = 'heroes';
function renderShop() {
  const heroes = tab === 'heroes';
  $('tabHeroes').setAttribute('aria-pressed', heroes); $('tabBoards').setAttribute('aria-pressed', !heroes);
  $('boards').replaceChildren(...(heroes ? HEROES : BOARDS).map(b => {
    const own = (heroes ? save.heroes : save.owned).includes(b.id), on = (heroes ? save.hero : save.board) === b.id, el = document.createElement('div');
    el.className = `board capped${heroes ? ' hero' : ''}${on ? ' on' : ''}`;
    const deck = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'), btn = document.createElement('button');
    deck.className = 'deck';
    if (heroes) { const body = heroPicture(b); body.className = 'body'; deck.append(body, emblem(b.power, 58)); } else deck.append(boardPicture(b.id, 160));
    h.textContent = b.name; p.textContent = b.perk;
    if (own) { btn.textContent = on ? 'Ausgewählt' : 'Auswählen'; btn.className = 'own'; btn.disabled = on; }
    else {
      const c = document.createElement('span'); c.className = 'coin'; btn.append(c, num(b.price)); btn.disabled = save.coins < b.price;
      btn.setAttribute('aria-label', `${b.name} für ${b.price} Münzen kaufen`);
    }
    btn.onclick = () => {
      persist(heroes ? (own ? selectHero : buyHero)(save, b.id) : (own ? selectBoard : buyBoard)(save, b.id));
      sound.play({ type: own ? 'ui' : 'win' }); refresh(); renderShop();
    };
    el.append(deck, h, p, btn); return el;
  }));
}
function openShop(which) { tab = which; sound.play({ type: 'ui' }); renderShop(); $('boards').scrollLeft = 0; show('shop'); }

function toast(text) { $('toast').textContent = text; $('toast').classList.add('on'); toastTime = 2.2; }

const shown = {};
const put = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };

function updateHud(dt) {
  const s = game.stats, lead = Math.max(0, game.rider.x - game.avalanche.x);
  put('score', num(game.score)); put('meters', `${num(s.distance)} m`); put('coins', num(s.coins)); put('mult', `×${game.mult}`);
  $('combo').classList.toggle('on', game.mult > 1);
  $('comboBar').style.setProperty('--p', `${game.comboTime / (game.comboMax || 1) * 100}%`);
  $('chase').style.width = `${Math.max(0, Math.min(1, 1 - lead / 1050)) * 100}%`;
  $('chase').parentElement.classList.toggle('near', lead < 350);
  // Superkraft: Ring füllt sich, während sie wirkt läuft er wieder ab
  const btn = $('power'), live = game.active, ready = game.charge === 1 && !live;
  const ring = `${Math.round((live ? Math.max(0.06, live.left / POWERS[live.kind].time) : game.charge) * 100)}%`;
  if (shown.ring !== ring) btn.style.setProperty('--p', shown.ring = ring);
  if (shown.ready !== ready) { shown.ready = ready; btn.disabled = !ready; btn.classList.toggle('ready', ready); }
  btn.classList.toggle('live', !!live); btn.classList.toggle('now', ready && game.goodMoment);
  if (toastTime > 0 && (toastTime -= dt) <= 0) $('toast').classList.remove('on');
  save.missions.forEach(m => { if (!doneToasts.has(m) && missionProgress(m, s).done) { doneToasts.add(m); toast(`Geschafft: ${missionText(m)}`); sound.play({ type: 'win' }); } });
  // Kurze Anleitung, bis der erste Lauf vorbei ist
  let hint = '';
  if (!save.best && !game.over) {
    const x = game.rider.x;
    if (x < 1000) hint = 'Tippen: springen';
    else if (x < 2500) hint = s.flips ? '' : 'In der Luft halten: Backflip. Zum Landen loslassen.';
  }
  if (!save.powerSeen && ready) hint = `${POWERS[game.ability].name} bereit: Tippe auf das Symbol links.`;
  if (toastTime > 0) hint = '';
  if (hint) $('hint').textContent = hint;
  $('hint').classList.toggle('on', !!hint);
}

function showResult() {
  const s = game.stats, before = save.missions, r = finishRun(save, s, game.score);
  settled = true;
  persist(r.save);
  $('reason').textContent = { avalanche: 'Die Lawine war schneller.', gap: 'Ab in den Abgrund.' }[game.overReason] ?? 'Lauf beendet.';
  $('total').textContent = num(game.score);
  $('record').textContent = r.newBest ? 'Neuer Rekord!' : `Rekord ${num(save.best)}`;
  $('facts').textContent = `${num(s.distance)} m · ${num(s.flips)} ${s.flips === 1 ? 'Flip' : 'Flips'} · ${num(s.coins)} Münzen${r.earned ? ` + ${r.earned} Belohnung` : ''}`;
  renderMissions($('resultMissions'), before, s, r.completed);
  if (r.newBest || r.completed.length) sound.play({ type: 'win' });
  show('result');
}

function start() { sound.unlock(); sound.play({ type: 'ui' }); newGame(); settled = false; show('run'); }
function pause() { if (screen === 'run' && !game.over) { show('pause'); refresh(); store(); } }
function toMenu() { if (updated) return location.reload(); newGame(); refresh(); show('menu'); }

$('start').onclick = start; $('again').onclick = start;
$('resume').onclick = () => { sound.unlock(); last = 0; show('run'); };
$('pause').onclick = pause;
$('quit').onclick = showResult; $('home').onclick = toMenu;
$('test').onclick = () => {
  store();
  const next = other ?? profile(!test), muted = save.muted;
  other = save; test = !test; save = { ...next, muted }; store();
  try { storage.setItem(TEST_ON, test ? '1' : '0'); } catch { /* gilt dann nur bis zum Schließen */ }
  sound.unlock(); sound.play({ type: test ? 'win' : 'ui' }); newGame(); refresh();
};
$('toShop').onclick = $('tabBoards').onclick = () => openShop('boards');
$('toHeroes').onclick = $('tabHeroes').onclick = () => openShop('heroes');
$('back').onclick = toMenu;
document.querySelectorAll('[data-mute]').forEach(b => { b.onclick = () => { sound.unlock(); persist({ ...save, muted: !save.muted }); sound.setMuted(save.muted); refresh(); }; });

// ---- Eingabe: der erste Finger zählt, weitere werden ignoriert ----

let pointer = null;
// Sofort beim Berühren auslösen, auch wenn ein anderer Finger gerade den Backflip hält
function power() { if (screen === 'run' && game.usePower() && !save.powerSeen) persist({ ...save, powerSeen: true }); }
$('power').addEventListener('pointerdown', power); $('power').addEventListener('click', e => { if (e.detail === 0) power(); }); // nur Tastatur und VoiceOver
addEventListener('pointerdown', e => {
  if (screen !== 'run' || pointer !== null || e.target.closest?.('button')) return;
  pointer = e.pointerId; game.press();
});
const lift = e => { if (e.pointerId === pointer) { pointer = null; game.release(); } };
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
addEventListener('pointerup', () => sound.unlock());
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') return screen === 'pause' ? $('resume').click() : pause();
  if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') return power();
  if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
  if (screen === 'run') { e.preventDefault(); if (!e.repeat) game.press(); }
});
addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'ArrowUp') game.release(); });
// iOS: kein Zoomen, Scrollen oder Kontextmenü während des Spiels
document.addEventListener('touchmove', e => { if (!e.target.closest?.('.boards, .card')) e.preventDefault(); }, { passive: false });
for (const t of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, e => e.preventDefault());

// ---- Anhalten, wenn die App nicht zu sehen ist oder das iPhone hochkant liegt ----

const upright = matchMedia('(orientation: portrait) and (max-width: 820px)');
const leave = () => { pause(); store(); sound.suspend(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
addEventListener('pagehide', leave);
addEventListener('blur', pause);
upright.addEventListener('change', () => { if (upright.matches) pause(); });
let stale = false; // nach einer Größenänderung ist die Zeichenfläche leer
const resize = () => { view.resize(); stale = true; };
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 250));

// ---- Spielschleife ----

function frame(now) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  if (upright.matches || (screen === 'shop' && !stale)) return;
  stale = false;
  if (screen === 'run') {
    acc += dt;
    while (acc >= DT) { acc -= DT; game.step(DT); }
    for (const e of game.drainEvents()) { view.onEvent(e, game); sound.play(e); }
    updateHud(dt); sound.update(game);
    if (game.over && (overTime += dt) > (game.overReason === 'gap' ? 0.9 : 1.3)) showResult();
  }
  const live = screen === 'run' || screen === 'menu' ? dt : 0;
  view.draw(game, live, board(), screen === 'menu' ? 'menu' : 'run', hero());
}

newGame(); refresh(); show('menu'); requestAnimationFrame(frame);

if (query.has('debug')) window.pulverjagd = { get game() { return game; }, get screen() { return screen; }, get save() { return save; }, view };
// Neue Version: beim Zurückkehren suchen, aber nie einen Lauf dafür unterbrechen.
if ('serviceWorker' in navigator && !query.has('debug')) {
  const sw = navigator.serviceWorker, installed = !!sw.controller;
  sw.addEventListener('controllerchange', () => {
    if (!installed) return;
    updated = true;
    if (screen === 'menu') location.reload();
  });
  sw.register('sw.js').then(reg => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
