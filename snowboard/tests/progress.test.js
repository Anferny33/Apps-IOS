import test from 'node:test';
import assert from 'node:assert/strict';
import { POWERS } from '../js/game.js';
import { buyItem, useItem, redeem, stockOf, BOARDS, loadSave, writeSave, missionProgress, missionText, finishRun, buyBoard, selectBoard, HEROES, buyHero, selectHero, unlockAll, TEST_KEY, buyMap, selectMap, LEVELS, levelOf, levelPrice, levelUp, outfitOf, putOn, buyWear, buyTrick, findSecret, buyPet, selectPet, finishFree } from '../js/progress.js';
import { draw, ITEMS } from '../js/items.js';
import { PETS } from '../js/pets.js';
import { MAPS } from '../js/maps.js';
import { WEAR, SLOTS, wearOf } from '../js/wear.js';
import { SECRETS } from '../js/secrets.js';
import { TRICKS } from '../js/tricks.js';

const mem = (init = {}) => ({ d: { ...init }, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); } });
const stats = (o = {}) => ({ distance: 0, coins: 0, flips: 0, bestFlip: 0, grind: 0, mounts: 0, smashed: 0, gaps: 0, maxMult: 1, crashes: 0, cleanRun: 0, ...o });
const all = stats({ distance: 1e6, coins: 1e6, flips: 1e6, bestFlip: 99, grind: 1e6, mounts: 1e6, smashed: 1e6, gaps: 1e6, maxMult: 1e6, cleanRun: 1e6 });

test('Speichern und Laden', () => {
  const m = mem(), s = loadSave(m); s.coins = 77; writeSave(m, s);
  assert.equal(loadSave(m).coins, 77);
});

test('Defekter, fremder oder gesperrter Speicher ergibt Standardwerte', () => {
  const key = Object.keys((() => { const m = mem(); writeSave(m, loadSave(m)); return m.d; })())[0];
  const broken = { getItem() { throw new Error('gesperrt'); }, setItem() { throw new Error('gesperrt'); } };
  const cases = [mem({ [key]: '{kaputt' }), mem({ [key]: 'null' }), mem({ [key]: '[]' }), broken, null,
    mem({ [key]: JSON.stringify({ coins: 'x', best: -5, owned: 'nix', board: 'gibtsnicht', missions: [{ type: 'quatsch' }], level: null }) })];
  for (const c of cases) {
    const s = loadSave(c);
    assert.equal(s.coins, 0); assert.equal(s.best, 0); assert.equal(s.missions.length, 3);
    assert.equal(s.board, BOARDS[0].id); assert.deepEqual(s.owned, [BOARDS[0].id]);
    assert.doesNotThrow(() => writeSave(c, s));
  }
});

test('Immer drei verschiedene Aufgaben mit deutschem Text, auch nach vielen Läufen', () => {
  let s = loadSave(mem());
  for (let i = 0; i < 60; i++) {
    assert.equal(s.missions.length, 3);
    assert.equal(new Set(s.missions.map(m => m.type)).size, 3);
    for (const m of s.missions) { assert.ok(m.goal > 0); assert.match(missionText(m), /\d|ein|doppelt|dreifach/i); }
    s = finishRun(s, all, 10).save;
  }
});

test('Erledigte Aufgaben werden belohnt und ersetzt, offene bleiben', () => {
  const s = loadSave(mem()); s.missions = [{ type: 'distance', goal: 300 }, { type: 'flips', goal: 2 }, { type: 'coins', goal: 50 }];
  const r = finishRun(s, stats({ distance: 350, flips: 1, coins: 20 }), 900);
  assert.equal(r.completed.length, 1); assert.equal(r.completed[0].type, 'distance');
  assert.ok(r.earned > 0); assert.equal(r.save.coins, 20 + r.earned);
  assert.equal(r.save.level, s.level + 1);
  assert.ok(r.save.missions.some(m => m.type === 'flips' && m.goal === 2));
  assert.ok(!r.save.missions.some(m => m.type === 'distance' && m.goal === 300));
  assert.equal(s.coins, 0, 'Eingabe bleibt unverändert');
});

test('Fortschritt wird abgerundet und begrenzt', () => {
  const m = { type: 'distance', goal: 300 };
  assert.deepEqual(missionProgress(m, stats({ distance: 299.9 })), { value: 299, goal: 300, done: false });
  assert.deepEqual(missionProgress(m, stats({ distance: 812 })), { value: 300, goal: 300, done: true });
});

