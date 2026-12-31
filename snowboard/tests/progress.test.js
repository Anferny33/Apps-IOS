import test from 'node:test';
import assert from 'node:assert/strict';
import { POWERS } from '../js/game.js';
import { BOARDS, loadSave, writeSave, missionProgress, missionText, finishRun, buyBoard, selectBoard, HEROES, buyHero, selectHero, unlockAll, TEST_KEY, buyMap, selectMap } from '../js/progress.js';
import { MAPS } from '../js/maps.js';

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
  assert.match(missionText(m), /Ente/);
  assert.equal(missionProgress(m, { mounts: 5, ducks: 1 }).done, false);
  assert.equal(missionProgress(m, { mounts: 0, ducks: 2 }).done, true);
});

test('Figuren freischalten und auswählen', () => {
  const h = HEROES[1], s = loadSave(mem());
  assert.equal(HEROES.length, 6); assert.equal(HEROES[0].price, 0); assert.equal(s.hero, HEROES[0].id);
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
  for (const h of HEROES) assert.ok(POWERS[h.power] && h.name && h.perk && h.scarf.length === 2);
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
  assert.match(missionText(m), /Glider/);
  assert.equal(missionProgress(m, { mounts: 3, flights: 0 }).done, false);
  assert.equal(missionProgress(m, { flights: 1 }).done, true);
});

test('Maps lassen sich kaufen, wählen und bleiben gespeichert; alte Spielstände starten am Schneeberg', () => {
  const m = mem(), s = loadSave(m);
  assert.equal(MAPS.length, 4); assert.equal(MAPS[0].price, 0); assert.equal(s.map, 'berg'); assert.deepEqual(s.maps, ['berg']);
  const v = MAPS[1], b = buyMap({ ...s, coins: v.price + 3 }, v.id);
  assert.equal(b.coins, 3); assert.equal(b.map, v.id); assert.equal(buyMap(b, v.id), b, 'schon im Besitz'); assert.equal(buyMap(s, v.id), s, 'zu teuer');
  writeSave(m, b); assert.equal(loadSave(m).map, v.id);
  assert.equal(selectMap(s, v.id), s); assert.equal(selectMap(b, 'berg').map, 'berg');
  writeSave(m, { ...b, map: 'gibtsnicht', maps: ['gibtsnicht'] }); assert.equal(loadSave(m).map, 'berg');
  assert.deepEqual(unlockAll(s).maps, MAPS.map(x => x.id));
});
