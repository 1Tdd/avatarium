import test from 'node:test';
import assert from 'node:assert/strict';
import {allEntries, allImages, catalogOn, detailOn, entriesOn, hasBackgrounds, packOn, sameAvatar} from '../src/lib/background.ts';
import {mixed} from '../src/lib/browse.ts';

const image = (id, more = {}) => ({id, name: `Avatar ${id}`, path: `Show/${id}.png`, bytes: 10, width: 540, height: 540, animated: false, provisional: false, ...more});
const light = [image('1', {dark: '11'}), image('2', {dark: '12'})];
const dark = [image('11', {base: '1'}), image('12', {base: '2'})];
const pack = {
  id: 'show', title: 'Show', folder: 'Show', folderId: 5, platform: 'X', universe: 'Y', franchises: [], count: 2, animated: 0, bytes: 20, added: '2027-01-02',
  manifest: 'pack - Show.json', manifestId: 6, manifestBytes: 3, preview: light,
  dark: {folder: 'Show (Dark)', folderId: 7, bytes: 22, manifest: 'pack - Show (Dark).json', manifestId: 8, manifestBytes: 4, preview: dark},
};
const plain = {...pack, id: 'plain', dark: undefined};

test('the chosen background changes the folder, the manifest and the pictures together', () => {
  const on = packOn(pack, 'dark');
  assert.deepEqual([on.folder, on.folderId, on.manifest, on.manifestId, on.bytes, on.preview[0].id], ['Show (Dark)', 7, 'pack - Show (Dark).json', 8, 22, '11']);
  assert.deepEqual([on.id, on.title, on.count], ['show', 'Show', 2], 'it is still the same pack');
  assert.ok(on.dark, 'and it can be changed back');
  assert.equal(packOn(pack, 'colour'), pack);
  assert.equal(packOn(plain, 'dark'), plain, 'a pack with one background stays as it is');
});

test('a catalog without second backgrounds is left untouched', () => {
  const catalog = {packs: [plain]};
  assert.equal(catalogOn(catalog, 'dark'), catalog);
  assert.deepEqual(catalogOn({packs: [pack, plain]}, 'dark').packs.map(p => p.folderId), [7, 5]);
});

test('the pictures of a pack keep their order on both backgrounds', () => {
  const detail = {...pack, images: light, darkImages: dark};
  assert.deepEqual(detailOn(detail, 'dark').images.map(sameAvatar), detailOn(detail, 'colour').images.map(sameAvatar));
  assert.deepEqual(allImages(detail).map(x => x.id), ['1', '2', '11', '12'], 'an avatar saved earlier is found on either background');
  assert.deepEqual(allImages({...plain, images: light}).length, 2);
});

test('search entries follow the background without changing their number or their order', () => {
  const entries = [{pack: 'show', id: '1', name: 'A', animated: false, px: 540, dark: '11'}, {pack: 'plain', id: '3', name: 'B', animated: false, px: 540}, {pack: 'show', id: '2', name: 'C', animated: false, px: 540, dark: '12'}];
  const on = entriesOn(entries, 'dark');
  assert.deepEqual(on.map(x => x.id), ['11', '3', '12']);
  assert.deepEqual(mixed(on, 'seed').map(sameAvatar), mixed(entries, 'seed').map(sameAvatar), 'the page is not reshuffled');
  assert.deepEqual(allEntries(entries).map(x => x.id), ['1', '3', '2', '11', '12']);
  assert.deepEqual(on.map(hasBackgrounds), [true, false, true]);
  assert.equal(entries[0].id, '1', 'the source list is not changed');
});
