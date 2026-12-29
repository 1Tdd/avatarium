import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildIndex} from '../src/lib/search.ts';
import {findPages, quickSearch, PAGES} from '../src/lib/quicksearch.ts';
import {pagesToShow} from '../src/lib/pages.ts';

const catalog = JSON.parse(fs.readFileSync('public/data/catalog.json', 'utf8'));
const entries = JSON.parse(fs.readFileSync('public/data/search.json', 'utf8'));
const index = buildIndex(catalog.packs, entries);
const quick = q => quickSearch(index, catalog.packs, q);

test('a show puts its packs first, a character puts the characters first', () => {
  const show = quick('stranger');
  assert.ok(show.packsFirst && show.packs[0].title.startsWith('Stranger Things'));
  const joker = quick('joker');
  assert.ok(!joker.packsFirst && joker.characters[0].name === 'Joker');
  assert.ok(quick('wednesday').packsFirst);
});

test('the short list stays short and says when there is more', () => {
  for (const q of ['a', 'the', 'netflix', 'spider']) {
    const r = quick(q);
    assert.ok(r.packs.length <= 4 && r.characters.length <= 6 && r.pages.length <= 2, q);
    assert.ok(r.total >= r.packs.length + r.characters.length, q);
  }
});

test('pages are found by the words people use, and are not hidden by a wrong guess', () => {
  assert.equal(findPages('install')[0].to, '/guide');
  assert.equal(findPages('webdav')[0].to, '/guide?step=5');
  assert.equal(findPages('faq')[0].to, '/help');
  assert.equal(findPages('pr').length, 0);
  const privacy = quick('privacy');
  assert.equal(privacy.pages[0].to, '/privacy');
  assert.equal(privacy.corrected, '');
});

test('every page in the search exists on the website', () => {
  const routes = fs.readFileSync('src/main.tsx', 'utf8');
  for (const p of PAGES) assert.ok(routes.includes(`path="${p.to.slice(1).split('?')[0]}"`), p.to);
});

test('the examples in the search window exist in the library', () => {
  const list = /EXAMPLES = \[([^\]]+)\]/.exec(fs.readFileSync('src/components/QuickSearch.tsx', 'utf8'))[1].match(/[^', ]+/g);
  assert.ok(list.length >= 4);
  for (const name of list) assert.ok(quick(name).characters.some(x => x.name.includes(name)), name);
});

test('numbered pages show the first, the last and the ones around the current page', () => {
  assert.deepEqual(pagesToShow(1, 13), [1, 2, 3, 4, 13]);
  assert.deepEqual(pagesToShow(6, 13), [1, 5, 6, 7, 13]);
  assert.deepEqual(pagesToShow(13, 13), [1, 10, 11, 12, 13]);
  assert.deepEqual(pagesToShow(4, 13), [1, 2, 3, 4, 5, 13]);
  assert.deepEqual(pagesToShow(1, 2), [1, 2]);
  for (let pages = 2; pages <= 14; pages++) for (let page = 1; page <= pages; page++) {
    const list = pagesToShow(page, pages);
    assert.ok(list.includes(page) && list[0] === 1 && list.at(-1) === pages, `${page}/${pages}`);
    assert.deepEqual(list, [...new Set(list)].sort((a, b) => a - b));
  }
});

test('the moving avatars of the home page are in the library and saved on the website', () => {
  const motion = JSON.parse(fs.readFileSync('src/content/motion.json', 'utf8'));
  const saved = new Set(fs.readdirSync('public/motion'));
  assert.equal(saved.size, motion.length * 2);
  for (const a of motion) {
    const found = JSON.parse(fs.readFileSync(`public/data/packs/${a.pack}.json`, 'utf8')).images.find(x => x.id === a.id);
    assert.ok(found?.animated && found.name === a.name, a.name);
    assert.ok(saved.has(`${a.id}.webp`) && saved.has(`${a.id}-still.webp`), a.name);
    assert.ok(fs.statSync(`public/motion/${a.id}.webp`).size < 200e3, `${a.name} is too heavy`);
  }
});
