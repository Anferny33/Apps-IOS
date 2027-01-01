import { FLY, Game, POWERS } from './game.js';
import { World } from './world.js';
import { Course } from './course.js';
import { Touch } from './input.js';
import { Sound } from './audio.js';
import { Pace } from './pace.js';
import { HEROES, read, owns, hero, pick, buy, book } from './heroes.js';

const $ = id => document.getElementById(id), DT = 1 / 120, KEY = 'pulverjagd3d';
const FEEL = [['Lenkung: sanft', 2.2], ['Lenkung: normal', 3], ['Lenkung: direkt', 4.2]]; // Einheiten auf der Piste je Punkt Fingerweg
const RIDE = { // je Reittier: wie man hinkommt, was es kann
  duck: ['Fahr in den Ring: rauf auf die Ente!', 'Die Ente fängt einen Sturz für dich ab'], yeti: ['Fahr in den Ring: rauf auf den Yeti!', 'Felsen? Einfach mitten durch!'],
  snowmobile: ['Fahr in den Ring: aufs Schneemobil!', 'Felsen? Einfach mitten durch!'], glider: ['Fahr unter dem Glider durch: festhalten!', 'Finger halten: steigen, loslassen: sinken'],
};
const ORDER = ['rakete', 'eis', 'bruell', 'schirm', 'mond', 'werfer']; // Reihenfolge in assets/kraefte.webp
let save = read(null);
try { save = read(JSON.parse(localStorage.getItem(KEY))); } catch { /* ohne Speicher läuft alles weiter */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* dito */ } };

let shownSpeed = 0, rideTime = 0, rideKind = null, view, game, screen = 'loading', prev, last = 0, acc = 0, endTime = 0, trickTime = 0, zoneTime = 0, zone = null, shown = hero(save), paid = 0, best = false, failed = ''; // shown: Figur, die gerade im Menü steht; paid: schon gutgeschriebene Münzen dieses Laufs
const sound = new Sound(), touch = new Touch(() => game), keys = new Set();
sound.setMuted(save.muted);

function show(name) { screen = name; document.body.dataset.screen = name; }
let seed = 0;
function newGame(same = false) {
  if (!same) seed = Number(new URLSearchParams(location.search).get('seed')) || (Math.random() * 2 ** 31) | 0;
  game = new Game({ seed, world: new World(seed, { mounts: save.test ? 'soon' : true }), course: new Course(seed), power: hero(save).power }); paid = trickTime = 0; zone = null; best = false; equip();
  touch.reset(); keys.clear(); prev = snap(); acc = 0; endTime = 0; view.reset(game);
}
/** Superkraft der gewählten Figur einsetzen, ohne die Strecke hinter dem Menü auszutauschen. */
function equip() {
  game.ability = hero(save).power; game.charge = save.test ? 1 : 0.5; // im Testmodus gleich bereit
  $('power').classList.add('has'); $('power').firstElementChild.style.setProperty('--k', ORDER.indexOf(game.ability));
}
const snap = () => { const { x, y, z, angle, head } = game.rider; return { x, y, z, angle, head }; };

