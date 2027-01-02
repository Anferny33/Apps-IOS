import test from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, STICKERS, stickerFor, countOf, foundOn, foundAll, stick, reward, pageOf } from '../js/album.js';
import { ALBUM_ATLAS } from '../js/album-atlas.js';
import { WEAR, wearOf } from '../js/wear.js';
import { MAPS, MAP_TYPES, mapFolders, mapsIn } from '../js/maps.js';
import { GEMS } from '../js/gems.js';
import { loadSave, findSecret, buyWear, HEROES } from '../js/progress.js';

const store = raw => ({ getItem: () => JSON.stringify(raw), setItem() {} });
const defaults = () => loadSave({ getItem: () => null, setItem() {} });

test('Jeder Sticker ist einmalig, hat Namen, Hinweis und ein Bild', () => {
  assert.equal(new Set(STICKERS.map(s => s.id)).size, STICKERS.length);
  for (const s of STICKERS) { assert.ok(s.name && s.how && !/undefined/.test(s.name + s.how), s.id); assert.ok(s.trick || ALBUM_ATLAS[`al-${s.art}`], s.id); }
});

test('Jedes Ereignis führt auf jeder Map zu einem vorhandenen Sticker', () => {
  const ids = STICKERS.map(s => s.id);
  for (const { id } of MAPS) for (const type of ['gangBust', 'raupeBust', 'ufoDown', 'sturmOut', 'gondelDone']) assert.ok(ids.includes(stickerFor({ type }, id)), `${type} ${id}`);
  GEMS.forEach((_, gem) => assert.ok(ids.includes(stickerFor({ type: 'gem', gem }, 'berg')))); assert.equal(stickerFor({ type: 'coin' }, 'berg'), null);
  for (const { id } of MAPS) for (const e of [{ type: 'surfDone' }, { type: 'walOut' }, { type: 'pizzaDone', fed: 4, of: 4 }, { type: 'portalIn', to: id }]) assert.ok(ids.includes(stickerFor(e, id)), `${e.type} ${id}`);
  assert.equal(stickerFor({ type: 'pizzaDone', fed: 3, of: 4 }, 'berg'), null, 'nur mit allen vier Hütten');
});

test('Sticker zählen hoch, nur der erste ist neu, Unbekanntes wird ignoriert', () => {
  let r = stick(defaults(), 'gang-berg'); assert.equal(r.fresh, true); r = stick(r.save, 'gang-berg'); assert.equal(r.fresh, false); assert.equal(countOf(r.save, 'gang-berg'), 2);
  assert.equal(stick(r.save, 'quatsch').save, r.save); assert.equal(stick(r.save, 'gang-park').save, r.save); assert.deepEqual(defaults().album, {});
});

test('Gelandete Tricks und entdeckte Orte zählen sofort mit', () => {
  const s = { ...findSecret(defaults(), 'berg'), landed: ['grab'] }; assert.equal(countOf(s, 'ort-berg'), 1); assert.equal(countOf(s, 'trick-grab'), 1); assert.equal(foundAll(s), 2);
});

test('Eine volle Seite zahlt genau einmal Münzen und Mütze', () => {
  let s = defaults(); for (const i of pageOf('steine').items) { assert.equal(reward(s).full.length, 0); s = stick(s, i.id).save; }
  const r = reward(s); assert.deepEqual(r.full.map(p => p.id), ['steine']); assert.equal(r.save.coins, s.coins + 100); assert.ok(r.save.wear.includes('hat-juwelen')); assert.equal(reward(r.save).full.length, 0); assert.equal(reward(r.save).save, r.save);
});

test('Jede Album-Mütze gehört zu ihrer Seite und ist nicht zu kaufen', () => {
  for (const p of PAGES) if (p.wear) assert.equal(wearOf(p.wear).album, p.id);
  for (const w of WEAR.filter(x => x.album)) { assert.equal(pageOf(w.album).wear, w.id); assert.ok(!buyWear({ ...defaults(), coins: 1e9 }, HEROES[0].id, w.id).wear.includes(w.id)); }
});

test('Das Album übersteht Speichern, Lauf und kaputte Werte', () => {
  let s = loadSave(store({ ...defaults(), album: { 'gang-berg': 3, ufo: -2, 'gem-1': 'x', weg: 5 }, pages: ['steine', 'weg', 7], albumNew: true }));
  assert.deepEqual(s.album, { 'gang-berg': 3 }); assert.deepEqual(s.pages, ['steine']); assert.equal(s.albumNew, true); assert.equal(foundOn(s, pageOf('gegner')), 1);
  for (const album of [null, 5, 'x', []]) assert.deepEqual(loadSave(store({ ...defaults(), album, pages: album })).album, {});
  s = loadSave(store({ coins: 50 })); assert.deepEqual([s.album, s.pages, s.albumNew], [{}, [], false]);
});

test('Jede Map liegt in genau einem Ordner des Shops', () => {
  const all = mapFolders().flatMap(f => mapsIn(f.id)); assert.equal(all.length, MAPS.length); assert.equal(new Set(all).size, MAPS.length); for (const f of MAP_TYPES) assert.ok(f.name && f.perk);
});
