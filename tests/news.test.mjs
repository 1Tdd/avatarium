import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {dayName, newsDays, packsLine} from '../src/lib/news.ts';

const catalog = JSON.parse(fs.readFileSync('public/data/catalog.json', 'utf8'));
const notes = JSON.parse(fs.readFileSync('src/content/news.json', 'utf8'));
const days = newsDays(catalog.packs, notes);

test('every pack and every note appears once, the latest day first', () => {
  assert.deepEqual(days.map(d => d.date), days.map(d => d.date).toSorted().reverse());
  assert.equal(days.reduce((n, d) => n + d.packs.length, 0), catalog.packCount);
  assert.equal(days.reduce((n, d) => n + d.notes.length, 0), notes.length);
  assert.deepEqual(days.filter(d => d.first).map(d => d.date), [days.at(-1).date]);
});

test('notes are complete and lead to pages that exist', () => {
  const routes = fs.readFileSync('src/main.tsx', 'utf8');
  const packs = new Set(JSON.parse(fs.readFileSync('public/data/catalog.json', 'utf8')).packs.map(p => p.id));
  for (const n of notes) {
    assert.match(n.date, /^\d{4}-\d\d-\d\d$/);
    assert.ok(n.title && n.text.endsWith('.'), n.title);
    const pack = /^\/packs\/([\w-]+)$/.exec(n.to ?? '');
    if (pack) assert.ok(packs.has(pack[1]), n.to);
    else if (n.to) assert.ok(routes.includes(`path="${n.to.slice(1).split('?')[0]}"`), n.to);
  }
  assert.equal(new Set(notes.map(n => n.date + n.title)).size, notes.length);
});

test('dates and amounts read well everywhere', () => {
  assert.equal(dayName('2026-12-26'), 'December 26, 2026');
  assert.equal(packsLine([{count: 1}]), '1 new pack, 1 avatar');
  assert.equal(packsLine([{count: 1000}, {count: 122}]), '2 new packs, 1,122 avatars');
});