function start() {
  if (!owns(save, shown.id)) { // Knopf dient zugleich zum Freischalten
    const next = buy(save, shown.id); if (next === save) return;
    save = next; store(); sound.unlock(); sound.play({ type: 'win' }); equip(); return labels();
  }
  if (view.rider.hero !== hero(save)) return; // lädt noch
  sound.unlock(); sound.play({ type: 'ui' }); if (game.time > 0) newGame(); else equip(); show('run');
}
function pause() { if (screen !== 'run' || game.over) return; touch.reset(); keys.clear(); stick(); show('pause'); sound.quiet(); }
/** Lauf gutschreiben, auch wenn er vorzeitig endet oder iOS die Seite schließt. Mehrfach erlaubt: Es zählen nur Münzen, die neu dazugekommen sind. */
function credit() {
  if (!game?.time) return false;
  const r = book(save, { score: game.score, coins: game.stats.coins - paid }); save = r.save; paid = game.stats.coins; store(); return best ||= r.record;
}
function menu() { credit(); shown = hero(save); newGame(); show('menu'); sound.quiet(); labels(); choose(0); }
function finish() {
  const s = game.stats, record = credit(), next = HEROES.find(h => !owns(save, h.id) && h.price <= save.coins);
  $('reason').textContent = { gap: 'In die Gletscherspalte gestürzt', edge: 'Über die Kante hinaus ins Wolkenmeer' }[game.overReason] ?? 'Die Lawine hat dich erwischt';
  $('total').textContent = game.score.toLocaleString('de'); $('facts').textContent = `${record ? `Neuer ${save.test ? 'Testrekord' : 'Rekord'}! ` : ''}${Math.floor(s.distance)} m · ${s.coins} ${s.coins === 1 ? 'Münze' : 'Münzen'} · ${s.flips} ${s.flips === 1 ? 'Flip' : 'Flips'} · ${s.gates} ${s.gates === 1 ? 'Tor' : 'Tore'}`;
  $('news').textContent = save.test ? 'Testlauf: Münzen und Rekord zählen nicht.' : next ? `Deine Münzen reichen für: ${next.name}!` : '';
  touch.reset(); stick(); sound.quiet(); if (record) sound.play({ type: 'win' }); show('result');
}

/** Figur im Menü wechseln: zeigt sie sofort in der Szene, auch wenn sie noch gesperrt ist. */
async function choose(step) {
  const n = HEROES.length, before = view.rider.hero, h = shown = HEROES[(HEROES.indexOf(shown) + step + n) % n]; failed = '';
  if (owns(save, h.id)) { save = pick(save, h.id); store(); }
  labels();
  try { await view.wear(h); } catch { if (shown === h) { failed = h.id; view.rider.wanted = before?.id; } }
  if (shown !== h) return;
  labels(); if (step && !failed) view.rider.load(HEROES[(HEROES.indexOf(h) + step + n) % n]).catch(() => {}); // die nächste schon holen
}

