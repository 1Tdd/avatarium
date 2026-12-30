import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildIndex, search, termsOf} from '../src/lib/search.ts';

const catalog = JSON.parse(fs.readFileSync('public/data/catalog.json', 'utf8'));
const entries = JSON.parse(fs.readFileSync('public/data/search.json', 'utf8'));
const index = buildIndex(catalog.packs, entries);
const title = new Map(catalog.packs.map(p => [p.id, p.title]));
const names = q => search(index, q).hits.map(x => x.name);
const packs = q => [...search(index, q).packs].map(id => title.get(id));

test('hyphens, spaces and accents do not matter', () => {
  const count = names('Spider-Man').filter(n => /spider-man/i.test(n)).length;
  assert.ok(count >= 5);
  for (const q of ['spider man', 'spiderman', 'SPIDER-MAN']) assert.equal(names(q).filter(n => /spider-man/i.test(n)).length, count, q);
  assert.ok(names('gi hun').some(n => /gi-hun/i.test(n)));
  assert.ok(packs('pokemon').includes('Pokémon Concierge'));
  assert.ok(names('stanislaw').includes('Stanisław') && names('riza').includes('Rıza') && names('sampiyon').includes('Şampiyon'));
  assert.ok(packs("hell's paradise").includes("Hell's Paradise") && packs('hells paradise').includes("Hell's Paradise"));
});

test('words can come from the name and from the pack', () => {
  const eleven = search(index, 'stranger things eleven').hits;
  assert.ok(eleven.length && eleven.every(x => /eleven/i.test(x.name) && /stranger things/i.test(title.get(x.pack))));
  assert.ok(search(index, 'one piece luffy').hits.every(x => /luffy/i.test(x.name)));
  // A title alone finds the pack, not each of its characters.
  assert.ok(packs('the boys').includes('The Boys'));
  assert.ok(names('the boys').every(n => /boys/i.test(n)));
  // The profile preview has no list of packs, so there a title lists the characters.
  assert.ok(search(index, 'squid game', {byPack: true}).hits.length >= catalog.packs.find(p => p.title === 'Squid Game').count);
});

test('other titles and seasons find the right pack', () => {
  for (const [q, expected] of [['la casa de papel', 'Money Heist'], ['shingeki no kyojin', 'Attack on Titan'], ['gta 5', 'Grand Theft Auto V'], ['gta 6', 'Grand Theft Auto VI'], ['gta vice city', 'Grand Theft Auto - Vice City'], ['stranger things season 4', 'Stranger Things S4'], ['fallout s2', 'Fallout Season 2'], ['love death and robots', 'Love Death & Robots']]) assert.ok(packs(q).includes(expected), `${q}: ${packs(q)}`);
  assert.ok(!packs('gta 5').includes('Grand Theft Auto - Vice City'));
  assert.ok(!packs('stranger things season 4').includes('Stranger Things S3'));
});

test('every alias leads to something in the library', () => {
  const source = fs.readFileSync('src/lib/search.ts', 'utf8');
  const aliases = [...source.matchAll(/^ {2}\['([^']+)', '([^']+)'\],$/gm)];
  assert.ok(aliases.length > 20);
  for (const [, from, to] of aliases) {
    assert.deepEqual(termsOf(from), to.split(' ').filter(w => w !== 'and'), from);
    const found = search(index, from);
    assert.ok((found.packs.size || found.hits.length) && !found.corrected, `${from} finds nothing`);
  }
});

test('a small typo is corrected and reported, a real search never is', () => {
  for (const [q, corrected] of [['pikatchu', 'pikachu'], ['narutto', 'naruto'], ['elevn', 'eleven'], ['wensday', 'wednesday']]) {
    const found = search(index, q);
    if (corrected === 'naruto' && !entries.some(x => /naruto/i.test(x.name))) continue;
    assert.equal(found.corrected, corrected);
    assert.ok(found.hits.length || found.packs.size, q);
  }
  for (const q of ['luffy', 'joker', 'arcane']) assert.equal(search(index, q).corrected, '');
  // A surname the library does not use is left out, and the visitor is told.
  assert.equal(search(index, 'eren yeager').corrected, 'eren');
  const nothing = search(index, 'qqqxxyzz');
  assert.ok(!nothing.hits.length && !nothing.packs.size && !nothing.corrected);
});

test('searching stays quick while typing', () => {
  const start = performance.now();
  for (const q of ['s', 'sp', 'spi', 'spider', 'spider m', 'pikatchu']) search(index, q);
  assert.ok(performance.now() - start < 1500);
});