test('Der Rekord steigt nur', () => {
  let r = finishRun(loadSave(mem()), stats(), 500); assert.ok(r.newBest); assert.equal(r.save.best, 500);
  r = finishRun(r.save, stats(), 400); assert.ok(!r.newBest); assert.equal(r.save.best, 500);
});

test('Boards kaufen und auswählen', () => {
  const b = BOARDS[1], s = loadSave(mem());
  assert.equal(buyBoard(s, b.id), s, 'zu wenig Münzen');
  assert.equal(selectBoard(s, b.id), s, 'nicht im Besitz');
  s.coins = b.price + 5;
  const t = buyBoard(s, b.id);
  assert.equal(t.coins, 5); assert.equal(t.board, b.id); assert.ok(t.owned.includes(b.id));
  assert.equal(buyBoard(t, b.id).coins, 5, 'kein Doppelkauf');
  assert.equal(selectBoard(t, BOARDS[0].id).board, BOARDS[0].id);
});

test('Keine Aufgabe verlangt mehr als einen doppelten Backflip, auch nicht aus alten Speicherständen', () => {
  const m = mem(), s = loadSave(m);
  s.missions[0] = { type: 'bestFlip', goal: 3 };
  s.missions[1] = { type: 'distance', goal: 300 }; s.missions[2] = { type: 'coins', goal: 25 };
  writeSave(m, s);
  assert.equal(loadSave(m).missions[0].goal, 2);
  let t = loadSave(mem());
  for (let i = 0; i < 60; i++) {
    for (const x of t.missions) if (x.type === 'bestFlip') assert.ok(x.goal <= 2);
    t = finishRun(t, all, 10).save;
  }
});

test('Es gibt eine Aufgabe für Enten, und sie zählt nur Enten', () => {
  const m = { type: 'ducks', goal: 2 };
  assert.match(missionText(m), /kleinen Tier/);
  assert.equal(missionProgress(m, { mounts: 5, ducks: 1 }).done, false);
  assert.equal(missionProgress(m, { mounts: 0, ducks: 2 }).done, true);
});

test('Figuren freischalten und auswählen', () => {
  const h = HEROES[1], s = loadSave(mem());
  assert.equal(HEROES.filter(h => !h.secret).length, 7); assert.equal(HEROES[0].price, 0); assert.equal(s.hero, HEROES[0].id);
  assert.equal(buyHero(s, h.id), s, 'zu teuer');
  const rich = { ...s, coins: h.price + 5 }, b = buyHero(rich, h.id);
  assert.equal(b.coins, 5); assert.equal(b.hero, h.id); assert.deepEqual(b.heroes, [HEROES[0].id, h.id]);
  assert.equal(buyHero({ ...b, coins: 9999 }, h.id).coins, 9999, 'nicht doppelt bezahlen');
  assert.equal(selectHero(b, HEROES[0].id).hero, HEROES[0].id);
  assert.equal(selectHero(s, HEROES[2].id), s, 'nicht im Besitz');
  const m = mem(); writeSave(m, b); assert.deepEqual(loadSave(m), b);
});

test('Ein Spielstand ohne Figuren bleibt erhalten und startet mit der ersten', () => {
  const m = mem(), s = loadSave(m); s.coins = 321; s.best = 9; delete s.hero; delete s.heroes; delete s.powerSeen; writeSave(m, s);
  const l = loadSave(m);
  assert.equal(l.coins, 321); assert.equal(l.best, 9); assert.equal(l.hero, HEROES[0].id); assert.deepEqual(l.heroes, [HEROES[0].id]);
  writeSave(m, { ...l, hero: 'gibtsnicht', heroes: 'nix' });
  assert.equal(loadSave(m).hero, HEROES[0].id);
});

test('Jede Figur hat eine Superkraft, die das Spiel kennt', () => {
  assert.equal(new Set(HEROES.map(h => h.power)).size, HEROES.length);
  for (const h of HEROES) assert.ok(POWERS[h.power] && h.name && h.perk);
  assert.match(missionText({ type: 'powers', goal: 2 }), /Superkraft/);
});

