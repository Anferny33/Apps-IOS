import test from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS, loadSave, writeSave, missionProgress, missionText, finishRun, buyBoard, selectBoard } from '../js/progress.js';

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

test('Es gibt eine Aufgabe für Murmeltiere, und sie zählt nur Murmeltiere', () => {
  const m = { type: 'marmots', goal: 2 };
  assert.match(missionText(m), /Murmeltier/);
  assert.equal(missionProgress(m, { mounts: 5, marmots: 1 }).done, false);
  assert.equal(missionProgress(m, { mounts: 0, marmots: 2 }).done, true);
});