function labels() {
  const h = shown, mine = owns(save, h.id), ready = view?.rider.hero === h, record = save.test ? save.testBest : save.best, go = $('start'), missing = h.price - save.coins;
  $('feel').textContent = FEEL[save.feel][0]; touch.scale = FEEL[save.feel][1]; $('wallet').textContent = save.coins.toLocaleString('de'); $('best').textContent = record ? `${save.test ? 'Testrekord' : 'Rekord'} ${record.toLocaleString('de')}` : '';
  document.body.classList.toggle('test', save.test); $('test').textContent = save.test ? 'Test: alles frei' : 'Test: aus'; $('test').setAttribute('aria-pressed', String(save.test));
  text('heroName', h.name); text('heroPower', `${POWERS[h.power].name}:`); text('heroPerk', failed ? 'lädt gerade nicht. Bist du online?' : h.perk); $('emblem').style.setProperty('--k', ORDER.indexOf(h.power)); $('emblem').parentElement.classList.toggle('locked', !mine);
  go.disabled = failed ? false : mine ? !ready : missing > 0;
  if (failed) go.textContent = 'Nochmal laden'; else if (mine) go.textContent = ready ? 'Losfahren' : 'Lädt …'; else if (missing > 0) go.innerHTML = `Noch ${missing.toLocaleString('de')}<span class="coin" role="img" aria-label="Münzen"></span>`; else go.innerHTML = `Freischalten ${h.price.toLocaleString('de')}<span class="coin" role="img" aria-label="Münzen"></span>`;
  for (const b of document.querySelectorAll('[data-mute]')) { b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9z"/>${save.muted ? '<path d="m15.5 8.5 6 7m0-7-6 7" stroke="#3a2130" stroke-width="2.2"/>' : '<path d="M16 8c2 2.200 2 5.800 0 8m2.600-11c4 4 4 10 0 14" fill="none" stroke="#3a2130" stroke-width="2"/>'}</svg>`; b.setAttribute('aria-pressed', String(save.muted)); }
}

// ---- Eingabe ----

const surface = $('view');
/** Leiste unter dem Finger: Sie ist so breit wie die Piste, der Knopf zeigt, wohin man fährt. */
function stick() {
  const s = touch.steer, on = !!s && !s.tap && screen === 'run', el = $('stick'); el.classList.toggle('on', on);
  if (on) { const at = (game.target ?? 0) / touch.scale; el.style.setProperty('--w', `${Math.min(game.shore(), 260) * 2 / touch.scale + 34}px`); el.style.transform = `translate(${s.x - at}px, ${s.y}px)`; el.firstElementChild.style.transform = `translateX(${at}px)`; }
}
surface.addEventListener('pointerdown', e => { if (screen !== 'run' || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault(); sound.unlock(); try { surface.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ } touch.down(e.pointerId, e.clientX, e.clientY, e.timeStamp); stick(); });
surface.addEventListener('pointermove', e => { if (screen === 'run') { touch.move(e.pointerId, e.clientX, e.clientY); stick(); } });
for (const t of ['pointerup', 'pointercancel']) surface.addEventListener(t, e => { if (screen === 'run') { touch.up(e.pointerId, t === 'pointerup' ? e.timeStamp : Infinity); stick(); } });
for (const t of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, e => { if (!e.target.closest?.('button, .card')) e.preventDefault(); }, { passive: false });

const LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'], JUMP = ['Space', 'ArrowUp', 'KeyW'], POWER = ['KeyE', 'ShiftLeft', 'ShiftRight'];
const steerKeys = () => { if (!touch.steer) game.target = null, game.steer = (RIGHT.some(k => keys.has(k)) ? 1 : 0) - (LEFT.some(k => keys.has(k)) ? 1 : 0); };
function usePower() {
  if (screen !== 'run') return false;
  sound.unlock(); const ok = game.usePower(); if (ok && !save.powered) { save.powered = true; store(); }
  return ok;
}
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'run') pause(); else if (screen === 'pause') show('run'); return; }
  if (screen === 'run' && POWER.includes(e.code)) { e.preventDefault(); if (!e.repeat) usePower(); return; }
  if (screen === 'menu' && !e.repeat && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return choose(e.code === 'ArrowLeft' ? -1 : 1);
  if (screen !== 'run' || ![...LEFT, ...RIGHT, ...JUMP].includes(e.code)) return;
  e.preventDefault(); if (e.repeat) return;
  keys.add(e.code); if (JUMP.includes(e.code)) game.press(); steerKeys();
});
addEventListener('keyup', e => { if (!keys.delete(e.code) || !game) return; if (JUMP.includes(e.code)) game.release(); steerKeys(); });

$('start').onclick = () => failed ? choose(0) : start(); $('prev').onclick = () => choose(-1); $('next').onclick = () => choose(1); $('again').onclick = () => { newGame(); start(); }; $('home').onclick = $('quit').onclick = menu;
// Sofort beim Aufsetzen auslösen, auch mit dem zweiten Finger; click nur für Tastatur und Bedienhilfen
// Ist die Kraft noch nicht bereit, lenkt der Daumen dort wie überall sonst
$('power').onpointerdown = e => {
  e.preventDefault(); if (usePower() || screen !== 'run' || touch.steer || !(touch.gliding || ['ground', 'grind'].includes(game.rider.state))) return;
  try { surface.setPointerCapture(e.pointerId); } catch { return; }
  touch.down(e.pointerId, e.clientX, e.clientY, e.timeStamp); touch.steer.far = Infinity; stick(); // hier lenkt er nur, ein Tipp springt nicht
};
$('power').onclick = e => { if (e.detail === 0) usePower(); };
$('test').onclick = () => { save = pick({ ...save, test: !save.test }, shown.id); store(); newGame(true); choose(0); }; // dieselbe Strecke, aber mit frühen Reittieren; die gezeigte Figur bleibt stehen
$('pause').onpointerdown = $('pause').onclick = pause; // sofort, auch wenn der andere Daumen noch lenkt
$('resume').onclick = () => { sound.unlock(); show('run'); };
$('feel').onclick = () => { save.feel = (save.feel + 1) % FEEL.length; store(); labels(); };
for (const b of document.querySelectorAll('[data-mute]')) b.onclick = () => { save.muted = !save.muted; sound.unlock(); sound.setMuted(save.muted); store(); labels(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); credit(); sound.suspend(); } });
addEventListener('pagehide', credit);
addEventListener('blur', pause);

