import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {filterAvatars, mixed, PICTURE_SIZES} from '../src/lib/browse.ts';
import {cast, packsForSets, personOf} from '../src/lib/sets.ts';
import {decodeAvatars, encodeAvatars} from '../src/lib/share.ts';

const catalog = JSON.parse(fs.readFileSync('public/data/catalog.json', 'utf8'));
const entries = JSON.parse(fs.readFileSync('public/data/search.json', 'utf8'));
const packs = new Map(catalog.packs.map(p => [p.id, p]));
const byPack = Map.groupBy(entries, x => x.pack);

test('the mixed order shows every avatar once, one pack after the other, and stays the same', () => {
  const list = mixed(entries, 'a');
  assert.equal(new Set(list.map(x => x.id)).size, entries.length);
  assert.deepEqual(list, mixed(entries, 'a'));
  assert.notDeepEqual(list.slice(0, 60), mixed(entries, 'b').slice(0, 60));
  assert.equal(new Set(list.slice(0, catalog.packCount).map(x => x.pack)).size, catalog.packCount);
});

test('avatar filters work together and agree with the catalog', () => {
  assert.equal(filterAvatars(entries, packs, {}).length, catalog.imageCount);
  assert.equal(filterAvatars(entries, packs, {animated: true}).length, catalog.animatedCount);
  const netflix = filterAvatars(entries, packs, {platforms: ['Netflix'], category: 'Anime'});
  assert.equal(netflix.length, catalog.packs.filter(p => p.platform === 'Netflix' && p.universe === 'Anime').reduce((n, p) => n + p.count, 0));
  let last = Infinity;
  for (const [value] of PICTURE_SIZES) {
    const n = filterAvatars(entries, packs, {px: Number(value)}).length;
    assert.ok(n > 0 && n < last, `${value}: ${n}`);
    last = n;
  }
});

test('picture sizes in the search data are the real ones', () => {
  const px = new Map(entries.map(x => [x.id, x.px]));
  for (const p of catalog.packs) for (const a of JSON.parse(fs.readFileSync(`public/data/packs/${p.id}.json`, 'utf8')).images) assert.equal(px.get(a.id), Math.min(a.width, a.height), a.name);
});

test('a character is recognised with any pose, season or number', () => {
  assert.equal(personOf('S5 Amanda'), 'amanda');
  assert.equal(personOf('Amerie S3'), 'amerie');
  assert.equal(personOf('Luffy - Portrait'), 'luffy');
  assert.equal(personOf('Asa 2'), 'asa');
  assert.equal(personOf('Claire - Key Visual 1'), 'claire');
});

test('a set for the house has one show and a different character for everybody', () => {
  for (const people of [2, 3, 4, 5]) {
    const usable = packsForSets(catalog.packs, byPack, people);
    assert.ok(usable.length > 200, `${people}: ${usable.length}`);
    for (const p of usable) {
      const list = cast(byPack.get(p.id)).slice(0, people);
      assert.equal(list.length, people, p.title);
      const people_ = list.map(x => personOf(x.name));
      for (const [i, a] of people_.entries()) for (const b of people_.slice(i + 1)) assert.ok(a !== b && !a.startsWith(b + ' ') && !b.startsWith(a + ' '), `${p.title}: ${a} / ${b}`);
    }
  }
});

test('a shared pack arrives with the same avatars in the same order, also a full one', () => {
  const pick = n => mixed(entries, 'share').slice(0, n).map(x => x.id);
  for (const n of [1, 5, 150]) assert.deepEqual(decodeAvatars(encodeAvatars(pick(n))), pick(n));
  assert.ok(encodeAvatars(pick(150)).length < 1600);
  const known = new Set(entries.map(x => x.id));
  for (const id of known) assert.deepEqual(decodeAvatars(encodeAvatars([id])), [id]);
  for (const bad of ['', '...', '<script>', '0.0.0', 'zzzzzzzzzzzzzzz']) assert.deepEqual(decodeAvatars(bad).filter(id => known.has(id)), [], bad);
  assert.ok(decodeAvatars(encodeAvatars(entries.map(x => x.id))).length <= 150);
});

test('the guide names the pictures that are too large for GetAvatar', async () => {
  const {GETAVATAR} = await import('../src/content/getavatar.ts');
  const large = catalog.packs.flatMap(p => JSON.parse(fs.readFileSync(`public/data/packs/${p.id}.json`, 'utf8')).images.filter(a => a.bytes > GETAVATAR.limit).map(a => ({title: p.title, animated: a.animated})));
  assert.equal(large.length, GETAVATAR.tooLarge);
  assert.deepEqual([...new Set(large.map(x => x.title))].sort(), [...GETAVATAR.tooLargeIn].sort());
  assert.ok(large.every(x => x.animated));
});