test('Testmodus: alles frei, der echte Spielstand bleibt unberührt', () => {
  const m = mem(), real = { ...loadSave(m), coins: 77 }; writeSave(m, real);
  const t = unlockAll(loadSave(m, TEST_KEY));
  assert.deepEqual(t.heroes, HEROES.map(h => h.id)); assert.deepEqual(t.owned, BOARDS.map(b => b.id));
  for (const h of HEROES) assert.equal(selectHero(t, h.id).hero, h.id);
  writeSave(m, { ...selectHero(t, HEROES[2].id), coins: 5000, best: 99999 }, TEST_KEY);
  assert.deepEqual(loadSave(m), real);
  assert.equal(loadSave(m, TEST_KEY).hero, HEROES[2].id, 'Auswahl im Testmodus bleibt gemerkt');
});

test('Eine alte Murmeltier-Aufgabe wird zur Enten-Aufgabe', () => {
  const store = { getItem: () => JSON.stringify({ coins: 7, missions: [{ type: 'marmots', goal: 2 }, { type: 'coins', goal: 45 }, { type: 'flips', goal: 3 }] }) };
  assert.deepEqual(loadSave(store).missions, [{ type: 'ducks', goal: 2 }, { type: 'coins', goal: 45 }, { type: 'flips', goal: 3 }]);
});

test('Es gibt eine Aufgabe für den Glider', () => {
  const m = { type: 'flights', goal: 1 };
  assert.match(missionText(m), /Flieger/);
  assert.equal(missionProgress(m, { mounts: 3, flights: 0 }).done, false);
  assert.equal(missionProgress(m, { flights: 1 }).done, true);
});

test('Maps lassen sich kaufen, wählen und bleiben gespeichert; alte Spielstände starten am Schneeberg', () => {
  const m = mem(), s = loadSave(m);
  assert.equal(MAPS.length, 7); assert.equal(MAPS[0].price, 0); assert.equal(s.map, 'berg'); assert.deepEqual(s.maps, ['berg']);
  const v = MAPS[1], b = buyMap({ ...s, coins: v.price + 3 }, v.id);
  assert.equal(b.coins, 3); assert.equal(b.map, v.id); assert.equal(buyMap(b, v.id), b, 'schon im Besitz'); assert.equal(buyMap(s, v.id), s, 'zu teuer');
  writeSave(m, b); assert.equal(loadSave(m).map, v.id);
  assert.equal(selectMap(s, v.id), s); assert.equal(selectMap(b, 'berg').map, 'berg');
  writeSave(m, { ...b, map: 'gibtsnicht', maps: ['gibtsnicht'] }); assert.equal(loadSave(m).map, 'berg');
  assert.deepEqual(unlockAll(s).maps, MAPS.map(x => x.id));
});

test('Figuren aufleveln: kostet Münzen, gilt je Figur und endet bei Stufe 5', () => {
  let s = { ...loadSave(mem()), coins: 2000 }; const id = HEROES[0].id;
  assert.equal(levelOf(s, id), 1);
  for (const price of LEVELS) { const next = levelUp(s, id); assert.equal(s.coins - next.coins, price); s = next; }
  assert.equal(levelOf(s, id), 5); assert.equal(levelPrice(s, id), null); assert.equal(levelUp(s, id), s);
  assert.equal(levelUp(s, HEROES[1].id), s, 'nur eigene Figuren');
  const poor = { ...loadSave(mem()), coins: 99 }; assert.equal(levelUp(poor, id), poor);
  const m = mem(); writeSave(m, s); assert.equal(levelOf(loadSave(m), id), 5);
  writeSave(m, { ...s, levels: { [id]: 99, fremd: 3 } }); assert.deepEqual(loadSave(m).levels, { [id]: 5 });
});

