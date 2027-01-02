// Dauerhafter Fortschritt: Münzen, Rekord, Aufgaben, Boards, Figuren, Maps.
import { PAGES, STICKERS } from './album.js';
import { MAPS } from './maps.js';
import { WEAR, SLOTS, wearOf } from './wear.js';
import { PLACES } from './ort.js';
import { TRICKS } from './tricks.js';
import { ITEMS, ITEM_MAX } from './items.js';
import { PETS } from './pets.js';
import { SECRETS } from './secrets.js';

const KEY = 'pulverjagd.v1';
export const TEST_KEY = 'pulverjagd.test'; // eigener Spielstand für den Testmodus

export const BOARDS = [
  { id: 'klassik', name: 'Klassik', price: 0, perk: 'Ausgewogen, ideal für den Anfang', colors: ['#e8452c', '#ffd23f'], mods: {} },
  { id: 'pulver', name: 'Pulverkissen', price: 150, perk: 'Fängt schiefe Landungen besser ab', colors: ['#2a9d8f', '#e9f5db'], mods: { tolerance: 1.25 } },
  { id: 'magnet', name: 'Goldrausch', price: 350, perk: 'Zieht Münzen an', colors: ['#f4a300', '#5b2a86'], mods: { magnet: 2.4 } },
  { id: 'feder', name: 'Bergziege', price: 700, perk: 'Springt höher und dreht schneller', colors: ['#7b2cbf', '#80ffdb'], mods: { jump: 1.12, flip: 1.1 } },
  { id: 'blitz', name: 'Nordlicht', price: 1200, perk: 'Mehr Tempo, Serien halten länger', colors: ['#0b132b', '#5bf0b8'], mods: { speed: 1.08, combo: 1.4 } },
];

