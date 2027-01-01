// Figuren und Spielstand. Kein DOM; main.js speichert und zeigt an.
export const HEROES = [
  { id: 'kind', name: 'Rotmütze', price: 0, power: 'rakete', perk: 'Volles Tempo, saugt Münzen an und rammt Felsen', scarf: ['#c9284d', '#fff4e4'], board: ['#d5264b', '#8f1435', '#fff1dc'] },
  { id: 'eis', name: 'Eisprinzessin', price: 500, power: 'eis', perk: 'Abgründe frieren zu, die Lawine wird langsam', scarf: ['#8a63c9', '#dff8ff'], board: ['#38b6c6', '#6a43b5', '#eafcff'] },
  { id: 'yeti', name: 'Yeti-Kind', price: 900, power: 'bruell', perk: 'Wirft die Lawine weit zurück und sprengt Felsen', scarf: ['#f07f1f', '#ffe9a8'], board: ['#4fae2c', '#2f6fb0', '#fff3c4'], size: 1.66 },
  { id: 'oma', name: 'Erfinder-Oma', price: 1300, power: 'schirm', perk: 'Schwebt über alles hinweg und saugt Münzen an', scarf: ['#e0a526', '#2f8f8b'], board: ['#a5672f', '#5b3420', '#f0c24a'] },
  { id: 'spreng', name: 'Sprengmeister', price: 1500, power: 'werfer', perk: 'Sprengt Felsen aus dem Weg und die Lawine zurück', scarf: ['#2f6fb8', '#ffe9a8'], board: ['#f2b21c', '#2b2b33', '#fff3c4'], size: 1.86 },
  { id: 'astro', name: 'Astronaut', price: 1700, power: 'mond', perk: 'Riesige Sprünge, die Landung sprengt Felsen', scarf: ['#f2762e', '#ffffff'], board: ['#f4f6fb', '#2f6fc4', '#f2762e'] },
];
/** Reittiere, deren Hinweise schon bekannt sind, merkt sich der Spielstand. */
export const RIDES = ['duck', 'yeti', 'snowmobile', 'glider'];
const byId = id => HEROES.find(h => h.id === id), count = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

/** Gespeicherten Stand prüfen; alles Unbrauchbare fällt auf den Anfangswert zurück. */
export function read(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, has = Array.isArray(r.heroes) ? r.heroes : [], heroes = HEROES.filter((h, i) => !i || has.includes(h.id)).map(h => h.id);
  return {
    best: count(r.best), testBest: count(r.testBest), coins: count(r.coins), muted: r.muted === true, feel: [0, 1, 2].includes(r.feel) ? r.feel : 1,
    turned: r.turned === true, jumped: r.jumped === true, flipped: r.flipped === true, powered: r.powered === true, rides: RIDES.filter(k => Array.isArray(r.rides) && r.rides.includes(k)),
    heroes, hero: heroes.includes(r.hero) ? r.hero : heroes[0], test: r.test === true, testHero: byId(r.testHero) ? r.testHero : HEROES[0].id,
  };
}

/** Im Testmodus sind alle Figuren frei. */
export const owns = (save, id) => save.test || save.heroes.includes(id);
/** Die gewählte Figur; der Testmodus merkt sich seine eigene. */
export const hero = save => byId(save.test ? save.testHero : save.hero);
export const pick = (save, id) => !byId(id) || !owns(save, id) ? save : { ...save, [save.test ? 'testHero' : 'hero']: id };
export function buy(save, id) {
  const h = byId(id);
  return !h || owns(save, id) || save.coins < h.price ? save : { ...save, coins: save.coins - h.price, heroes: [...save.heroes, id], hero: id };
}
/** Lauf gutschreiben. Testläufe zählen weder für Münzen noch für den echten Rekord. */
export function book(save, { score, coins }) {
  const key = save.test ? 'testBest' : 'best', record = score > save[key];
  return { record, save: { ...save, [key]: Math.max(save[key], score), coins: save.coins + (save.test ? 0 : coins) } };
}
