// Figuren, Spielstand und Testmodus
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { HEROES, read, owns, pick, buy, book, hero } from '../js/heroes.js';
import { POWERS } from '../js/game.js';

const root = new URL('../', import.meta.url).pathname;

test('Sechs Figuren, jede mit eigener Superkraft, die erste ist frei', () => {
  assert.equal(HEROES.length, 6);
  assert.equal(new Set(HEROES.map(h => h.id)).size, 6);
  assert.deepEqual(HEROES.map(h => h.power).sort(), Object.keys(POWERS).sort());
  assert.equal(HEROES[0].price, 0);
  for (const h of HEROES.slice(1)) assert.ok(h.price > 0, h.id);
});

test('Zu jeder Figur gibt es Netz und Farbbild', () => {
  for (const h of HEROES) for (const f of ['js', 'webp']) assert.ok(existsSync(`${root}assets/${h.id}.${f}`), `${h.id}.${f}`);
});

test('Ein leerer oder kaputter Spielstand ergibt brauchbare Werte', () => {
  for (const raw of [null, undefined, 'Quatsch', 7, [], { coins: 'viele', best: -3, hero: 'gibtsnicht', heroes: 'alle', feel: 9 }]) {
    const s = read(raw);
    assert.equal(s.coins, 0); assert.equal(s.best, 0); assert.equal(s.hero, 'kind'); assert.deepEqual(s.heroes, ['kind']); assert.equal(s.feel, 1); assert.equal(s.test, false);
  }
});

test('Der Spielstand der vorigen Fassung bleibt gültig', () => {
  const s = read({ best: 1234, muted: true, feel: 2, turned: true, jumped: true, flipped: false });
  assert.equal(s.best, 1234); assert.equal(s.muted, true); assert.equal(s.feel, 2); assert.equal(s.turned, true); assert.equal(s.flipped, false); assert.equal(s.hero, 'kind');
});

test('Der Spielstand merkt sich, welche Reittiere man schon kennt', () => {
  assert.deepEqual(read(null).rides, []); assert.deepEqual(read({ rides: 'alle' }).rides, []);
  assert.deepEqual(read({ rides: ['glider', 'kuh', 'duck', 'duck'] }).rides, ['duck', 'glider']);
});

test('Eine Figur kostet Münzen und ist danach ausgewählt', () => {
  const poor = read({ coins: 499 }), rich = read({ coins: 520 });
  assert.equal(owns(rich, 'eis'), false);
  assert.equal(buy(poor, 'eis'), poor); // reicht nicht
  const s = buy(rich, 'eis');
  assert.equal(s.coins, 20); assert.equal(s.hero, 'eis'); assert.ok(owns(s, 'eis')); assert.equal(hero(s).power, 'eis');
  assert.equal(buy(s, 'eis').coins, 20); // nicht zweimal bezahlen
  assert.deepEqual(rich.heroes, ['kind'], 'alter Stand bleibt unverändert');
});

test('Gesperrte Figuren lassen sich ansehen, aber nicht auswählen', () => {
  const s = read({ coins: 0 });
  assert.equal(pick(s, 'astro').hero, 'kind');
  assert.equal(pick(read({ heroes: ['yeti'] }), 'yeti').hero, 'yeti');
});

test('Im Testmodus sind alle Figuren frei, ohne den echten Spielstand zu verändern', () => {
  const s = { ...read({ coins: 30, best: 500 }), test: true };
  for (const h of HEROES) assert.ok(owns(s, h.id), h.id);
  const t = pick(s, 'spreng'); assert.equal(hero(t).id, 'spreng');
  const { save, record } = book(t, { score: 9000, coins: 80 });
  assert.equal(save.best, 500, 'Rekord bleibt'); assert.equal(save.coins, 30, 'keine Münzen'); assert.equal(save.testBest, 9000); assert.equal(record, true);
  assert.equal(hero({ ...save, test: false }).id, 'kind', 'danach wieder die eigene Figur');
});

test('Nach dem Lauf werden Münzen und Rekord gutgeschrieben', () => {
  const a = book(read({ coins: 10, best: 700 }), { score: 650, coins: 25 });
  assert.equal(a.save.coins, 35); assert.equal(a.save.best, 700); assert.equal(a.record, false);
  const b = book(a.save, { score: 701, coins: 0 });
  assert.equal(b.save.best, 701); assert.equal(b.record, true);
});

test('Ein Zwischenstand beim Schließen der Seite verliert und verdoppelt nichts', () => {
  let s = read({ coins: 480, best: 100 }), paid = 0;
  for (const [score, coins] of [[907, 40], [907, 40], [1500, 55]]) { s = book(s, { score, coins: coins - paid }).save; paid = coins; }
  assert.equal(s.coins, 535); assert.equal(s.best, 1500);
});
