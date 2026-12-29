import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync('public/retry.js', 'utf8');

/** Runs the script the way a browser does after the page has loaded. */
async function open({started, styled, tries = 0}) {
  const store = new Map(tries ? [['avatarium-start', String(tries)]] : []);
  const page = {asked: [], reloads: 0, message: '', store};
  const element = () => ({style: {}, setAttribute() {}, append(...x) { this.text = x.map(y => y.textContent).join(' '); }});
  const waiting = [];
  vm.runInNewContext(code, {
    addEventListener: (_, run) => waiting.push(run),
    setTimeout: run => waiting.push(run),
    fetch: (url, options) => { page.asked.push(`${url} ${options.cache}`); return Promise.resolve(); },
    location: {reload: () => page.reloads++},
    sessionStorage: {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k)},
    document: {
      documentElement: {dataset: started ? {started: ''} : {}, style: {}},
      querySelectorAll: q => (q.includes('stylesheet') ? [{sheet: {cssRules: styled ? [1] : []}}] : [{src: '/assets/index-1.js'}, {href: '/assets/index-1.css'}]),
      createElement: element,
      getElementById: element,
      body: {prepend: box => { page.message = box.text; }},
    },
  });
  while (waiting.length) { waiting.shift()(); await new Promise(r => setImmediate(r)); }
  return page;
}

test('a page that loaded well is left alone and the count starts over', async () => {
  const page = await open({started: true, styled: true, tries: 3});
  assert.deepEqual([page.message, page.reloads, page.asked.length, page.store.size], ['', 0, 0, 0]);
});

test('a missing file is fetched again, past the memory of the browser, before the page is reloaded', async () => {
  for (const state of [{started: false, styled: true}, {started: true, styled: false}]) {
    const page = await open(state);
    assert.match(page.message, /being updated/);
    assert.deepEqual(page.asked, ['/assets/index-1.js reload', '/assets/index-1.css reload']);
    assert.equal(page.reloads, 1);
    assert.equal(page.store.get('avatarium-start'), '1');
  }
});

test('it stops after eight times, and leaves a page without style usable', async () => {
  const broken = await open({started: false, styled: true, tries: 8});
  assert.match(broken.message, /Reload to try again/);
  assert.equal(broken.reloads, 0);
  assert.equal(broken.asked.length, 2);
  const plain = await open({started: true, styled: false, tries: 8});
  assert.deepEqual([plain.message, plain.reloads], ['', 0]);
});

test('every page of the website brings the script along', () => {
  assert.match(fs.readFileSync('index.html', 'utf8'), /<script async src="\/retry\.js"><\/script>/);
  assert.match(fs.readFileSync('src/main.tsx', 'utf8'), /dataset\.started = ''/);
});
