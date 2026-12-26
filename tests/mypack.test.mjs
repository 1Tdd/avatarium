import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {strFromU8, unzipSync, zipSync} from 'fflate';
import {batches, folderName, packFiles, packTexts, BATCH_BYTES, BATCH_FILES} from '../src/lib/packfiles.ts';
import {buildPack} from '../src/lib/buildpack.ts';

const load = id => JSON.parse(fs.readFileSync(`public/data/packs/${id}.json`, 'utf8')).images;
const picks = [...load('netflix-one-piece'), ...load('netflix-one-piece-season-2'), ...load('crunchyroll-one-piece')];

test('folder names work on every system and never replace a library pack', () => {
  assert.equal(folderName('Kids: best / of?'), 'Kids best of');
  assert.equal(folderName('  ... '), 'My Pack');
  assert.equal(folderName('CON'), 'CON Pack');
  assert.equal(folderName('Netflix - arcane', ['Netflix - Arcane']), 'Netflix - arcane (mine)');
  assert.equal(folderName('Lista di Zoë 🎮'), 'Lista di Zoë 🎮');
});

test('pictures with the same file name get names of their own, and never share a request', () => {
  const files = packFiles(picks);
  assert.equal(new Set(files.map(f => f.target.toLowerCase())).size, picks.length);
  assert.ok(files.some(f => f.target === 'Luffy 2.png'));
  const all = batches(files);
  assert.equal(all.flat().length, files.length);
  for (const batch of all) {
    assert.ok(batch.length <= BATCH_FILES);
    assert.equal(new Set(batch.map(f => f.source.toLowerCase())).size, batch.length);
    assert.ok(batch.length === 1 || batch.reduce((n, f) => n + f.avatar.bytes, 0) <= BATCH_BYTES);
  }
});

test('the ZIP has the same layout as a library pack', async () => {
  const sizes = [];
  let calls = 0;
  // pCloud stand-in: pictures filled with zeros; the first answer is broken on purpose and must be asked again.
  const fetchZip = async ids => {
    if (++calls === 1) return new Uint8Array(10);
    return zipSync(Object.fromEntries(ids.map(id => picks.find(p => p.id === id)).map(p => [p.path.split('/').pop(), new Uint8Array(p.bytes)])), {level: 0});
  };
  const zip = unzipSync(await buildPack({folder: 'My Pack', title: 'My Pack', avatars: picks, fetchZip, onProgress: n => sizes.push(n)}));
  const names = Object.keys(zip);
  assert.equal(names.length, picks.length + 3);
  const root = JSON.parse(strFromU8(zip['pack - My Pack.json']));
  const inner = JSON.parse(strFromU8(zip['My Pack/pack - My Pack.json']));
  assert.equal(root.title, 'My Pack');
  assert.deepEqual(root.images.map(i => i.name), picks.map(p => p.name));
  root.images.forEach((image, i) => {
    assert.ok(image.url.startsWith('My%20Pack/'));
    assert.equal(zip[decodeURIComponent(image.url)].length, picks[i].bytes);
    assert.equal(image.url, 'My%20Pack/' + inner.images[i].url);
  });
  assert.equal(strFromU8(zip['My Pack/avatar-names.csv']).trim().split('\n').length, picks.length + 1);
  assert.equal(sizes.at(-1), picks.reduce((n, p) => n + p.bytes, 0));
  await assert.rejects(buildPack({folder: 'x', title: 'x', avatars: picks.slice(0, 1), fetchZip: async () => zipSync({'Other.png': new Uint8Array(3)})}), /did not send/);
});

test('special characters survive in the manifest and the name list', () => {
  const texts = packTexts('A & B', 'A & B', packFiles([{id: '1', name: 'Say "hi", you', path: 'x/50% #1 (it\'s).png', bytes: 1}]));
  assert.equal(JSON.parse(texts['pack - A & B.json']).images[0].url, 'A%20%26%20B/50%25%20%231%20%28it%27s%29.png');
  assert.ok(texts['A & B/avatar-names.csv'].includes('50% #1 (it\'s).png,"Say ""hi"", you"'));
});