// look: Kürzel der gemalten Einzelteile im Bildbogen; scarf: Kennung des eigenen Schals
export const HEROES = [
  { id: 'kind', name: 'Rotmütze', price: 0, power: 'rakete', look: '', perk: 'Raketenschub: Höchsttempo, saugt Münzen an, rammt Felsen', scarf: 'scarf-kind' },
  { id: 'eis', name: 'Eisprinzessin', price: 500, power: 'eis', look: 'ice-', perk: 'Eiszauber: Zeichne mit dem Finger eine Eisbahn in die Luft und fahr darauf; die Lawine erstarrt', scarf: 'scarf-eis' },
  { id: 'yeti', name: 'Yeti-Kind', price: 900, power: 'bruell', look: 'kid-', perk: 'Brüller: wirft die Lawine weit zurück, sprengt Felsen', scarf: 'scarf-yeti' },
  { id: 'oma', name: 'Erfinder-Oma', price: 1300, power: 'schirm', look: 'oma-', perk: 'Gleitschirm: schwebt über alles und saugt Münzen an', scarf: 'scarf-oma' },
  { id: 'astro', name: 'Astronaut', price: 1700, power: 'mond', look: 'astro-', perk: 'Mondsprung: riesige Sprünge, Landung sprengt Felsen', scarf: 'scarf-astro' },
  { id: 'spreng', name: 'Sprengmeister', price: 1500, power: 'werfer', look: 'spreng-', perk: 'Rocket Launcher: sprengt Felsen und die Lawine, jeder Treffer schiebt dich an', scarf: 'scarf-spreng' },
  { id: 'ikarus', name: 'Ikarus', price: 2000, power: 'flug', look: 'ikarus-', perk: 'Ikarusflug: Halten steigt bis zur Sonne, Loslassen gleitet, Wischen macht Flugmanöver', scarf: 'scarf-feuer' },
  // Geheime Figuren: nicht zu kaufen, sondern durch eine verrückte Tat in einem Lauf auf ihrer Map. riddle steht im Shop, solange sie fehlt
  { id: 'schnee', name: 'Schneemann Flocke', price: Infinity, power: 'kugel', look: 'schnee-', perk: 'Riesenschneeball: überrollt alles und schleudert am Ende die Lawine zurück', scarf: 'scarf-kind', secret: { map: 'berg', stat: 'splats', goal: 4 }, riddle: 'Auf dem Schneeberg: Wer sich viermal einseifen lässt, wird selbst zu Schnee.' },
  { id: 'lava', name: 'Lavakind Magmo', price: Infinity, power: 'glut', look: 'lava-', perk: 'Goldglut: schmilzt Felsen zu Münzen und taut die Lawine an', scarf: 'scarf-feuer', secret: { map: 'vulkan', stat: 'geysers', goal: 5 }, riddle: 'Auf dem Vulkan: Fünfmal in die Luft gepustet, und die Glut erwacht.' },
  { id: 'mumie', name: 'Mumie Wickel', price: Infinity, power: 'griff', look: 'mumie-', perk: 'Bandagen-Griff: fesselt die Lawine, räumt Felsen weg und fängt Münzen von weit her', scarf: 'scarf-ozean', secret: { map: 'wueste', stat: 'crashes', goal: 3 }, riddle: 'In der Wüste: Nach drei Stürzen braucht man sehr viel Verband.' },
  { id: 'robo', name: 'Roboter Blechi', price: Infinity, power: 'duese', look: 'robo-', perk: 'Raketenrucksack: Halten steigt, Loslassen sinkt', scarf: 'scarf-lila', secret: { map: 'stadt', stat: 'grind', goal: 120 }, riddle: 'In der Neonstadt: Wer in einem Lauf 120 m auf Metall rutscht, wird selbst aus Metall.' },
  { id: 'clown', name: 'Clown Pompom', price: Infinity, power: 'feder', look: 'clown-', perk: 'Sprungfedern: schleudern dich von Landung zu Landung', scarf: 'scarf-bogen', secret: { map: 'rummel', stat: 'stars', goal: 3 }, riddle: 'Im Freizeitpark: Hol dir kopfüber drei Sterne, dann lacht jemand mit.' },
  { id: 'drache', name: 'Nordlicht-Drache Fjoni', price: Infinity, power: 'bahn', look: 'drache-', perk: 'Polarlicht-Bahn: trägt dich durch die Luft und wirft am Ende die Lawine zurück', scarf: 'scarf-minze', secret: { map: 'gipfel', stat: 'gaps', goal: 5 }, riddle: 'In der Gletscherwelt: Wer fünf Spalten überfliegt, weckt das Nordlicht.' },
  { id: 'nuss', name: 'Nussknacker Knox', price: Infinity, power: 'werk', look: 'nuss-', perk: 'Aufziehwerk: Kraftknopf halten und loslassen, dann schießt er durch Felsen und über Abgründe', scarf: 'scarf-bonbon', secret: { map: 'globus', stat: 'shakes', goal: 2 }, riddle: 'In der Schneekugel: Wer zweimal schwerelos durch die Kugel schwebt, zieht den letzten Soldaten auf.' },
  { id: 'kuh', name: 'Kuh Resi', price: Infinity, power: 'glocke', look: 'kuh-', perk: 'Riesen-Kuhglocke: jeder Schlag sprengt Felsen, schiebt die Lawine weg und erhöht den Multiplikator', scarf: 'scarf-hummel', secret: { map: 'ski', stat: 'guests', goal: 3 }, riddle: 'Im Skigebiet: Lade drei Dackel in den Whirlpool ein, dann will noch jemand baden.' },
];
/** Geheime Figur, deren Tat in diesem Lauf gerade geschafft ist und die noch fehlt, sonst null. */
export const deedDone = (save, map, stats) => HEROES.find(h => h.secret?.map === map && !save.heroes.includes(h.id) && stats[h.secret.stat] >= h.secret.goal) ?? null;
export const freeHero = (save, id) => save.heroes.includes(id) ? save : { ...save, heroes: HEROES.filter(h => h.id === id || save.heroes.includes(h.id)).map(h => h.id) };

/** Kosten der Stufen 2 bis 5 einer Figur. */
export const LEVELS = [100, 200, 350, 500];

