// Verbindet Eingabe, Spielschleife, Oberfläche und Speicher.
import { Game, POWERS, powerAt } from './game.js';
import { loadArt, keepArt, fetchItem, sprite, cut, rider, head, tail, restTail, petSprite } from './art.js';
import { SLOTS, WEAR, wearOf } from './wear.js';
import { SECRETS } from './secrets.js';
import { PAGES, STICKERS, stickerFor, stickerOf, pageOf, countOf, foundOn, foundAll, stick, reward, solveOrt, partOf } from './album.js';
import { ORT } from './ort.js';
import { TRICKS, trickOf, swipe } from './tricks.js';
import { POSES, STUNT_POSE } from './pose.js';
import { Renderer } from './render.js';
import { Sound } from './audio.js';
import { MAPS, PARK, mapOf, mapFolders, mapsIn } from './maps.js';
import { Pace } from './pace.js';
import { installTaps } from './tap.js';
import { detect, isFull, toggleFull } from './fullscreen.js';
import { BOARDS, loadSave, writeSave, deedDone, freeHero, missionProgress, missionText, finishRun, buyItem, useItem, redeem, stockOf, buyBoard, selectBoard, HEROES, buyHero, selectHero, unlockAll, costOf, TEST_KEY, buyMap, selectMap, LEVELS, levelOf, levelPrice, levelUp, outfitOf, putOn, buyWear, buyTrick, findSecret, buyPet, selectPet, finishFree } from './progress.js';
import { ITEMS, ITEM_MAX, draw } from './items.js';
import { PETS } from './pets.js';
import { WERK, wound } from './werk.js';

const $ = id => document.getElementById(id);
const pace = new Pace();
const query = new URLSearchParams(location.search);
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const num = n => Math.floor(n).toLocaleString('de-DE');

CanvasRenderingContext2D.prototype.roundRect ??= function (x, y, w, h) { this.rect(x, y, w, h); };

// Entwickler-Modus: fünfmal auf den Titel tippen (oder Adresse mit `?test`). Alles freigeschaltet, mit eigenem Spielstand. Der echte bleibt unberührt.
const DEV_ON = 'pulverjagd.entwickler';
let test = query.has('test');
try { test ||= storage.getItem(DEV_ON) === '1'; } catch { /* Speicher gesperrt */ }
const profile = on => on ? unlockAll(loadSave(storage, TEST_KEY)) : loadSave(storage);
let save = profile(test), other = null; // other: der gerade nicht benutzte Spielstand
let turning = null; // der Finger auf dem Kraftknopf, solange er ihn hält
let game, screen = 'menu', last = 0, overTime = 0, toastTime = 0, updated = false;
const doneToasts = new Set();
// Kommen die Bilder der gewählten Map nicht, fährt man auf einer anderen; die Wahl in `save.map` bleibt gespeichert.
let missing = false;
// Ohne die Bilder gibt es nichts zu sehen: erst laden, dann das Startbild zeigen.
try {
  (await loadArt(mapOf(save.map)).catch(() => { missing = true; return loadArt(MAPS[0]); }))();
} catch {
  document.getElementById('loading').textContent = 'Die Bilder konnten nicht geladen werden. Prüfe die Verbindung und öffne das Spiel neu.';
  throw new Error('Bilder fehlen');
}
const view = new Renderer($('view'), missing ? MAPS[0] : mapOf(save.map)), sound = new Sound();
sound.setMuted(save.muted); sound.setMusic(save.music);

const board = () => BOARDS.find(b => b.id === save.board), hero = () => dressed(HEROES.find(h => h.id === save.hero));
/** Figur mit ihrer Kleidung; `extra` probiert etwas an, ohne es anzulegen. */
function dressed(h, extra) {
  const outfit = { ...outfitOf(save, h.id), ...extra };
  return { ...h, outfit, scarf: outfit.scarf ?? h.scarf, tail: restTail(outfit.scarf ?? h.scarf) };
}
// Während eines Laufs wird er so gespeichert, als wäre er jetzt zu Ende. Beendet iOS die
// pausierte App, bleibt alles erhalten; fährt man weiter, überschreibt der Endstand das.
let settled = true;
// Freeride: gewählte Dauer in Sekunden, null im normalen Spiel
let ride = null;
const finish = () => ride ? finishFree(save, game.stats, game.score, ride < Infinity && game.over) : finishRun(save, game.stats, game.score);
const store = () => writeSave(storage, settled ? save : finish().save, test ? TEST_KEY : undefined);
const persist = s => { save = s; store(); };

// Portale: Bilder der anderen Map laden, sobald eines ansteht; `trek.home` stellt am Ende die eigenen wieder her.
let trek = null;
const homeMap = () => trek?.home ?? view.map;
function packTrek() {
  const g = game; if (ride || !g.portal?.soon || g.portal.ready || g.packing) return; g.packing = true;
  const all = MAPS.filter(m => m.id !== view.map.id), lack = all.filter(m => !countOf(save, `portal-${m.id}`)), others = lack.length ? lack : all, to = others[Math.floor(Math.random() * others.length)];
  loadArt(to).then(swap => { if (g === game && !g.over) { g.trek = { to, swap }; g.portal.ready = to.id; } }).catch(() => {}); // ohne Netz bleibt das Portal einfach weg
}
function beam(e) {
  if (e.type === 'portalIn') { const { to, swap } = game.trek, home = view.map, back = keepArt(home.look); trek = { home, back }; swap(); view.setMap(to); tune(); }
  else if (e.type === 'portalOut') { goHome(); tune(); game.trek = null; game.packing = false; }
}
function goHome() { if (!trek) return; const { home, back } = trek; trek = null; back(); view.setMap(home); }