// ---- Anzeige ----

const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
function hud(dt) {
  const s = game.stats, r = game.rider, a = game.active, lead = Math.max(0, r.x - game.avalanche.x), here = game.world.zoneAt(r.x), chase = $('chase');
  text('score', game.score.toLocaleString('de')); text('meters', `${Math.floor(s.distance).toLocaleString('de')} m`); text('drop', `${Math.max(0, Math.floor((game.world.baseAt(r.x) ?? r.y) / 25)).toLocaleString('de')} Höhenmeter`);
  if (Math.abs(r.speed - shownSpeed) > 12 || dt === 0) { shownSpeed = r.speed; text('speed', String(Math.round(r.speed * 0.144))); } // 25 Einheiten sind ein Meter
  text('coins', String(s.coins)); text('mult', `×${game.mult}`);
  $('combo').classList.toggle('on', game.mult > 1); $('comboBar').style.setProperty('--p', `${game.comboTime / 5 * 100}%`);
  chase.classList.toggle('on', game.avalanche.loose); chase.classList.toggle('near', lead < 550); chase.style.setProperty('--p', `${100 - Math.min(100, lead / 18)}%`); text('lead', `${Math.round(lead / 25)} m`);
  if (here.id !== zone) { zone = here.id; const e = $('zone'); e.textContent = here.name; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); zoneTime = 1.9; } // neuer Abschnitt: Name läuft durchs Bild
  zoneTime -= dt; trickTime -= dt; $('trick').classList.toggle('on', trickTime > 0);
  const full = !a && game.charge >= 1, b = $('power'); b.style.setProperty('--p', `${(a ? Math.max(0, a.left / POWERS[a.kind].time) : game.charge) * 100}%`);
  b.classList.toggle('live', !!a); b.classList.toggle('ready', full); b.classList.toggle('now', full && game.goodMoment);
  const fly = r.mount === 'glider', air = $('flight'); air.classList.toggle('on', fly); if (fly) { air.style.setProperty('--p', `${Math.max(0, r.fly / FLY.time) * 100}%`); air.classList.toggle('low', r.fly < 1.6); }
  let hint = ''; const ride = rideHint(dt);
  if (ride && save.turned) hint = ride; else if (!save.turned) hint = 'Finger ziehen: lenken'; else if (!save.jumped) hint = 'Tippen oder hochwischen: springen'; else if (!save.flipped && r.state === 'air' && r.airTime > 0.12) hint = 'Neu drücken und halten: Backflip';
  else if (!save.powered && full) hint = `${POWERS[game.ability].name} bereit: Symbol links antippen`;
  if (hint) { text('hint', hint); $('hint').classList.toggle('under', fly); } $('hint').classList.toggle('on', !!hint && zoneTime <= 0);
  if (!save.turned && Math.abs(game.steer) > 0.4 && game.time > 1) { save.turned = true; store(); }
}