// Jede Aufgabe gilt für einen einzelnen Lauf. goals wächst mit der Anzahl erledigter Aufgaben.
const n = (v, one, many) => (v === 1 ? one : `${v} ${many}`);
const MISSIONS = {
  distance: { goals: [300, 600, 1000, 1500, 2200, 3000], stat: 'distance', text: g => `Fahre ${g} m weit` },
  coins: { goals: [25, 45, 70, 100, 150, 220], stat: 'coins', text: g => `Sammle ${g} Münzen` },
  flips: { goals: [1, 3, 5, 8, 12, 18], stat: 'flips', text: g => `Lande ${n(g, 'einen Backflip', 'Backflips')}` },
  bestFlip: { goals: [2], stat: 'bestFlip', text: () => 'Lande einen doppelten Backflip' }, // drei schafft kein Sprung
  grind: { goals: [20, 40, 70, 110, 160, 220], stat: 'grind', text: g => `Grinde insgesamt ${g} m` },
  mounts: { goals: [1, 1, 2, 2, 3, 4], stat: 'mounts', text: g => `Reite auf ${n(g, 'einem großen Reittier', 'großen Reittieren')}` },
  ducks: { goals: [1, 2, 2, 3, 4, 5], stat: 'ducks', text: g => `Rutsche auf ${n(g, 'einem kleinen Tier', 'kleinen Tieren')}` },
  flights: { goals: [1, 1, 1, 2, 2, 3], stat: 'flights', text: g => `Fliege ${g === 1 ? 'einmal' : `${g}-mal`} an einem Flieger` },
  smashed: { goals: [1, 2, 3, 5, 7, 10], stat: 'smashed', text: g => `Zertrümmere ${n(g, 'ein Hindernis', 'Hindernisse')} im Ritt oder mit Superkraft` },
  gaps: { goals: [1, 2, 3, 5, 7, 10], stat: 'gaps', text: g => `Überquere ${n(g, 'einen Abgrund', 'Abgründe')}` },
  powers: { goals: [1, 1, 2, 3, 4, 5], stat: 'powers', text: g => `Setze deine Superkraft ${g === 1 ? 'einmal' : `${g}-mal`} ein` },
  maxMult: { goals: [3, 4, 6, 8, 10, 10], stat: 'maxMult', text: g => `Erreiche Multiplikator ×${g}` },
  cleanRun: { goals: [200, 400, 700, 1000, 1500, 2000], stat: 'cleanRun', text: g => `Fahre ${g} m ohne Sturz` },
};
const TYPES = Object.keys(MISSIONS);
const FIRST = ['flips', 'distance', 'coins'];

export const missionText = m => MISSIONS[m.type].text(m.goal);

export function missionProgress(m, stats) {
  const v = Math.floor(stats[MISSIONS[m.type].stat] ?? 0);
  return { value: Math.min(v, m.goal), goal: m.goal, done: v >= m.goal };
}

function newMission(level, taken) {
  const free = TYPES.filter(t => !taken.includes(t));
  const type = free[(level * 7 + 3) % free.length];
  const { goals } = MISSIONS[type];
  return { type, goal: goals[Math.min(goals.length - 1, Math.floor(level / 4))] };
}

const defaults = () => ({
  coins: 0, best: 0, bestFree: 0, // bestFree: Rekord im Freeride
  level: 0, board: BOARDS[0].id, owned: [BOARDS[0].id], hero: HEROES[0].id, heroes: [HEROES[0].id], map: MAPS[0].id, maps: [MAPS[0].id], powerSeen: false, muted: false, music: true,
  secrets: [], // entdeckte geheime Orte
  kraft: {}, // je Kraftort die Figuren, die ihn gelöst haben
  album: {}, pages: [], albumNew: false, // Sticker mit Anzahl, belohnte Seiten, ungesehene Sticker
  pets: [], pet: null, // gekaufte Begleiter und der, der mitfährt
  items: {}, // Vorrat an Verbrauchs-Items
  tricks: [], landed: [], // gekaufte Tricks; schon einmal gestandene brauchen keinen Hinweis mehr
  levels: {}, wear: [], outfits: {}, // Stufe je Figur, gekaufte Kleidung, angelegte Kleidung je Figur
  missions: FIRST.map(type => ({ type, goal: MISSIONS[type].goals[0] })),
});

const count = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