function newGame() {
  goHome();
  const seed = Number(query.get('seed')) || (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  game = new Game({ seed, board: board().mods, power: hero().power, level: levelOf(save, save.hero), tricks: ride ? TRICKS.map(t => t.id) : save.tricks, pet: save.pet, rescue: !ride && stockOf(save, 'rettung') > 0, helmet: !ride && stockOf(save, 'helm') > 0, gang: !ride && (test ? 'neu' : true), map: view.map.id, free: ride && { time: ride } });
  document.body.classList.toggle('free', !!ride);
  if (test) game.charge = 1; // im Testmodus gleich einsatzbereit
  if (game.rescue) fetchItem('rettung'); if (game.helmet) fetchItem('helm'); renderKit();
  view.reset(); overTime = 0; notes.length = 0; settled = true; doneToasts.clear();
  toastTime = 0; $('toast').classList.remove('on');
}

/** Was Menü und Shop als ausgewählt zeigen: die gewählte Map, oder die befahrene, wenn jene nicht zu laden war. */
const shownMap = () => missing ? view.map.id : save.map;
const sorry = () => {
  toast(`${mapOf(save.map).name} konnte nicht geladen werden. Bis es klappt, fährst du hier: ${view.map.name}.`);
  setTimeout(() => { if (screen !== 'run') $('toast').classList.remove('on'); }, 4000);
};

/** Zur gewählten Map wechseln, sobald ihre Bilder da sind; kommen sie nicht, bleibt vorerst die bisherige. */
let trip = 0;
async function travel() {
  missing = false;
  const map = mapOf(save.map), mine = ++trip;
  const wait = on => { $('start').disabled = on; $('start').textContent = on ? 'Lädt …' : 'Los geht’s'; };
  wait(map !== view.map);
  if (map === view.map) return;
  try {
    const swap = await Promise.race([loadArt(map), new Promise((_, no) => setTimeout(no, 10000))]);
    if (mine !== trip) return; // inzwischen wurde eine andere gewählt
    swap(); view.setMap(map); newGame(); stale = true;
  } catch {
    if (mine !== trip) return;
    missing = true; refresh(); renderShop(); sorry();
  }
  wait(false);
}
/** Im Menü still noch einmal versuchen; ein inzwischen begonnener Lauf wird nicht gestört. */
async function retry() {
  if (!missing || screen !== 'menu') return;
  const map = mapOf(save.map), mine = ++trip;
  try {
    const swap = await loadArt(map);
    if (mine !== trip || screen !== 'menu') return;
    missing = false; swap(); view.setMap(map); newGame(); refresh();
  } catch { /* beim nächsten Mal */ }
}
addEventListener('online', retry);

function show(name) { screen = name; document.body.dataset.screen = name; if (name !== 'run') { game.release(); game.unturn(true); turning = null; pointer = finger = null; sound.quiet(); } tune(); }
const tune = () => sound.setTune(['menu', 'guide', 'free', 'shop', 'hero', 'album'].includes(screen) ? 'menu' : view.map.id, screen === 'pause');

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
const facePicture = h => picture(30, 30, 30, 14, 27, c => { const tall = (h.outfit?.hat ?? (h.look === 'nuss-' ? 'hat-nussknacker' : null)) === 'hat-nussknacker'; if (tall) { c.translate(0, 1); c.scale(0.66, 0.66); } else if (h.outfit?.hat) c.scale(0.82, 0.82); head(c, h.look, h.outfit); });
function heroPicture(h) { const cv = picture(150, 72, 80, 38, 78, c => rider(c, undefined, h)); cv.style.width = 'auto'; cv.style.height = ''; return cv; }

function refresh() {
  $('dev').hidden = $('devRun').hidden = !test;
  const b = board();
  $('best').textContent = save.best ? `Rekord ${num(save.best)}` : 'Fahr der Lawine davon.';
  $('swatch').replaceChildren(boardPicture(b.id, 52)); $('face').replaceChildren(facePicture(hero())); $('place').style.backgroundImage = `url(assets/map-${shownMap()}.webp)`;
  $('power').replaceChildren(emblem(hero().power, 58)); $('power').classList.add('has');
  document.querySelectorAll('[data-purse]').forEach(e => { e.textContent = num(save.coins); });
  $('toAlbum').classList.toggle('new', save.albumNew); document.querySelectorAll('[data-missions]').forEach(ul => renderMissions(ul, save.missions, game.stats));
  document.querySelectorAll('[data-mute]').forEach(e => {
    e.setAttribute('aria-label', save.muted ? 'Geräusche einschalten' : 'Geräusche ausschalten');
    e.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>${save.muted ? '<path d="m16 9 5 6m0-6-5 6" fill="none" stroke="#d1345b" stroke-width="2.2" stroke-linecap="round"/>' : '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="#3a2130" stroke-width="2" stroke-linecap="round"/>'}</svg>`;
  });
  document.querySelectorAll('[data-music]').forEach(e => {
    e.setAttribute('aria-label', save.music ? 'Musik ausschalten' : 'Musik einschalten');
    e.innerHTML = `<svg viewBox="0 0 24 24"><path d="M9 17.5V5.2l10-2v11.6" fill="none" stroke="#3a2130" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="6.4" cy="17.6" rx="3.4" ry="2.7"/><ellipse cx="16.4" cy="15" rx="3.4" ry="2.7"/>${save.music ? '' : '<path d="M4 3 20 21" fill="none" stroke="#d1345b" stroke-width="2.8" stroke-linecap="round"/>'}</svg>`;
  });
}

const face = b => { const body = heroPicture(dressed(b)); body.className = 'body'; return [body, emblem(b.power, 58)]; };
const photo = b => { const im = new Image(); im.src = `assets/map-${b.id}.webp`; im.alt = ''; return [im]; };
/** Die eigene Figur mitten im Trick, daneben die Wischrichtung. */
function stuntPicture(t) {
  const phase = { grab: 0.45, dreher: 0.08, schiene: 0.42, superman: 0.5, wirbel: 0.36, meteor: 0.34, handstand: 0.5, kreisel: 0.36, jongleur: 0.44, phoenix: 0.3 }[t.id], h = hero(), dir = document.createElement('span');
  const cv = picture(150, 78, 82, 39, 75, c => {
    c.save(); if (t.dir === 'rail') for (const [col, w] of [['#3a2130', 6], ['#cf3a50', 3.4]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(-60, 5); c.lineTo(60, 5); c.stroke(); }
    if (t.id === 'wirbel') { c.translate(0, -2); c.scale(0.5, 0.5); } else if (t.twice) { const [y, k] = { meteor: [-6, 0.62], handstand: [0, 0.86], kreisel: [-4, 0.62], jongleur: [3, 0.44], phoenix: [-12, 0.5] }[t.id]; c.translate(0, y); c.scale(k, k); } else if (t.id === 'grab') { c.translate(0, -8); c.scale(0.5, 0.5); }
    rider(c, POSES[STUNT_POSE[t.id]], { ...h, board: save.board, stunt: { id: t.id, phase } });
    if (!['meteor', 'phoenix', 'wirbel'].includes(t.id)) return c.restore();
    c.restore(); c.save(); c.globalCompositeOperation = 'destination-in'; const g = c.createRadialGradient(0, -36, 24, 0, -36, 41); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(-60, -100, 120, 130); // weicher Rand statt abgeschnittener Flammen
    c.restore();
  });
  cv.className = 'body'; cv.style.width = 'auto'; cv.style.height = '';
  dir.className = `dir to-${t.dir}${t.twice ? ' twice' : ''}`; dir.innerHTML = `<svg viewBox="0 0 24 24"><path d="${t.dir === 'rail' ? 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4' : t.twice ? 'M5 6l6 6-6 6M13 6l6 6-6 6' : 'M4 12h15M13 6l6 6-6 6'}" fill="none" stroke="#3a2130" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  return [cv, dir];
}
const itemPicture = i => { const im = new Image(); im.src = `assets/item-${i.id}.webp`; im.alt = ''; return im; };
/** Items, die man in den ersten Sekunden des Laufs antippen kann. */
function renderKit() {
  $('kit').replaceChildren(...(ride ? [] : ITEMS.filter(i => !i.auto && stockOf(save, i.id))).map(i => {
    const b = document.createElement('button'), n = document.createElement('b'); n.textContent = stockOf(save, i.id); b.append(itemPicture(i), n); b.setAttribute('aria-label', `${i.name} einsetzen`); b.classList.toggle('any', !!i.any); b.classList.toggle('foe', !!i.gang);
    const go = () => { if (screen === 'run' && !b.disabled && game.startItem(i.id)) { b.disabled = true; persist(useItem(save, i.id)); b.remove(); } };
    b.addEventListener('pointerdown', go); b.addEventListener('click', e => { if (e.detail === 0) go(); }); return b;
  }));
}
const SHELVES = {
  heroes: { tab: 'tabHeroes', items: HEROES, own: 'heroes', on: 'hero', buy: buyHero, select: selectHero, look: 'hero', show: face },
  boards: { tab: 'tabBoards', items: BOARDS, own: 'owned', on: 'board', buy: buyBoard, select: selectBoard, look: '', show: b => [boardPicture(b.id, 160)] },
  maps: { tab: 'tabMaps', items: MAPS, own: 'maps', on: 'map', buy: buyMap, select: selectMap, look: 'map', show: photo },
  tricks: { tab: 'tabTricks', items: TRICKS, own: 'tricks', buy: buyTrick, look: 'trick', show: stuntPicture },
  items: { tab: 'tabItems', items: ITEMS, buy: buyItem, look: 'item', show: i => [itemPicture(i)] },
  pets: { tab: 'tabPets', items: PETS, own: 'pets', on: 'pet', buy: buyPet, select: selectPet, look: 'pet', show: p => { const cv = picture(120, 46, 44, 23, 40, c => petSprite(c, p.id, 2)); cv.className = 'body'; cv.style.width = 'auto'; cv.style.height = ''; return [cv]; } },
};
let tab = 'heroes', folder = null, gift = null; // folder: geöffneter Map-Ordner, null zeigt alle Ordner; // gift: eben entdeckter Ort, sein Fundstück wird danach gemeldet
/** Ein Map-Ordner: seine Maps als Stapel Fotos, darunter wie viele es sind und ob man gerade dort fährt. */
function folderCard(f) {
  const maps = mapsIn(f.id), here = maps.find(m => m.id === shownMap()), own = maps.filter(m => save.maps.includes(m.id)).length, el = document.createElement('div'), deck = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'), small = document.createElement('small'), btn = document.createElement('button');
  el.className = `board capped map folder${here ? ' on' : ''}`; deck.className = 'deck'; const pics = [...maps].sort((a, b) => (b === here) - (a === here)).slice(0, 3); deck.style.setProperty('--n', pics.length); deck.append(...pics.reverse().map((m, i) => { const im = photo(m)[0]; im.style.setProperty('--i', pics.length - 1 - i); return im; }));
  h.textContent = f.name; p.textContent = f.perk; small.className = 'riddle'; small.textContent = here ? `Du fährst: ${here.name}` : `${own} von ${maps.length} freigeschaltet`; p.append(small);
  btn.textContent = maps.length === 1 ? '1 Map ansehen' : `${maps.length} Maps ansehen`; btn.setAttribute('aria-label', `${f.name}: ${btn.textContent}`); el.append(deck, h, p, btn);
  btn.onclick = () => { folder = f.id; sound.play({ type: 'ui' }); renderShop(); $('boards').scrollLeft = 0; }; return el;
}
function renderShop() {
  const shelf = SHELVES[tab];
  for (const k in SHELVES) $(SHELVES[k].tab).setAttribute('aria-pressed', k === tab);
  const inside = tab === 'maps' && folder; $('back').setAttribute('aria-label', inside ? 'Zurück zu den Ordnern' : 'Zurück zum Start');
  if (tab === 'maps' && !folder) return $('boards').replaceChildren(...mapFolders().map(folderCard));
  $('boards').replaceChildren(...(inside ? mapsIn(folder) : shelf.items).map(b => {
    const own = !!shelf.own && save[shelf.own].includes(b.id), on = (tab === 'maps' ? shownMap() : save[shelf.on]) === b.id && !!shelf.own, el = document.createElement('div');
    el.className = `board capped ${shelf.look}${on ? ' on' : ''}`;
    const lost = b.secret && !own; if (lost) el.classList.add('mystery');
    const deck = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'), btn = document.createElement('button');
    deck.className = 'deck'; deck.append(...shelf.show(b));
    h.textContent = lost ? '???' : b.name; p.textContent = lost ? b.riddle : b.how ? `${b.how}. Bringt ${b.coins} Münzen und Boost.` : b.perk;
    if (tab === 'maps' && own) { const s = document.createElement('small'), known = save.secrets.includes(b.id); s.className = 'riddle'; s.textContent = `Geheimnis: ${known ? SECRETS[b.id].name : '???'}`; p.append(s); }
    if (lost) { btn.textContent = 'Geheime Figur'; btn.disabled = true; btn.classList.add('need'); }
    else if (own && tab === 'tricks') { btn.textContent = 'Gelernt'; btn.className = 'own'; btn.disabled = true; }
    else if (own) { btn.textContent = on ? 'Ausgewählt' : 'Auswählen'; btn.className = 'own'; btn.disabled = on; if (on && tab === 'pets') { btn.textContent = 'Fährt mit'; btn.disabled = false; btn.setAttribute('aria-label', `${b.name} zu Hause lassen`); } }
    else {
      btn.append(...tagged(b.price)); btn.disabled = save.coins < costOf(save, b.price);
      btn.setAttribute('aria-label', `${b.name} ${save.free ? 'gratis nehmen' : `für ${b.price} Münzen kaufen`}`);
      if (b.twice && !save.tricks.includes(b.twice)) { btn.textContent = `Erst ${trickOf(b.twice).name} lernen`; btn.disabled = true; btn.removeAttribute('aria-label'); btn.classList.add('need'); }
    }
    if (tab === 'items') { const n = stockOf(save, b.id), s = document.createElement('b'); s.className = 'stock'; s.textContent = `${n} dabei`; s.classList.toggle('none', !n); deck.append(s); if (n >= ITEM_MAX) { btn.textContent = 'Vorrat voll'; btn.disabled = true; } }
    btn.onclick = () => {
      if (tab === 'maps') missing = false;
      persist((own ? shelf.select : shelf.buy)(save, b.id));
      sound.play({ type: own ? 'ui' : 'win' }); refresh(); renderShop(); if (tab === 'maps') travel();
    };
    el.append(deck, h, p);
    if (tab === 'heroes' && own) { // eigene Figuren lassen sich aufleveln und einkleiden
      const row = document.createElement('div'), more = document.createElement('button');
      row.className = 'pair'; more.textContent = 'Ausrüsten'; more.setAttribute('aria-label', `${b.name} ausrüsten`);
      btn.textContent = on ? 'Aktiv' : 'Wählen'; more.onclick = () => openDress(b.id); row.append(btn, more); el.append(row);
    } else el.append(btn);
    return el;
  }));
}
function openShop(which) { tab = which; folder = null; sound.play({ type: 'ui' }); renderShop(); $('boards').scrollLeft = 0; show('shop'); }

// ---- Sammelalbum ----

let page = PAGES[0].id;
const albumPicture = (art, width = 120) => picture(width, 50, 50, 25, 25, c => sprite(c, `al-${art}`));
function renderAlbum() {
  const p = pageOf(page), have = foundOn(save, p), done = save.pages.includes(p.id);
  $('albumCount').textContent = `${foundAll(save)}/${STICKERS.length}`;
  $('albumTabs').replaceChildren(...PAGES.map(q => { const b = document.createElement('button'); b.textContent = q.name; b.setAttribute('aria-pressed', q === p); b.onclick = () => { page = q.id; sound.play({ type: 'ui' }); renderAlbum(); $('stickers').scrollLeft = 0; }; return b; }));
  const box = $('prize'), bar = document.createElement('div'), text = document.createElement('span'), small = document.createElement('small'), w = p.wear && wearOf(p.wear);
  bar.className = 'bar'; bar.style.setProperty('--p', `${have / p.items.length * 100}%`); box.classList.toggle('done', done);
  text.textContent = w ? `${w.name} + ${p.coins} Münzen` : `${p.coins} Münzen`; small.textContent = done ? w ? 'Geschafft! Anziehen geht unter Figuren.' : 'Geschafft!' : `${have} von ${p.items.length}: Volle Seite bringt`;
  box.replaceChildren(...(w ? [wearPicture(hero(), 'hat', w)] : [picture(70, 62, 50, 31, 25, c => { for (const [x, y] of [[-15, 8], [15, 8], [0, -8]]) { c.save(); c.translate(x, y); sprite(c, 'coin', 1.05); c.restore(); } })]), ...(done ? [text, small] : [small, text]), bar);
  const few = p.items.length < 7; $('stickers').classList.toggle('few', few); $('stickers').style.setProperty('--n', few ? p.items.length : Math.ceil(p.items.length / 2));
  $('stickers').replaceChildren(...p.items.map(s => {
    const n = countOf(save, s.id), b = document.createElement('button'), pic = document.createElement('div'), name = document.createElement('span');
    b.className = `sticker${n ? '' : ' lack'}`; pic.className = 'pic'; pic.append(s.trick ? stuntPicture(s.trick)[0] : albumPicture(s.art)); name.textContent = n ? s.name : '???'; b.append(pic, name);
    const part = s.place ? partOf(save, s.place) : null; if (part && !n) { // Kraftorte: jede Figur deckt ein Stück auf
      name.textContent = `${part.have} von ${part.of} Figuren`; if (part.have) { b.classList.remove('lack'); const veil = albumPicture(s.art); veil.className = 'veil'; veil.style.setProperty('--open', `${part.have / part.of * 100}%`); pic.append(veil); }
    }
    if (n > 1) { const i = document.createElement('i'); i.textContent = `×${num(n)}`; b.append(i); }
    b.setAttribute('aria-label', n ? s.name : `Fehlt noch: ${s.how}`); b.onclick = () => { sound.play({ type: 'ui' }); toast(n ? `${s.name}: ${s.how}` : s.how); clearTimeout(renderAlbum.timer); renderAlbum.timer = setTimeout(() => { if (screen !== 'run') $('toast').classList.remove('on'); }, 3000); }; return b;
  }));
}
$('toAlbum').onclick = () => { sound.play({ type: 'ui' }); const paid = reward(save); if (save.albumNew || paid.full.length) persist({ ...paid.save, albumNew: false }); renderAlbum(); show('album'); };
$('albumBack').onclick = () => { $('toast').classList.remove('on'); toMenu(); };
const notes = []; // Meldungen im Lauf, eine nach der anderen, damit keine die andere verdeckt
/** Nach jedem Ereignis: neuer Sticker, volle Seite? */
function collect(e, before) {
  const id = stickerFor(e, homeMap().id); let next = save, fresh = [];
  if (id && !ride) { const r = stick(save, id); next = r.save; if (r.fresh) fresh.push(stickerOf(id).name); }
  if (e.type === 'ortDone' && e.solved && !ride) { const was = (next.kraft[e.place] ?? []).length; next = solveOrt(next, e.place, save.hero); const n = next.kraft[e.place].length; if (n > was && n < ORT.need) notes.push(`${stickerOf(`kraft-${e.place}`).name}: ${n} von ${ORT.need} Figuren`); }
  for (const s of STICKERS) if (!s.art || /^(ort|kraft)-/.test(s.id)) { if (!countOf(before, s.id) && countOf(next, s.id)) fresh.push(s.name); }
  const star = !ride && !test && deedDone(next, homeMap().id, game.stats); if (star) { next = freeHero(next, star.id); notes.push(`Geheime Figur entdeckt: ${star.name}!`); }
  const paid = reward(next); if (next === save && !paid.full.length && !fresh.length) return;
  persist({ ...paid.save, albumNew: paid.save.albumNew || fresh.length > 0 || paid.full.length > 0 });
  for (const n of fresh) notes.push(`Neu im Album: ${n}`);
  for (const p of paid.full) notes.push(`Seite „${p.name}“ voll! ${p.wear ? `${wearOf(p.wear).name} und ` : ''}${p.coins} Münzen für dich`);
}

// ---- Seite einer Figur: Stufe und Kleidung ----

const dress = { hero: HEROES[0].id, slot: 'hat', trial: null }; // trial: anprobiert, aber nicht gekauft
/** Preisschild: Münze und Zahl, im Entwickler-Modus „Gratis“. */
const tagged = price => { if (!costOf(save, price)) return ['Gratis']; const c = document.createElement('span'); c.className = 'coin'; return [c, num(price)]; };
const priced = (btn, text, price) => { btn.replaceChildren(text, ...tagged(price)); if (!costOf(save, price)) btn.replaceChildren(`${text}: gratis`); btn.disabled = save.coins < costOf(save, price); };
function openDress(id) { Object.assign(dress, { hero: id, slot: 'hat', trial: null }); sound.play({ type: 'ui' }); renderDress(); show('hero'); }

/** Bild auf der Kachel: das Teil allein, bei „Original“ das, was die Figur von Haus aus trägt. */
function wearPicture(h, slot, w) {
  if (slot === 'scarf') return picture(66, 38, 32, 19, 9, c => { const id = w?.id ?? h.scarf; tail(c, id, [[-5, 6], [-6, 10], [-7, 14], [-7, 18], [-6, 22]].map(([x, y]) => ({ x, y }))); sprite(c, `${id}-wrap`, 1.3); });
  if (slot === 'jacket') return picture(48, 22, 22, 11, 20.5, c => sprite(c, w ? `${w.id}-torso` : `${h.look}torso`));
  if (!w) return picture(52, 34, 32, 15, 28, c => head(c, h.look));
  const s = cut(w.id), uw = s.w / s.u, uh = s.h / s.u; // das ganze Teil, höchstens 64 x 56 Punkte groß
  return picture(Math.min(64, 56 * uw / uh), uw, uh, s.ax, s.ay, c => sprite(c, w.id));
}

function renderDress() {
  const h = HEROES.find(x => x.id === dress.hero), level = levelOf(save, h.id), price = levelPrice(save, h.id), power = POWERS[h.power], sec = l => powerAt(h.power, l).time.toLocaleString('de-DE', { maximumFractionDigits: 1 });
  const worn = outfitOf(save, h.id)[dress.slot] ?? null, trial = dress.trial && wearOf(dress.trial);
  $('dressName').textContent = h.name;
  document.querySelectorAll('[data-purse]').forEach(e => { e.textContent = num(save.coins); });
  const model = picture(204, 88, 84, 44, 81, c => rider(c, undefined, { ...dressed(h, trial && { [trial.slot]: trial.id }), board: save.board }));
  model.style.width = model.style.height = ''; $('model').replaceChildren(model);

  $('levelTitle').textContent = `Stufe ${level} von ${LEVELS.length + 1}`;
  $('levelDots').replaceChildren(...Array.from({ length: LEVELS.length + 1 }, (_, i) => { const d = document.createElement('i'); d.classList.toggle('on', i < level); return d; }));
  $('levelText').textContent = price === null ? `${power.name} wirkt ${sec(level)} s, mehr geht nicht.` : `${power.name}: ${sec(level)} s → ${sec(level + 1)} s, lädt schneller`;
  const up = $('levelUp'); up.hidden = price === null;
  if (price !== null) { priced(up, 'Aufleveln', price); up.setAttribute('aria-label', `Auf Stufe ${level + 1} ${save.free ? 'gratis' : `für ${price} Münzen`}`); }

  $('slots').replaceChildren(...SLOTS.map(s => { const b = document.createElement('button'); b.textContent = s.name; b.setAttribute('aria-pressed', s.id === dress.slot); b.onclick = () => { dress.slot = s.id; dress.trial = null; sound.play({ type: 'ui' }); renderDress(); $('tiles').scrollLeft = 0; }; return b; }));
  $('tiles').replaceChildren(...[null, ...WEAR.filter(w => w.slot === dress.slot)].map(w => {
    const own = !w || save.wear.includes(w.id), on = trial ? trial === w : worn === (w?.id ?? null), b = document.createElement('button'), tag = document.createElement('span'), name = document.createElement('b');
    name.textContent = w ? w.name : 'Original'; b.className = `tile${on ? ' on' : ''}`; b.setAttribute('aria-pressed', on);
    if (!own && w.album) { b.classList.add('locked'); name.textContent = '???'; tag.textContent = 'Album'; b.append(wearPicture(h, dress.slot, w), name, tag); b.onclick = () => { sound.play({ type: 'ui' }); toast(`Belohnung für die volle Seite „${pageOf(w.album).name}“ im Sammelalbum`); setTimeout(() => { if (screen !== 'run') $('toast').classList.remove('on'); }, 2800); }; return b; }
    if (!own && w.found) { b.classList.add('locked'); name.textContent = '???'; tag.textContent = 'geheim'; b.append(wearPicture(h, dress.slot, w), name, tag); b.onclick = () => { sound.play({ type: 'ui' }); toast(`Versteckt auf der Map ${mapOf(w.found).name}`); setTimeout(() => { if (screen !== 'run') $('toast').classList.remove('on'); }, 2500); }; return b; }
    if (own) tag.textContent = worn === (w?.id ?? null) ? 'angezogen' : 'gehört dir'; else { tag.append(...tagged(w.price)); }
    b.append(wearPicture(h, dress.slot, w), name, tag);
    b.onclick = () => {
      dress.trial = own ? null : w.id;
      if (own) persist(putOn(save, h.id, dress.slot, w?.id ?? null));
      sound.play({ type: 'ui' }); refresh(); renderDress();
    };
    return b;
  }));

  const deal = $('deal'), active = save.hero === h.id;
  deal.className = trial ? '' : 'own';
  if (trial) {
    priced(deal, 'Kaufen', trial.price); deal.setAttribute('aria-label', `${trial.name} ${save.free ? 'gratis nehmen' : `für ${trial.price} Münzen kaufen`}`);
    if (deal.disabled) deal.textContent = `Es fehlen ${num(trial.price - save.coins)} Münzen`;
  } else { deal.textContent = active ? 'Aktive Figur' : 'Figur wählen'; deal.disabled = active; deal.removeAttribute('aria-label'); }
}
$('deal').onclick = () => {
  if (dress.trial) { persist(buyWear(save, dress.hero, dress.trial)); dress.trial = null; sound.play({ type: 'win' }); } else { persist(selectHero(save, dress.hero)); sound.play({ type: 'ui' }); }
  refresh(); renderDress();
};
$('levelUp').onclick = () => { persist(levelUp(save, dress.hero)); sound.play({ type: 'win' }); refresh(); renderDress(); };
$('dressBack').onclick = () => openShop('heroes');

function toast(text) { $('toast').textContent = text; $('toast').classList.add('on'); toastTime = 2.2; }

const shown = {};
const put = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };

const clock = t => `${Math.floor(Math.ceil(t) / 60)}:${String(Math.ceil(t) % 60).padStart(2, '0')}`;
function updateHud(dt) {
  const s = game.stats, lead = Math.max(0, game.rider.x - game.avalanche.x);
  put('score', num(game.score)); put('meters', !ride ? `${num(s.distance)} m` : ride < Infinity ? clock(game.left) : 'Freeride'); $('meters').classList.toggle('hurry', !!ride && game.left < 10); put('coins', num(s.coins)); put('mult', `×${game.mult}`);
  $('kit').classList.toggle('on', !ride && !game.over && game.time > 0.3); $('kit').classList.toggle('late', game.time > 8);
  const gang = game.gang, pizza = !!game.pizza?.ready, home = homeMap().id, armed = (pizza || !!gang?.ready) && !game.over; if (shown.armed !== armed) { shown.armed = armed; $('throw').classList.toggle('on', armed); } if (armed) put('ammo', pizza ? game.pizza.ammo : gang.ammo); if (shown.ball !== (pizza ? 'pizza' : home)) { shown.ball = pizza ? 'pizza' : home; $('ball').src = `assets/${pizza ? 'pizza' : `ball-${home}`}.webp`; $('throw').setAttribute('aria-label', pizza ? 'Pizza werfen' : 'Ball zurückwerfen'); } $('kit').classList.toggle('foes', !!gang?.prey);
  const aim = !(armed && pizza) ? '' : game.pizza.target ? 'now' : 'rest'; if (shown.aim !== aim) { shown.aim = aim; for (const k of ['now', 'rest']) $('throw').classList.toggle(k, aim === k); }
  const streak = game.fever ? 9 : Math.min(3, game.streak); if (shown.streak !== streak) { shown.streak = streak; $('streak').classList.toggle('on', streak > 0); $('streak').classList.toggle('fever', streak === 9); [...$('streak').querySelectorAll('b')].forEach((e, i) => e.classList.toggle('lit', i < streak)); }
  $('combo').classList.toggle('on', game.mult > 1);
  $('comboBar').style.setProperty('--p', `${game.comboTime / (game.comboMax || 1) * 100}%`);
  $('chase').style.width = `${Math.max(0, Math.min(1, 1 - lead / 1050)) * 100}%`;
  $('chase').parentElement.classList.toggle('near', lead < 350);
  // Superkraft: Ring füllt sich, während sie wirkt läuft er wieder ab
  const btn = $('power'), live = game.active, ready = game.charge === 1 && !live;
  const ring = `${Math.round((live ? Math.max(0.06, live.left / live.time) : game.charge) * 100)}%`;
  if (shown.ring !== ring) btn.style.setProperty('--p', shown.ring = ring);
  const key = live?.kind === 'werk' && !live.ort && !game.over, on = ready || key, green = key && live.wind != null && wound(live) >= WERK.green[0]; // beim Nussknacker ist der Knopf zugleich der Schlüssel
  if (shown.on !== on) { shown.on = on; btn.disabled = !on; }
  if (shown.ready !== ready) { shown.ready = ready; btn.classList.toggle('ready', ready); }
  btn.classList.toggle('key', key && !live.dash); btn.classList.toggle('green', green);
  btn.classList.toggle('live', !!live); btn.classList.toggle('now', ready && game.goodMoment);
  if (toastTime > 0 && (toastTime -= dt) <= 0) $('toast').classList.remove('on');
  if (!ride) save.missions.forEach(m => { if (!doneToasts.has(m) && missionProgress(m, s).done) { doneToasts.add(m); notes.push(`Geschafft: ${missionText(m)}`); } });
  if (toastTime <= 0 && notes.length && !game.over && !game.rider.sky && game.rider.state !== 'roof') { toast(notes.shift()); sound.play({ type: 'win' }); }
  // Kurze Anleitung, bis der erste Lauf vorbei ist
  let hint = '';
  if (!save.best && !game.over) {
    const x = game.rider.x;
    if (x < 1000) hint = 'Tippen: springen';
    else if (x < 2500) hint = s.flips ? '' : 'In der Luft halten: Backflip. Zum Landen loslassen.';
  }
  // Gekaufte Tricks, die noch nie geklappt haben, bringt der Lauf am Anfang in Erinnerung
  if (ride) hint = game.over ? '' : game.time < 1 ? '' : game.time < 5 ? 'In der Luft halten: Backflip' : game.time < 14 ? 'In der Luft wischen: jede Richtung ein Trick' : game.time < 19 ? 'Abwechslung bringt mehr Punkte' : '';
  const fresh = !ride && save.tricks.find(id => !save.landed.includes(id));
  if (!hint && fresh && !game.over && game.time > 1 && game.time < 14) hint = `${trickOf(fresh).name}: ${trickOf(fresh).how}`;
  if (!save.powerSeen && ready) hint = `${POWERS[game.ability].name} bereit: Tippe auf das Symbol links.`;
  if (game.active?.kind === 'flug' && !game.over && game.active.time - game.active.left < 3.2) hint = 'Halten: steigen. Loslassen: gleiten. Wischen: Flugmanöver!';
  if (game.active?.kind === 'werk' && !game.active.ort && !game.over && game.active.n < 2) hint = game.active.wind != null ? 'Im grünen Bereich loslassen!' : 'Knopf links halten: aufziehen. Piste tippen: springen.';
  if (game.active?.kind === 'duese' && !game.over) hint = 'Halten: steigen. Loslassen: sinken.';
  if (game.drawing && !game.over && game.active.time - game.active.left < 3) hint = 'Finger hoch und runter bewegen: So zeichnest du die Eisbahn';
  if (game.active?.kind === 'bahn' && game.rider.state === 'grind' && !game.over) hint = 'Abspringen, Trick machen, wieder landen!';
  if (game.pizza?.ready && !game.over) { const near = game.pizza.target; if (near && game.pizza.here.fed < 2) { hint = 'Jetzt rechts auf die Pizza tippen!'; toastTime = 0; $('toast').classList.remove('on'); } else if (!near && game.pizza.next && !game.pizza.here.fed) hint = 'Gleich kommt die Hütte: Daumen auf die Pizza!'; }
  if (game.ort?.near && ready && !game.over) { hint = 'Superkraft antippen: Löse den Kraftort!'; toastTime = 0; $('toast').classList.remove('on'); }
  if (game.rider.sky) { hint = 'Nach oben wischen: über die Wolken!'; toastTime = 0; $('toast').classList.remove('on'); }
  if (game.surfer?.open) { hint = 'Jetzt tippen: auf die Lawine springen!'; toastTime = 0; $('toast').classList.remove('on'); }
  if (game.rider.state === 'roof' && game.host?.hint) { hint = game.host.hint; toastTime = 0; $('toast').classList.remove('on'); }
  if (toastTime > 0) hint = '';
  if (hint) $('hint').textContent = hint;
  $('hint').classList.toggle('on', !!hint);
}

function showResult() {
  const s = game.stats, before = save.missions, r = finish(), old = save.bestFree;
  settled = true; $('toast').classList.remove('on');
  persist(r.save);
  $('reason').textContent = { avalanche: homeMap().caught, gap: homeMap().fell }[game.overReason] ?? 'Lauf beendet.';
  $('total').textContent = num(game.score);
  if (ride) $('reason').textContent = game.over ? 'Zeit um!' : 'Freeride beendet.';
  $('record').textContent = ride ? (r.newBest ? 'Neuer Freeride-Rekord!' : ride < Infinity ? `Freeride-Rekord ${num(old)}` : 'Endlos zählt nicht als Rekord') : r.newBest ? 'Neuer Rekord!' : `Rekord ${num(save.best)}`;
  $('facts').textContent = ride ? `${num(s.flips)} ${s.flips === 1 ? 'Flip' : 'Flips'} · ${num(s.stunts)} ${s.stunts === 1 ? 'Trick' : 'Tricks'} · ${num(s.combos)} ${s.combos === 1 ? 'Kombi' : 'Kombis'} · beste Serie ×${s.maxMult} · ${num(s.coins)} Münzen` : `${num(s.distance)} m · ${num(s.flips)} ${s.flips === 1 ? 'Flip' : 'Flips'} · ${num(s.coins)} Münzen${s.gems ? ` · ${s.gems} ${s.gems === 1 ? 'Edelstein' : 'Edelsteine'}` : ''}${r.earned ? ` + ${r.earned} Belohnung` : ''}`;
  const lucky = $('lucky'); lucky.hidden = true;
  if (!ride && stockOf(save, 'glueck')) { // Glücksticket
    const prize = draw(), i = ITEMS.find(x => x.id === prize.item), had = i && stockOf(save, i.id) < ITEM_MAX; persist(redeem(save, prize));
    const t = document.createElement('span'); t.textContent = had ? `Glücksticket: ${i.name} gewonnen!` : `Glücksticket: ${num(i ? i.price : prize.coins)} Münzen gewonnen!`;
    lucky.replaceChildren(itemPicture(had ? i : { id: 'glueck' }), t); lucky.hidden = false; sound.play({ type: 'win' });
  }
  renderMissions($('resultMissions'), before, s, r.completed);
  if (r.newBest || r.completed.length) sound.play({ type: 'win' });
  show('result');
}

function start() { sound.unlock(); sound.play({ type: 'ui' }); newGame(); settled = false; show('run'); }
function pause() { if (screen === 'run' && !game.over) { show('pause'); refresh(); store(); } }
function toMenu() { if (updated) return location.reload(); const back = view.map === PARK; ride = null; newGame(); refresh(); show('menu'); if (back) travel(); else retry(); }

/** Wechselt zwischen echtem Spielstand und Entwickler-Modus. */
function developer() {
  store(); const next = other ?? profile(!test), { muted, music } = save;
  other = save; test = !test; save = { ...next, muted, music }; missing = false; store();
  try { storage.setItem(DEV_ON, test ? '1' : '0'); } catch { /* gilt dann nur bis zum Schließen */ }
  ride = null; newGame(); refresh(); travel(); sound.play({ type: test ? 'win' : 'ui' });
  toast(test ? 'Entwickler-Modus: Alles ist freigeschaltet!' : 'Entwickler-Modus aus, dein Spielstand ist wieder da.');
  clearTimeout(developer.timer); developer.timer = setTimeout(() => { if (screen !== 'run') $('toast').classList.remove('on'); }, 3000);
}
// Jede Berührung zählt sofort: Auf das Klick-Signal ist beim schnellen Tippen auf dem iPhone kein Verlass. Ausschalten geht nur über das Schild.
let taps = 0, tapAt = -1e9;
addEventListener('pointerdown', e => {
  if (screen !== 'menu' || test || e.target.closest?.('button')) return;
  const b = $('title').getBoundingClientRect(), m = 14; if (e.clientX < b.left - m || e.clientX > b.right + m || e.clientY < b.top - m || e.clientY > b.bottom + m) return;
  const now = performance.now(); taps = now - tapAt < 1500 ? taps + 1 : 1; tapAt = now;
  if (taps >= 5) { taps = 0; return developer(); }
  if (taps >= 3) { toast(`Noch ${taps === 4 ? 'einmal' : 'zweimal'} tippen …`); clearTimeout(developer.timer); developer.timer = setTimeout(() => { if (screen === 'menu') $('toast').classList.remove('on'); }, 1500); }
});
$('dev').onclick = () => { sound.unlock(); developer(); };
$('start').onclick = () => { ride = null; start(); }; $('again').onclick = start;
$('toFree').onclick = () => { sound.play({ type: 'ui' }); $('freeBest').textContent = save.bestFree ? `Rekord ${num(save.bestFree)}` : 'Hol den ersten Rekord'; fetchPark().catch(() => {}); show('free'); };
// Der Snowpark lädt, sobald man die Auswahl öffnet; der Lauf beginnt, wenn seine Bilder da sind
let park = null;
const fetchPark = () => park ??= loadArt(PARK).catch(e => { park = null; throw e; });
async function startFree(time, btn) {
  sound.unlock(); if (btn.disabled) return;
  const text = btn.lastElementChild.textContent; $('freeTimed').disabled = $('freeEndless').disabled = true; btn.lastElementChild.textContent = 'Lädt …'; trip++;
  try {
    const swap = await Promise.race([fetchPark(), new Promise((_, no) => setTimeout(no, 10000))]);
    if (screen === 'free') { swap(); view.setMap(PARK); ride = time; start(); }
  } catch { btn.lastElementChild.textContent = 'Keine Verbindung, bitte noch einmal'; setTimeout(() => { btn.lastElementChild.textContent = text; }, 2500); $('freeTimed').disabled = $('freeEndless').disabled = false; return; }
  btn.lastElementChild.textContent = text; $('freeTimed').disabled = $('freeEndless').disabled = false;
}
$('freeTimed').onclick = e => startFree(120, e.currentTarget); $('freeEndless').onclick = e => startFree(Infinity, e.currentTarget); $('freeBack').onclick = () => { sound.play({ type: 'ui' }); show('menu'); };
$('resume').onclick = () => { sound.unlock(); last = 0; show('run'); };
$('pause').onclick = pause;
$('quit').onclick = showResult; $('home').onclick = toMenu;
$('toShop').onclick = $('tabBoards').onclick = () => openShop('boards');
$('toHeroes').onclick = $('tabHeroes').onclick = () => openShop('heroes');
$('toMaps').onclick = $('tabMaps').onclick = () => openShop('maps');
$('tabTricks').onclick = () => openShop('tricks'); $('tabPets').onclick = () => openShop('pets'); $('tabItems').onclick = () => openShop('items');
$('back').onclick = () => { if (tab !== 'maps' || !folder) return toMenu(); folder = null; sound.play({ type: 'ui' }); renderShop(); $('boards').scrollLeft = 0; };
const fullMode = detect();
const drawFull = () => { $('full').innerHTML = `<svg viewBox="0 0 24 24"><path d="${isFull() ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}"/></svg>`; $('full').setAttribute('aria-label', isFull() ? 'Vollbild beenden' : 'Vollbild'); };
$('full').hidden = fullMode === 'none'; drawFull();
$('full').onclick = async () => { sound.play({ type: 'ui' }); if (fullMode === 'guide' || (!await toggleFull() && window.top === window)) show('guide'); };
$('guideBack').onclick = () => { sound.play({ type: 'ui' }); show('menu'); };
for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, drawFull);
document.querySelectorAll('[data-mute]').forEach(b => { b.onclick = () => { sound.unlock(); persist({ ...save, muted: !save.muted }); sound.setMuted(save.muted); refresh(); }; });
document.querySelectorAll('[data-music]').forEach(b => { b.onclick = () => { sound.unlock(); persist({ ...save, music: !save.music }); sound.setMusic(save.music); refresh(); }; });

// ---- Eingabe: der erste Finger zählt, weitere werden ignoriert ----

let finger = null; // letzte Stelle des Fingers, zum Zeichnen der Eisbahn
let pointer = null, from = null; // from: Anfang der Wischbewegung; rückt nach, solange der Finger ruht
// Sofort beim Berühren auslösen, auch wenn ein anderer Finger gerade den Backflip hält
function power() { if (screen !== 'run') return; if (game.usePower() && !save.powerSeen) persist({ ...save, powerSeen: true }); game.turn(); }
$('power').addEventListener('pointerdown', e => { turning = e.pointerId; power(); }); $('power').addEventListener('click', e => { if (e.detail === 0) { power(); setTimeout(() => game.unturn(), 850); } }); // nur Tastatur und VoiceOver
const toss = () => { if (screen === 'run' && !(game.pizza?.ready && game.pizza.throw())) game.gang?.throw(); };
$('throw').addEventListener('pointerdown', toss); $('throw').addEventListener('click', e => { if (e.detail === 0) toss(); });
addEventListener('pointerdown', e => {
  if (screen !== 'run' || pointer !== null || e.target.closest?.('button')) return;
  finger = e.clientY; pointer = e.pointerId; from = { x: e.clientX, y: e.clientY, t: e.timeStamp }; game.press();
});
const drag = e => {
  if (screen !== 'run' || e.pointerId !== pointer) return;
  finger = e.clientY; if (game.sketching) { from = { x: e.clientX, y: e.clientY, t: e.timeStamp }; return; }
  const dir = swipe(e.clientX - from.x, e.clientY - from.y);
  if ((dir && game.stunt(dir)) || e.timeStamp - from.t > 200) from = { x: e.clientX, y: e.clientY, t: e.timeStamp };
};
addEventListener('pointermove', drag);
const lift = e => { if (e.pointerId === turning) { turning = null; game.unturn(); } if (e.type === 'pointerup') drag(e); if (e.pointerId === pointer) { pointer = finger = null; game.release(); } };
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
addEventListener('pointerup', () => sound.unlock());
addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') return screen === 'pause' ? $('resume').click() : pause();
  if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') return e.repeat ? null : power();
  if (e.code === 'KeyF') return toss();
  const arrow = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.code];
  if (screen === 'run' && arrow && !e.repeat && game.stunt(arrow, true)) return e.preventDefault();
  if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
  if (screen === 'run') { e.preventDefault(); if (!e.repeat) game.press(); }
});
addEventListener('keyup', e => { if (['KeyE', 'ShiftLeft', 'ShiftRight'].includes(e.code)) game.unturn(); if (e.code === 'Space' || e.code === 'ArrowUp') game.release(); });
installTaps({ skip: b => ['power', 'throw'].includes(b.id), loose: () => screen !== 'run' });
// iOS: kein Zoomen, Scrollen oder Kontextmenü während des Spiels
document.addEventListener('touchmove', e => { if (!e.target.closest?.('.boards, .card, .tiles, .stickers')) e.preventDefault(); }, { passive: false });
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
  const { dt, n, h } = pace.next(last ? now - last : 0);
  last = now;
  if (upright.matches || (['shop', 'hero', 'album'].includes(screen) && !stale)) return;
  stale = false;
  if (screen === 'run') {
    game.aim = game.sketching && finger != null && view.cam ? view.worldY(finger) : null;
    for (let i = 0; i < n; i++) game.step(h);
    if (pace.struggles()) view.lighten(); packTrek();
    for (const e of game.drainEvents()) { const before = save; beam(e); if (e.type === 'rescue') persist(useItem(save, 'rettung')); if (e.type === 'helmet') persist(useItem(save, 'helm')); view.onEvent(e, game); sound.play(e); if (e.type === 'stunt' && save.tricks.includes(e.id) && !save.landed.includes(e.id)) persist({ ...save, landed: [...save.landed, e.id] }); if (e.type === 'secret' && !save.secrets.includes(e.kind)) { persist(findSecret(save, e.kind)); gift = e.kind; } if (e.type === 'secretEnd' && gift) { notes.push(`Gefunden: ${wearOf(SECRETS[gift].wear).name}! Jetzt im Shop zum Anziehen.`); gift = null; } collect(e, before); }
    if (!ride && !test && deedDone(save, homeMap().id, game.stats)) collect({ type: 'deed' }, save); // Schienenmeter haben kein eigenes Ereignis
    updateHud(dt); sound.update(game, view.map.id);
    if (game.over && (overTime += dt) > (game.overReason === 'gap' ? 0.9 : 1.3)) showResult();
  }
  const idle = ['menu', 'guide', 'free'].includes(screen), live = screen === 'run' || idle ? dt : 0;
  view.draw(game, live, board(), idle ? 'menu' : 'run', hero());
}

