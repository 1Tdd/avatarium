import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {relatedPacks} from '../src/lib/related.ts';

const {packs} = JSON.parse(fs.readFileSync(new URL('../public/data/catalog.json', import.meta.url)));

test('every pack suggests four others, and the suggestions vary', () => {
  const uses = new Map();
  for (const p of packs) {
    const list = relatedPacks(packs, p);
    assert.equal(new Set(list.map(x => x.id)).size, 4, p.id);
    assert.ok(!list.some(x => x.id === p.id), p.id);
    for (const x of list) uses.set(x.id, (uses.get(x.id) ?? 0) + 1);
  }
  const most = Math.max(...uses.values());
  assert.ok(most <= 24, `one pack is suggested ${most} times`);
  assert.ok(uses.size > packs.length * 0.75, `only ${uses.size} packs are ever suggested`);
});

test('packs of the same franchise come first', () => {
  const pack = packs.find(p => packs.filter(x => x.id !== p.id && x.franchises.some(f => p.franchises.includes(f))).length >= 2);
  const [first] = relatedPacks(packs, pack);
  assert.ok(first.franchises.some(f => pack.franchises.includes(f)), pack.id);
});

test('a spin-off is linked to its series', () => {
  const pack = packs.find(p => p.id === 'crunchyroll-one-piece');
  assert.deepEqual(relatedPacks(packs, pack).slice(0, 3).map(x => /^One Piece/.test(x.title)), [true, true, true]);
});