export function loadSave(storage, key = KEY) {
  const s = defaults();
  let raw;
  try { raw = JSON.parse(storage.getItem(key)); } catch { return s; }
  if (!raw || typeof raw !== 'object') return s;
  s.coins = count(raw.coins); s.best = count(raw.best); s.bestFree = count(raw.bestFree); s.level = count(raw.level);
  s.muted = raw.muted === true; // Geräusche
  s.music = typeof raw.music === 'boolean' ? raw.music : !s.muted; // früher galt ein Schalter für alles
  if (Array.isArray(raw.owned)) s.owned = BOARDS.filter((b, i) => i === 0 || raw.owned.includes(b.id)).map(b => b.id);
  if (s.owned.includes(raw.board)) s.board = raw.board;
  if (Array.isArray(raw.heroes)) s.heroes = HEROES.filter((h, i) => i === 0 || raw.heroes.includes(h.id)).map(h => h.id);
  if (s.heroes.includes(raw.hero)) s.hero = raw.hero;
  if (Array.isArray(raw.maps)) s.maps = MAPS.filter((m, i) => i === 0 || raw.maps.includes(m.id)).map(m => m.id);
  if (s.maps.includes(raw.map)) s.map = raw.map;
  s.powerSeen = raw.powerSeen === true;
  for (const k of ['tricks', 'landed']) if (Array.isArray(raw[k])) s[k] = TRICKS.filter(t => raw[k].includes(t.id)).map(t => t.id);
  if (Array.isArray(raw.pets)) s.pets = PETS.filter(p => raw.pets.includes(p.id)).map(p => p.id);
  if (s.pets.includes(raw.pet)) s.pet = raw.pet;
  for (const { id } of ITEMS) { const n = Math.min(ITEM_MAX, count(raw.items?.[id])); if (n) s.items[id] = n; }
  if (Array.isArray(raw.secrets)) s.secrets = Object.keys(SECRETS).filter(k => raw.secrets.includes(k));
  for (const { id } of STICKERS) { const n = Math.min(9999, count(raw.album?.[id])); if (n) s.album[id] = n; }
  for (const k of Object.keys(PLACES)) if (Array.isArray(raw.kraft?.[k])) { const l = HEROES.filter(h => raw.kraft[k].includes(h.id)).map(h => h.id); if (l.length) s.kraft[k] = l; }
  if (Array.isArray(raw.pages)) s.pages = PAGES.filter(p => raw.pages.includes(p.id)).map(p => p.id);
  s.albumNew = raw.albumNew === true;
  if (Array.isArray(raw.wear)) s.wear = WEAR.filter(w => raw.wear.includes(w.id)).map(w => w.id);
  for (const h of HEROES) {
    const level = Math.min(count(raw.levels?.[h.id]), LEVELS.length + 1);
    if (level > 1) s.levels[h.id] = level;
    const on = SLOTS.map(({ id }) => [id, raw.outfits?.[h.id]?.[id]]).filter(([slot, w]) => s.wear.includes(w) && wearOf(w).slot === slot);
    if (on.length) s.outfits[h.id] = Object.fromEntries(on);
  }
  if (Array.isArray(raw.missions)) raw.missions = raw.missions.map(m => m?.type === 'marmots' ? { ...m, type: 'ducks' } : m); // alte Spielstände
  const ok = Array.isArray(raw.missions) && raw.missions.length === 3
    && raw.missions.every(m => m && Object.hasOwn(MISSIONS, m.type) && count(m.goal) > 0)
    && new Set(raw.missions.map(m => m.type)).size === 3;
  if (ok) s.missions = raw.missions.map(m => ({ type: m.type, goal: Math.min(count(m.goal), MISSIONS[m.type].goals.at(-1)) }));
  return s;
}

/** false, wenn der Browser das Speichern verweigert (z. B. voller Speicher). */
export function writeSave(storage, save, key = KEY) {
  try { storage.setItem(key, JSON.stringify(save)); return true; } catch { return false; }
}

export function finishRun(save, stats, score) {
  const s = structuredClone(save), completed = [];
  let earned = 0;
  s.missions.forEach((m, i) => {
    if (!missionProgress(m, stats).done) return;
    completed.push(m);
    earned += 30 + Math.min(70, s.level * 5);
    s.level++;
    s.missions[i] = newMission(s.level, s.missions.map(x => x.type));
  });
  s.coins += stats.coins + earned;
  const newBest = score > s.best;
  if (newBest) s.best = score;
  return { save: s, newBest, completed, earned };
}

/** Freeride zählt nicht für Aufgaben und den normalen Rekord; endlos auch nicht für den eigenen. */
export function finishFree(save, stats, score, timed) {
  const newBest = timed && score > save.bestFree;
  return { save: { ...save, coins: save.coins + stats.coins, bestFree: newBest ? score : save.bestFree }, newBest, completed: [], earned: 0 };
}

export function buyBoard(save, id) {
  const b = BOARDS.find(x => x.id === id);
  if (!b || save.owned.includes(id) || save.coins < costOf(save, b.price)) return save;
  return { ...save, coins: save.coins - costOf(save, b.price), owned: [...save.owned, id], board: id };
}

export function selectBoard(save, id) {
  return save.owned.includes(id) ? { ...save, board: id } : save;
}

export function buyHero(save, id) {
  const h = HEROES.find(x => x.id === id);
  if (!h || save.heroes.includes(id) || save.coins < costOf(save, h.price)) return save;
  return { ...save, coins: save.coins - costOf(save, h.price), heroes: [...save.heroes, id], hero: id };
}

export function selectHero(save, id) {
  return save.heroes.includes(id) ? { ...save, hero: id } : save;
}

export function buyMap(save, id) {
  const m = MAPS.find(x => x.id === id);
  if (!m || save.maps.includes(id) || save.coins < costOf(save, m.price)) return save;
  return { ...save, coins: save.coins - costOf(save, m.price), maps: [...save.maps, id], map: id };
}

export function selectMap(save, id) {
  return save.maps.includes(id) ? { ...save, map: id } : save;
}