newGame(); refresh(); show('menu'); requestAnimationFrame(frame);
if (missing) sorry();

if (query.has('debug')) window.pulverjagd = { get game() { return game; }, get screen() { return screen; }, get save() { return save; }, view };
// Neue Version: beim Zurückkehren oder auf Knopfdruck suchen, aber nie einen Lauf dafür unterbrechen.
if ('serviceWorker' in navigator && !query.has('debug')) {
  const sw = navigator.serviceWorker, installed = !!sw.controller, say = text => { toast(text); clearTimeout(say.timer); say.timer = setTimeout(() => { if (screen === 'menu') $('toast').classList.remove('on'); }, 3500); };
  sw.addEventListener('controllerchange', () => {
    if (!installed) return;
    updated = true;
    if (screen === 'menu') location.reload();
  });
  sw.register('sw.js').then(reg => {
    const loading = () => installed && !!(reg.installing || reg.waiting), tell = () => { $('update').classList.toggle('busy', loading()); if (loading() && screen === 'menu') say('Neue Version wird geladen …'); };
    reg.addEventListener('updatefound', () => {
      const next = reg.installing; tell();
      next.addEventListener('statechange', () => { if (next.state === 'redundant' && !updated) { $('update').classList.remove('busy'); if (screen === 'menu') say('Laden hat nicht geklappt. Bitte noch einmal tippen.'); } });
    });
    const look = () => reg.update();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) look().catch(() => {}); });
    $('update').hidden = false;
    $('update').onclick = async () => {
      sound.play({ type: 'ui' }); if (updated) return location.reload();
      $('update').classList.add('busy'); say('Suche nach einer neuen Version …');
      try { if (!(await fetch(`sw.js?${Date.now()}`, { cache: 'no-store' })).ok) throw 0; await look(); if (updated) return; if (!loading()) say('Du hast schon die neueste Version.'); }
      catch { say('Keine Verbindung. Versuch es später noch einmal.'); }
      tell();
    };
  }).catch(() => {});
}
