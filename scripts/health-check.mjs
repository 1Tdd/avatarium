// Weekly check that everything visitors rely on still answers: the website, the shared pCloud folder,
// the ready-made ZIP, thumbnails and downloads. Read-only: it only asks for pages and download links.
// Writes a Markdown report to $REPORT (or the console) and exits with 1 when something is broken.
import {readFileSync, appendFileSync, writeFileSync} from 'node:fs';

const config = JSON.parse(readFileSync('public/site-config.json', 'utf8'));
const catalog = JSON.parse(readFileSync('public/data/catalog.json', 'utf8'));
const DARK = 'Dark versions';
const failures = [];
const warnings = [];
const passed = [];

/** Fetches with a time limit; a request that fails is tried again twice before it counts. */
async function get(url, options = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {signal: AbortSignal.timeout(30000), ...options});
      if (response.ok || attempt === 3) return response;
    } catch (error) {
      if (attempt === 3) throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 15000));
  }
}
const pcloud = (method, params) => get(`${config.apiOrigin}/${method}?${new URLSearchParams({code: config.shareCode, ...params})}`);

async function check(name, run) {
  try {
    const note = await run();
    passed.push(note ? `${name}: ${note}` : name);
  } catch (error) {
    failures.push(`${name}: ${error.message}`);
  }
}
function must(condition, message) {
  if (!condition) throw Error(message);
}

const avatars = catalog.packs.flatMap(p => p.preview);
const sample = Array.from({length: 3}, () => avatars[Math.floor(Math.random() * avatars.length)]);
const pack = catalog.packs[Math.floor(Math.random() * catalog.packs.length)];
const newest = catalog.packs.reduce((d, p) => (p.added > d ? p.added : d), '');

await check('Website home page', async () => {
  const response = await get(config.siteUrl + '/');
  must(response.ok, `answered ${response.status}`);
  must((await response.text()).includes('Avatarium'), 'the page does not look like Avatarium');
});

await check('Website catalog', async () => {
  const response = await get(`${config.siteUrl}/data/catalog.json`);
  must(response.ok, `answered ${response.status}`);
  const live = await response.json();
  if (live.packCount !== catalog.packCount) warnings.push(`The website shows ${live.packCount} packs, the repository has ${catalog.packCount}: the last update may not be published.`);
  return `${live.packCount} packs`;
});

await check('Website pack page and cover', async () => {
  const page = await get(`${config.siteUrl}/packs/${pack.id}`);
  must(page.ok, `/packs/${pack.id} answered ${page.status}`);
  const cover = await get(`${config.siteUrl}/covers/${pack.preview[0].id}.webp`);
  must(cover.ok && cover.headers.get('content-type')?.startsWith('image/'), `the cover of ${pack.title} answered ${cover.status}`);
  const social = await get(/og:image" content="([^"]+)/.exec(await page.text())[1]);
  must(social.ok && social.headers.get('content-type')?.startsWith('image/'), `the sharing picture of ${pack.title} answered ${social.status}`);
  return pack.title;
});

await check('Shared pCloud folder', async () => {
  const data = await (await pcloud('showpublink', {})).json();
  must(data.result === 0, `pCloud answered "${data.error ?? data.result}"`);
  const inside = data.metadata.contents.filter(x => x.isfolder);
  const folders = inside.filter(x => x.name !== DARK).length;
  must(folders >= catalog.packCount, `it holds ${folders} pack folders, the website lists ${catalog.packCount}`);
  if (folders > catalog.packCount) warnings.push(`pCloud holds ${folders} pack folders, the website lists ${catalog.packCount}: new packs are waiting to be added to the website.`);
  // The dark versions sit together in one folder and are not packs of their own.
  const dark = inside.find(x => x.name === DARK)?.contents.filter(x => x.isfolder).map(x => x.name) ?? [];
  const listed = catalog.packs.filter(p => p.dark).map(p => p.dark.folder);
  const lost = listed.filter(x => !dark.includes(x));
  must(!lost.length, `dark versions are missing: ${lost.join(', ')}`);
  if (dark.length > listed.length) warnings.push(`pCloud holds ${dark.length} dark versions, the website lists ${listed.length}: new ones are waiting to be added to the website.`);
  return `${folders} pack folders, ${dark.length} dark versions`;
});

await check('Thumbnails', async () => {
  for (const a of sample) {
    const response = await pcloud('getpubthumb', {fileid: a.id, size: '240x240', crop: 1});
    if (response.ok && response.headers.get('content-type')?.startsWith('image/')) continue;
    // pCloud reports its errors as JSON with status 200.
    const reason = await response.json().then(x => x.error, () => `status ${response.status}`);
    throw Error(`avatar ${a.id}: pCloud answered "${reason}"`);
  }
});

await check('Single picture download', async () => {
  const data = await (await pcloud('getpublinkdownload', {fileid: sample[0].id, forcedownload: 1})).json();
  must(data.result === 0 && data.hosts?.length, `pCloud answered "${data.error ?? data.result}"`);
});

await check('Pack download', async () => {
  // A ZIP with only the pack's manifest: small, but made by the same pCloud service as the pack ZIPs.
  const response = await pcloud('getpubzip', {fileids: pack.manifestId, filename: 'check.zip'});
  must(response.ok, `answered ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  must(bytes[0] === 0x50 && bytes[1] === 0x4b, 'the answer is not a ZIP file');
});

await check('Complete library ZIP', async () => {
  must(config.libraryArchive, 'no ready-made ZIP is set in public/site-config.json');
  const query = new URLSearchParams({code: config.libraryArchive});
  const info = await (await get(`${config.apiOrigin}/showpublink?${query}`)).json();
  must(info.result === 0, `pCloud answered "${info.error ?? info.result}"`);
  const link = await (await get(`${config.apiOrigin}/getpublinkdownload?${query}&forcedownload=1`)).json();
  must(link.result === 0 && link.hosts?.length, `the download link answered "${link.error ?? link.result}"`);
  const modified = new Date(info.metadata.modified).toISOString().slice(0, 10);
  if (modified < newest) warnings.push(`The complete ZIP was last updated on ${modified}, but packs were added on ${newest}: it may be missing them.`);
  return `${(info.metadata.size / 1e9).toFixed(2)} GB, updated ${modified}`;
});

const lines = [
  failures.length ? '**Something is broken.**' : '**Nothing is broken, but something needs a look.**',
  '',
  ...(failures.length ? ['### Broken', ...failures.map(x => `- ${x}`), ''] : []),
  ...(warnings.length ? ['### Needs a look', ...warnings.map(x => `- ${x}`), ''] : []),
  '### Working',
  ...passed.map(x => `- ${x}`),
  '',
  `Checked on ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC. This issue closes by itself when a later check finds everything working.`,
];
const report = lines.join('\n');
if (process.env.REPORT) writeFileSync(process.env.REPORT, report + '\n');
console.log(failures.length || warnings.length ? report : `Everything works.\n${passed.map(x => `- ${x}`).join('\n')}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `problems=${failures.length || warnings.length ? 'true' : 'false'}\n`);
process.exitCode = failures.length ? 1 : 0;