test('Kleidung: kaufen, anlegen, ablegen; jede Figur merkt sich ihr Outfit', () => {
  const [a, b] = HEROES.map(h => h.id), hat = WEAR.find(w => w.slot === 'hat'), hat2 = WEAR.filter(w => w.slot === 'hat')[1], scarf = WEAR.find(w => w.slot === 'scarf');
  let s = { ...loadSave(mem()), coins: 1000, heroes: [a, b] };
  s = buyWear(s, a, hat.id); assert.equal(s.coins, 1000 - hat.price); assert.deepEqual(outfitOf(s, a), { hat: hat.id }); assert.deepEqual(outfitOf(s, b), {});
  assert.equal(buyWear(s, a, hat.id), s, 'nicht doppelt kaufen');
  s = putOn(s, b, 'hat', hat.id); s = buyWear(s, b, scarf.id); assert.deepEqual(outfitOf(s, b), { hat: hat.id, scarf: scarf.id });
  assert.equal(putOn(s, a, 'hat', hat2.id), s, 'nur Gekauftes'); assert.equal(putOn(s, a, 'scarf', hat.id), s, 'nur im passenden Bereich');
  const m = mem(); writeSave(m, s); assert.deepEqual(loadSave(m).outfits, s.outfits);
  s = putOn(s, a, 'hat', null); assert.deepEqual(outfitOf(s, a), {}); assert.deepEqual(s.wear.length, 2);
  writeSave(m, { ...s, wear: ['quatsch'], outfits: { [a]: { hat: hat.id } } }); assert.deepEqual([loadSave(m).wear, loadSave(m).outfits], [[], {}]);
  const poor = { ...loadSave(mem()), coins: 1 }; assert.equal(buyWear(poor, a, hat.id), poor);
});

test('Vier Bereiche mit je acht Teilen, bezahlbar und eindeutig', () => {
  for (const { id } of SLOTS) assert.equal(WEAR.filter(w => w.slot === id && !w.found && !w.album).length, 8);
  assert.equal(new Set(WEAR.map(w => w.id)).size, WEAR.length);
  for (const w of WEAR.filter(x => !x.found && !x.album)) assert.ok(w.price >= 40 && w.price <= 250, w.id);
});

test('Tricks kaufen; sie bleiben gespeichert, Unbekanntes fliegt raus', () => {
  const t = TRICKS[0]; let s = { ...loadSave(mem()), coins: t.price + 7 }; const m = mem();
  s = buyTrick(s, t.id); assert.deepEqual([s.coins, s.tricks], [7, [t.id]]); assert.equal(buyTrick(s, t.id), s); assert.equal(buyTrick(s, TRICKS[1].id), s);
  writeSave(m, { ...s, tricks: [t.id, 'quatsch'], landed: [t.id, 5] }); assert.deepEqual([loadSave(m).tricks, loadSave(m).landed], [[t.id], [t.id]]);
  assert.deepEqual(unlockAll(s).tricks.length, TRICKS.length); assert.equal(new Set(TRICKS.map(x => `${x.dir}${x.twice ? 2 : 1}`)).size, TRICKS.length);
  const big = TRICKS.find(x => x.twice === t.id), rich = { ...loadSave(mem()), coins: 5000 }; assert.equal(buyTrick(rich, big.id), rich, 'erst der einfache Trick'); assert.ok(buyTrick(buyTrick(rich, t.id), big.id).tricks.includes(big.id)); for (const x of TRICKS) if (x.twice) { const one = TRICKS.find(y => y.id === x.twice); assert.ok(one.dir === x.dir && x.points > one.points && x.price > one.price); }
});

test('Geheime Orte: beim ersten Mal ein Kleidungsstück, das man nicht kaufen kann', () => {
  for (const [kind, { wear }] of Object.entries(SECRETS)) {
    assert.ok(MAPS.some(m => m.id === kind && m.course.secret === kind)); assert.equal(wearOf(wear).found, kind);
    let s = { ...loadSave(mem()), coins: 1e9 }; assert.equal(buyWear(s, HEROES[0].id, wear), s);
    s = findSecret(s, kind); assert.deepEqual([s.secrets, s.wear], [[kind], [wear]]); assert.equal(findSecret(s, kind), s);
    const m = mem(); writeSave(m, s); assert.deepEqual([loadSave(m).secrets, loadSave(m).wear], [[kind], [wear]]);
  }
});

