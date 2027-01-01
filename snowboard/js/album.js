// Sammelalbum: Sticker für besiegte Gegner, Abenteuer, geheime Orte, gestandene Tricks und Edelsteine. Eine volle Seite bringt eine Belohnung.
import { GANG_NAMES } from './gang.js';
import { RAUPE_NAMES } from './raupe.js';
import { STURM_NAMES } from './sturm.js';
import { SECRETS } from './secrets.js';
import { TRICKS } from './tricks.js';
import { GEMS } from './gems.js';
import { MAPS, mapOf } from './maps.js';
import { ORT, PLACES } from './ort.js';

const maps = MAPS.map(m => m.id), on = id => `Map ${mapOf(id).name}`, each = (kind, names, how) => maps.map(m => ({ id: `${kind}-${m}`, name: typeof names === 'string' ? names : names[m], how: `${how} (${on(m)})`, art: `${kind}-${m}` }));
/** art: Bild in album.webp; Tricks malt die eigene Figur. */
export const PAGES = [
  { id: 'gegner', name: 'Gegner', wear: 'hat-pirat', coins: 100, items: [...each('gang', GANG_NAMES, 'Triff die Gang dreimal'), { id: 'ufo', name: 'Ufo', how: 'Weich den Ringen vom Ufo aus', art: 'ufo' }, ...each('raupe', RAUPE_NAMES, 'Drück den Notausknopf')] },
  { id: 'abenteuer', name: 'Abenteuer', wear: 'hat-flieger', coins: 100, items: [...each('sturm', STURM_NAMES, 'Spring im richtigen Moment aus dem Wirbel'), ...each('gondel', 'Gondel-Akrobat', 'Schwing an allen drei Gondeln'), ...each('ballon', 'Ballon-Hüpfer', 'Hüpf über alle fünf Ballons')] },
  { id: 'reisen', name: 'Reisen', wear: 'hat-wal', coins: 150, items: [{ id: 'surf', name: 'Lawinen-Surfer', how: 'Spring auf die Lawine, wenn sie ganz dicht ist', art: 'surf' }, { id: 'katze', name: 'Riesenkatze', how: `Schweb, wenn die Katze an der Kugel rüttelt (${on('globus')})`, art: 'katze' }, { id: 'wal', name: 'Riesenwal', how: `Lass dich vom Wal verschlucken (${on('gipfel')})`, art: 'wal' }, ...maps.map(m => ({ id: `pizza-${m}`, name: `Pizza: ${mapOf(m).name}`, how: `Beliefere alle vier Hütten (${on(m)})`, art: `pizza-${m}` })), ...maps.map(m => ({ id: `portal-${m}`, name: `Portal: ${mapOf(m).name}`, how: `Spring auf einer anderen Map durch ein Portal zu: ${mapOf(m).name}`, art: `portal-${m}` }))] },
  { id: 'kraft', name: 'Kraftorte', wear: null, coins: 200, items: Object.entries(PLACES).map(([id, p]) => ({ id: `kraft-${id}`, place: id, name: p.name, how: `Löse den Kraftort mit ${ORT.need} verschiedenen Figuren`, art: `kraft-${id}` })) },
  { id: 'orte', name: 'Orte', wear: null, coins: 250, items: Object.entries(SECRETS).map(([m, s]) => ({ id: `ort-${m}`, name: s.name, how: `Finde den geheimen Ort (${on(m)})`, art: `ort-${m}` })) },
  { id: 'tricks', name: 'Tricks', wear: 'hat-champion', coins: 100, items: TRICKS.map(t => ({ id: `trick-${t.id}`, name: t.name, how: `${t.how} und landen`, trick: t })) },
  { id: 'steine', name: 'Steine', wear: 'hat-juwelen', coins: 100, items: GEMS.map((g, i) => ({ id: `gem-${i}`, name: g.name, how: `Sammle einen ${g.name} (${g.value} Münzen wert)`, art: `gem-${i}` })) },
];
export const STICKERS = PAGES.flatMap(p => p.items);
export const stickerOf = id => STICKERS.find(s => s.id === id);
export const pageOf = id => PAGES.find(p => p.id === id);

/** Welcher Sticker zu einem Spielereignis gehört, sonst null. Tricks und Orte merkt sich der Spielstand an anderer Stelle. */
export const stickerFor = (e, map) => ({ gangBust: `gang-${map}`, raupeBust: `raupe-${map}`, ufoDown: 'ufo', sturmOut: `sturm-${map}`, gondelDone: `gondel-${map}`, ballonDone: `ballon-${map}`, gem: `gem-${e.gem}`, surfDone: 'surf', walOut: 'wal', landen: 'katze', pizzaDone: e.fed === e.of ? `pizza-${map}` : null, portalIn: `portal-${e.to}` })[e.type] ?? null;

/** Wie oft man einen Sticker schon hat. */
export const countOf = (save, id) => id.startsWith('kraft-') ? +((save.kraft[id.slice(6)] ?? []).length >= ORT.need) : id.startsWith('ort-') ? +save.secrets.includes(id.slice(4)) : id.startsWith('trick-') ? +save.landed.includes(id.slice(6)) : save.album[id] ?? 0;
export const foundOn = (save, page) => page.items.filter(s => countOf(save, s.id)).length;
export const foundAll = save => STICKERS.filter(s => countOf(save, s.id)).length;

/** Kraftort: wie viele Figuren ihn schon gelöst haben, und eine weitere eintragen. */
export const partOf = (save, place) => ({ have: Math.min(ORT.need, (save.kraft[place] ?? []).length), of: ORT.need });
export const solveOrt = (save, place, hero) => { const list = save.kraft[place] ?? []; return list.includes(hero) ? save : { ...save, kraft: { ...save.kraft, [place]: [...list, hero] } }; };

/** Sticker einkleben; `fresh`, wenn er neu ist. */
export function stick(save, id) {
  if (!stickerOf(id) || id.startsWith('ort-') || id.startsWith('kraft-') || id.startsWith('trick-')) return { save, fresh: false };
  const n = save.album[id] ?? 0; return { save: { ...save, album: { ...save.album, [id]: Math.min(9999, n + 1) } }, fresh: !n };
}

/** Volle Seiten, deren Belohnung noch aussteht, auszahlen. */
export function reward(save) {
  const full = PAGES.filter(p => !save.pages.includes(p.id) && foundOn(save, p) === p.items.length); if (!full.length) return { save, full };
  return { full, save: { ...save, pages: [...save.pages, ...full.map(p => p.id)], coins: save.coins + full.reduce((n, p) => n + p.coins, 0), wear: [...new Set([...save.wear, ...full.map(p => p.wear).filter(Boolean)])] } };
}