/** Geheimen Ort entdeckt: beim ersten Mal gibt es sein Kleidungsstück. */
export function findSecret(save, kind) {
  if (!SECRETS[kind] || save.secrets.includes(kind)) return save;
  return { ...save, secrets: [...save.secrets, kind], wear: [...new Set([...save.wear, SECRETS[kind].wear])] };
}

export function buyTrick(save, id) {
  const t = TRICKS.find(x => x.id === id);
  if (!t || save.tricks.includes(id) || save.coins < costOf(save, t.price) || (t.twice && !save.tricks.includes(t.twice))) return save; // erst den einfachen, dann den großen Trick
  return { ...save, coins: save.coins - costOf(save, t.price), tricks: [...save.tricks, id] };
}

export function buyPet(save, id) {
  const p = PETS.find(x => x.id === id);
  if (!p || save.pets.includes(id) || save.coins < costOf(save, p.price)) return save;
  return { ...save, coins: save.coins - costOf(save, p.price), pets: [...save.pets, id], pet: id };
}

/** Mitnehmen; noch einmal gewählt bleibt er zu Hause. */
export function selectPet(save, id) {
  return save.pets.includes(id) ? { ...save, pet: save.pet === id ? null : id } : save;
}

export const stockOf = (save, id) => save.items[id] ?? 0;
export function buyItem(save, id) {
  const i = ITEMS.find(x => x.id === id);
  if (!i || stockOf(save, id) >= ITEM_MAX || save.coins < costOf(save, i.price)) return save;
  return { ...save, coins: save.coins - costOf(save, i.price), items: { ...save.items, [id]: stockOf(save, id) + 1 } };
}
/** Glücksticket einlösen: der Gewinn aus draw() kommt dazu, bei vollem Vorrat gibt es Münzen dafür. */
export function redeem(save, prize) {
  if (!stockOf(save, 'glueck')) return save;
  const s = useItem(save, 'glueck'), i = ITEMS.find(x => x.id === prize.item);
  if (i && stockOf(s, i.id) < ITEM_MAX) return { ...s, items: { ...s.items, [i.id]: stockOf(s, i.id) + 1 } };
  return { ...s, coins: s.coins + (i ? i.price : prize.coins) };
}
export function useItem(save, id) {
  return stockOf(save, id) ? { ...save, items: { ...save.items, [id]: stockOf(save, id) - 1 } } : save;
}

export const levelOf = (save, hero) => save.levels[hero] ?? 1;
/** Preis der nächsten Stufe, null bei der höchsten. */
export const levelPrice = (save, hero) => { const p = LEVELS[levelOf(save, hero) - 1]; return p === undefined ? null : costOf(save, p); };

export function levelUp(save, hero) {
  const price = levelPrice(save, hero);
  if (price === null || !save.heroes.includes(hero) || save.coins < price) return save;
  return { ...save, coins: save.coins - price, levels: { ...save.levels, [hero]: levelOf(save, hero) + 1 } };
}

export const outfitOf = (save, hero) => save.outfits[hero] ?? {};

/** Gekauftes Kleidungsstück anlegen; id null legt den Bereich wieder ab. */
export function putOn(save, hero, slot, id) {
  if (!save.heroes.includes(hero) || (id !== null && (!save.wear.includes(id) || wearOf(id)?.slot !== slot))) return save;
  const { [slot]: _, ...rest } = outfitOf(save, hero);
  return { ...save, outfits: { ...save.outfits, [hero]: id === null ? rest : { ...rest, [slot]: id } } };
}

/** Kaufen und gleich anziehen. Danach passt es allen Figuren. */
export function buyWear(save, hero, id) {
  const w = wearOf(id);
  if (!w || save.wear.includes(id) || !save.heroes.includes(hero) || save.coins < costOf(save, w.price)) return save;
  return putOn({ ...save, coins: save.coins - costOf(save, w.price), wear: [...save.wear, id] }, hero, w.slot, id);
}

/** Was etwas wirklich kostet: im Entwickler-Modus nichts. */
export const costOf = (save, price) => save.free ? 0 : price;

/** Entwickler-Modus: alles, was man freischalten kann, und jeder Kauf ist gratis. Neue Inhalte aus den Listen sind automatisch dabei. */
export function unlockAll(save) {
  return { ...save, free: true, owned: BOARDS.map(b => b.id), heroes: HEROES.map(h => h.id), maps: MAPS.map(m => m.id), wear: WEAR.map(w => w.id), tricks: TRICKS.map(t => t.id), pets: PETS.map(p => p.id) };
}