test('Begleiter kaufen, mitnehmen, zu Hause lassen; sie bleiben gespeichert', () => {
  const m = mem(); let s = { ...loadSave(m), coins: 400 };
  assert.equal(s.pet, null); assert.equal(selectPet(s, 'eule'), s); assert.equal(buyPet(s, 'rentier'), s, 'zu teuer');
  s = buyPet(s, 'pinguin'); s = buyPet(s, 'eule'); assert.deepEqual([s.coins, s.pet, s.pets], [0, 'eule', ['pinguin', 'eule']]);
  s = selectPet(s, 'pinguin'); assert.equal(s.pet, 'pinguin'); writeSave(m, s); assert.deepEqual(loadSave(m), s);
  assert.equal(selectPet(s, 'pinguin').pet, null);
  writeSave(m, { ...s, pet: 'drache', pets: ['pinguin', 'katze'] }); assert.deepEqual([loadSave(m).pet, loadSave(m).pets], [null, ['pinguin']]);
  assert.equal(new Set(PETS.map(p => p.id)).size, PETS.length); assert.ok(unlockAll(s).pets.length === PETS.length);
});

test('Freeride: eigener Rekord nur auf Zeit, Aufgaben und normaler Rekord bleiben unberührt', () => {
  const m = mem(), s = { ...loadSave(m), best: 900, bestFree: 500 }; let r = finishFree(s, stats({ distance: 5000, coins: 12, flips: 40 }), 800, true);
  assert.ok(r.newBest); assert.deepEqual([r.save.bestFree, r.save.best, r.save.coins, r.save.missions, r.save.level], [800, 900, s.coins + 12, s.missions, s.level]);
  writeSave(m, r.save); assert.equal(loadSave(m).bestFree, 800);
  r = finishFree(s, stats({ coins: 5 }), 9999, false); assert.ok(!r.newBest && r.save.bestFree === 500);
});

test('Items: kaufen auf Vorrat, begrenzt, verbrauchen und sicher speichern', () => {
  const m = mem(); let s = { ...loadSave(m), coins: 1000 };
  assert.equal(stockOf(s, 'rettung'), 0); s = buyItem(buyItem(s, 'rettung'), 'rettung'); assert.equal(stockOf(s, 'rettung'), 2); assert.equal(s.coins, 920);
  writeSave(m, s); assert.equal(stockOf(loadSave(m), 'rettung'), 2); s = useItem(s, 'rettung'); assert.equal(stockOf(s, 'rettung'), 1);
  for (let i = 0; i < 20; i++) s = buyItem(s, 'magnet'); assert.equal(stockOf(s, 'magnet'), 9);
  assert.equal(buyItem({ ...s, coins: 5 }, 'startrakete').coins, 5); assert.equal(useItem(s, 'startrakete'), s); assert.equal(buyItem(s, 'gibtsnicht'), s);
});

test('Glücksticket: bringt im Schnitt etwas mehr als es kostet, wird verbraucht und verfällt nie', () => {
  let sum = 0, seed = 1; const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 20000; i++) { const p = draw(dice); assert.ok(p.item !== 'glueck'); sum += p.coins ?? ITEMS.find(x => x.id === p.item).price; }
  assert.ok(sum / 20000 > 30 && sum / 20000 < 45, `${sum / 20000}`);
  const s = { ...loadSave(mem()), coins: 100, items: { glueck: 1, helm: 9 } };
  assert.deepEqual([redeem(s, { coins: 35 }).coins, redeem(s, { coins: 35 }).items.glueck], [135, 0]);
  assert.equal(redeem(s, { item: 'pfeife' }).items.pfeife, 1); assert.equal(redeem(s, { item: 'helm' }).coins, 135); assert.equal(redeem({ ...s, items: {} }, { coins: 35 }).coins, 100);
});

test('Entwickler-Modus: Items und Stufen kosten nichts, im echten Spielstand schon', () => {
  const m = mem(), t = unlockAll(loadSave(m, TEST_KEY)), real = loadSave(m); assert.equal(t.coins, 0);
  for (const i of ITEMS) { const s = buyItem(t, i.id); assert.equal(stockOf(s, i.id), 1, i.id); assert.equal(s.coins, 0); assert.equal(buyItem(real, i.id), real); }
  for (const h of HEROES) { let s = t; while (levelPrice(s, h.id) !== null) { assert.equal(levelPrice(s, h.id), 0); s = levelUp(s, h.id); } assert.ok(levelOf(s, h.id) > 1); assert.equal(s.coins, 0); }
  assert.equal(levelUp(real, HEROES[0].id), real); writeSave(m, t, TEST_KEY); assert.ok(!loadSave(m).free && !loadSave(m, TEST_KEY).free, 'gilt nur, solange der Modus an ist');
});
