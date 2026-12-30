import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {selectionZip} from '../src/lib/pcloud.ts';

// The page forgets a saved file after a minute: the tests do not wait for that.
const later = globalThis.setTimeout;
globalThis.setTimeout = (f, ms, ...rest) => {
  const timer = later(f, ms, ...rest);
  if (ms >= 2000) timer.unref();
  return timer;
};

// The parts of a browser that the download list touches.
const page = {saved: [], opened: [], warnings: new Set(), phone: false};
globalThis.location = {assign: url => page.opened.push(url)};
globalThis.matchMedia = () => ({matches: page.phone});
globalThis.addEventListener = (name, f) => name === 'beforeunload' && page.warnings.add(f);
globalThis.removeEventListener = (name, f) => page.warnings.delete(f);
globalThis.document = {createElement: () => ({click() { page.saved.push(this.download); }})};

const {downloads, zipRequest, readDownloads} = await import('../src/lib/downloads.ts');

/** An answer as pCloud sends it: CORS and errors aside, only the type, the length and the bytes matter. */
function answer({bytes = 100000, length = bytes, type = 'application/zip', hold} = {}) {
  let requests = 0;
  globalThis.fetch = async (url, {signal} = {}) => {
    requests++;
    const body = new ReadableStream({
      async start(c) {
        signal?.addEventListener('abort', () => { try { c.error(signal.reason); } catch { /* closed */ } });
        for (let sent = 0; sent < bytes; sent += 25000) c.enqueue(new Uint8Array(Math.min(25000, bytes - sent)));
        if (hold) await hold;
        try { c.close(); } catch { /* cancelled */ }
      },
    });
    return new Response(body, {headers: {'content-type': type, 'content-length': String(length)}});
  };
  return () => requests;
}
const zip = name => zipRequest(`https://eapi.pcloud.com/getpubzip?fileids=1&filename=${name}`, '/guide');
const job = name => readDownloads().jobs.find(j => j.name === name);
async function settled(name) {
  for (let i = 0; i < 100 && /waiting|running/.test(job(name)?.state); i++) await wait(5);
  return job(name);
}
function reset() {
  readDownloads().jobs.forEach(j => downloads.close(j.id));
  Object.assign(page, {saved: [], opened: [], phone: false});
}

test('a complete file is saved once and announced', async () => {
  reset();
  answer();
  downloads.start(zip('One.zip'));
  assert.equal(job('One.zip').state, 'waiting');
  assert.equal(page.warnings.size, 1, 'leaving the site must warn while the page is receiving a file');
  const done = await settled('One.zip');
  assert.deepEqual([done.state, done.received, done.total], ['done', 100000, 100000]);
  assert.deepEqual(page.saved, ['One.zip']);
  assert.equal(readDownloads().said, 'Download complete: One.zip.');
  assert.equal(page.warnings.size, 0);
  downloads.saveAgain(done.id);
  assert.deepEqual(page.saved, ['One.zip', 'One.zip']);
});

test('a file that is cut short, or an error sent as a page, is never called complete', async () => {
  for (const [name, reply] of [['Short.zip', {length: 200000}], ['Error.zip', {bytes: 84, type: 'application/json; charset=utf-8'}], ['Empty.zip', {bytes: 0}]]) {
    reset();
    answer(reply);
    downloads.start(zip(name));
    assert.equal((await settled(name)).state, 'failed', name);
    assert.deepEqual([page.saved, page.opened], [[], []], name);
  }
  answer();
  downloads.retry(job('Empty.zip').id);
  assert.equal((await settled('Empty.zip')).state, 'done');
});

test('very large files go to the browser, sooner on phones', async () => {
  for (const [phone, length, state] of [[false, 399e6, 'failed'], [false, 401e6, 'handed'], [true, 51e6, 'handed']]) {
    reset();
    page.phone = phone;
    answer({length});
    downloads.start(zip('Big.zip'));
    assert.equal((await settled('Big.zip')).state, state, `${length} bytes`);
    assert.equal(page.opened.length, state === 'handed' ? 1 : 0);
    assert.equal(job('Big.zip').total, length, 'the size is shown in both cases');
  }
});

test('one click too many does not download twice, and cancelling saves nothing', async () => {
  reset();
  let release;
  const requests = answer({hold: new Promise(r => (release = r))});
  downloads.start(zip('Twice.zip'));
  downloads.start(zip('Twice.zip'));
  await wait(20);
  assert.equal(requests(), 1);
  assert.equal(job('Twice.zip').state, 'running');
  downloads.close(job('Twice.zip').id);
  release();
  await wait(20);
  assert.equal(readDownloads().jobs.length, 0);
  assert.equal(readDownloads().said, 'Download cancelled: Twice.zip.');
  assert.deepEqual(page.saved, []);
  assert.equal(page.warnings.size, 0);
});

test('the list keeps only the latest finished downloads', async () => {
  reset();
  answer({bytes: 1000});
  for (const name of ['A.zip', 'B.zip', 'C.zip', 'D.zip']) {
    downloads.start(zip(name));
    await settled(name);
  }
  assert.deepEqual(readDownloads().jobs.map(j => j.name), ['B.zip', 'C.zip', 'D.zip']);
});

test('the parts of a large selection have their own file names', () => {
  const name = part => new URL(selectionZip({apiOrigin: 'https://eapi.pcloud.com', shareCode: 'x'}, [{folderId: 1, manifestId: 2}], part)).searchParams.get('filename');
  assert.deepEqual([name(), name(1), name(2)], ['AVATARIUM.zip', 'AVATARIUM_part_1.zip', 'AVATARIUM_part_2.zip']);
});