/** Hinweis zum nächsten oder gerade gerittenen Reittier, solange man es noch nicht kennt. */
function rideHint(dt) {
  const r = game.rider, k = r.mount; if (k !== rideKind) { rideKind = k; rideTime = 0; } if (zoneTime > 0 || !save.turned) dt = 0; // zählt nur, solange man den Hinweis sieht
  const known = q => save.rides.includes(q), m = k !== 'glider' && game.world.mounts.find(q => !q.taken && q.x > r.x && q.x < r.x + (k ? 750 : 1000) && !known(q.kind) && !(k && q.kind === 'duck'));
  if (k && !known(k)) { if ((rideTime += dt) > (k === 'glider' ? 5 : 3.4)) { save.rides = [...save.rides, k]; store(); rideTime = 0; } if (!m || rideTime < 1.8) return RIDE[k][1]; }
  return m ? RIDE[m.kind][0] : '';
}

function react(e) {
  sound.play(e); view.event(e);
  if (e.type === 'jump' && save.turned && !save.jumped) { save.jumped = true; store(); }
  if (e.type === 'power') { text('trick', `${e.name}!`); trickTime = 1.2; }
  if (e.type === 'avalanche') { text('trick', 'Die Lawine kommt!'); trickTime = zoneTime = 2.3; } // ein Hinweis wartet so lange
  if (e.type === 'trick') { text('trick', `${e.name} +${e.points}`); trickTime = 1.4; const t = $('trick'); t.classList.remove('on'); void t.offsetWidth; if (game.stats.flips && !save.flipped) { save.flipped = true; store(); } }
}

// Bildrate messen und bei Bedarf die Auflösung senken
const meter = { n: 0, t: 0 }; let pace;
function measure(dt) {
  meter.n++; meter.t += dt;
  if (meter.t < 0.5) return;
  const fps = meter.n / meter.t;
  $('tech').textContent = `${Math.round(fps)} Bilder/s · ${view.quality.toFixed(2)}x`;
  meter.n = meter.t = 0;
  if (screen !== 'run') return pace.rest();
  const n = pace.sample(fps); if (n != null) { view.setLevel(n); size(); }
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
    stick();
    for (const e of game.drainEvents()) react(e);
    if (game.over && (endTime += dt) > (game.overReason === 'avalanche' ? 1 : 1.7)) finish(); // dem Absturz darf man nachsehen
    hud(dt); if (screen === 'run') sound.update(game);
  }
  const a = running ? acc / DT : 1, r = game.rider, mix = k => prev[k] + (r[k] - prev[k]) * a, turn = Math.abs(r.angle - prev.angle) > 3;
  if (screen !== 'pause') view.draw({ x: mix('x'), y: mix('y'), z: mix('z'), angle: turn ? r.angle : mix('angle'), head: mix('head') }, dt, screen !== 'menu');
  measure(real);
}

async function boot() {
  try {
    const { View } = await import('./view.js');
    view = new View(surface); surface.addEventListener('webglcontextlost', () => pause()); pace = new Pace(view.levels.length - 1);
  } catch (e) { $('loading').textContent = `3D startet auf diesem Gerät nicht (${String(e?.message ?? e).slice(0, 90)})`; return; }
  const late = new Promise(r => setTimeout(r, 12000));
  await Promise.race([Promise.all([view.ready, view.wear(shown).catch(() => { failed = shown.id; })]), late]); // Bilder; notfalls ohne sie starten
  size(); addEventListener('resize', size); upright.addEventListener?.('change', size); newGame(); labels(); show('menu'); requestAnimationFrame(frame); choose(0);
}
boot();
if (new URLSearchParams(location.search).has('test')) window.__spiel = { touch, sound, choose, get save() { return save; }, get game() { return game; }, get view() { return view; }, get screen() { return screen; }, start, hud, step(n) { for (let i = 0; i < n; i++) { prev = snap(); touch.update(); game.step(DT); for (const e of game.drainEvents()) react(e); } } };
