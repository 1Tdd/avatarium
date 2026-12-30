// Runs after `vite build`. Writes one HTML file per page so that every address answers with its own
// title, description and link preview, plus 404.html, sitemap.xml and robots.txt.
import {mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {dayName, newsDays, packsLine} from '../src/lib/news.ts';

const dist = resolve('dist');
const read = file => readFileSync(resolve(dist, file), 'utf8');
const write = (file, text) => {
  mkdirSync(dirname(resolve(dist, file)), {recursive: true});
  writeFileSync(resolve(dist, file), text);
};

const config = JSON.parse(read('site-config.json'));
const catalog = JSON.parse(read('data/catalog.json'));
const candidate = (process.env.SITE_URL || config.siteUrl || '').trim().replace(/\/+$/, '');
if (!/^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(candidate)) throw new Error('Set siteUrl in public/site-config.json (or SITE_URL) to the public address, e.g. https://example.com');
const base = candidate;

const PAGES = {
  '/': null,
  '/packs': ['Explore Packs', 'Browse every avatar pack by platform, search a character and filter by format or size.'],
  '/avatars': ['Browse Avatars', `All ${catalog.imageCount.toLocaleString('en-US')} profile pictures one by one: filter by platform, category, picture size or animation, and make a pack of your own.`],
  '/new': ['What’s New', 'The latest avatar packs, corrections and features of the library, day by day, also as an RSS feed.'],
  '/guide': ['Installation Guide', 'Step by step: save the avatar library to your storage, connect it to your Jellyfin app and add the packs.'],
  '/jellyfin': ['Change Your Jellyfin Profile Picture', 'How to set a new profile picture in Jellyfin, animated ones included, and how to add a gallery of avatars for every user with the GetAvatar plugin.'],
  '/downloads': ['Downloads & pCloud', 'Save the library to pCloud, download it as a ZIP, or take only the packs you want.'],
  '/help': ['Troubleshooting & FAQ', 'Fix missing images, failed imports and connection problems between your Jellyfin app and pCloud.'],
  '/about': ['About the Library', 'An unofficial community collection of profile pictures for your Jellyfin app.'],
  '/preview': ['Who’s Watching Preview', 'Try avatars on your Jellyfin app’s Who’s Watching screen before downloading anything.'],
  '/request': ['Request a Pack', 'Ask for a new avatar pack or report a name or an image that needs fixing.'],
  '/privacy': ['Privacy & Removal Requests', 'No accounts, cookies or tracking: what stays in your browser, what pCloud sees, and how to have artwork removed.'],
  '/selection': ['My Selection', 'Your own set of avatar packs, ready to download as one ZIP for your Jellyfin app.'],
};
const UNLISTED = ['/selection'];

const escape = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const template = read('index.html');
// The counts in the address make social networks fetch the picture again whenever the library grows.
const image = escape(`${base}/og-image.png?v=${catalog.packCount}-${catalog.imageCount}`);
const sharing = (picture, alt) => `<meta property="og:site_name" content="Avatarium"/><meta property="og:image" content="${picture}"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta property="og:image:alt" content="${escape(alt)}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:image" content="${picture}"/>`;
const shared = sharing(image, 'Avatarium');
// Every pack has a picture of its own (scripts/build-social.py); its fingerprint changes with the drawing.
const social = JSON.parse(readFileSync('scripts/social-state.json', 'utf8'));

// Structured data for search engines; "<" is escaped so the JSON can never close its script tag.
const jsonLd = data => `<script type="application/ld+json">${JSON.stringify({'@context': 'https://schema.org', ...data}).replace(/</g, '\\u003c')}</script>`;

/** "Peter Griffin, Stewie, Brian": the first distinct names that fit in about 70 characters. */
function someNames(names) {
  const picked = [];
  for (const name of new Set(names)) {
    if ([...picked, name].join(', ').length > 70) break;
    picked.push(name);
  }
  return picked;
}

const assets = readdirSync(resolve(dist, 'assets'));
const asset = pattern => {
  const found = assets.filter(f => pattern.test(f));
  if (found.length !== 1) throw new Error(`Expected one file for ${pattern}, found ${found.length}`);
  return `/assets/${found[0]}`;
};
const data = url => `<link rel="preload" as="fetch" crossorigin href="${url}"/>`;
/** What the first screen needs, asked for at once instead of one thing after the other. */
const early = `${data('/data/catalog.json')}${data('/site-config.json')}<link rel="preload" as="font" type="font/woff2" crossorigin href="${asset(/^inter-latin-wght-normal-.*\.woff2$/)}"/>`;
const CODE = {'/packs': 'Catalog', '/avatars': 'Avatars', '/new': 'News', '/jellyfin': 'Jellyfin', '/guide': 'Guide', '/downloads': 'Downloads', '/help': 'Help', '/about': 'About', '/preview': 'Preview', '/request': 'Request', '/privacy': 'Privacy', '/selection': 'Selection'};
/** The code of a page, with the pieces it shares with other pages. */
const code = name => {
  const file = asset(new RegExp(`^${name}-[\\w-]+\\.js$`));
  const shared = [...readFileSync(resolve(dist, file.slice(1)), 'utf8').matchAll(/from"\.\/([\w-]+\.js)"/g)].map(x => x[1]).filter(x => !x.startsWith('index-'));
  return [file, ...shared.map(x => `/assets/${x}`)].map(href => `<link rel="modulepreload" crossorigin href="${href}"/>`).join('');
};

function page(path, meta, extra = {}) {
  let out = template;
  if (meta) {
    const title = escape(`${meta[0]} — Avatarium`);
    const text = escape(meta[1]);
    out = out
      .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
      .replace(/(<meta name="description" content=")[^"]*/, `$1${text}`)
      .replace(/(<meta property="og:description" content=")[^"]*/, `$1${text}`);
  }
  const url = escape(base + path);
  const robots = UNLISTED.includes(path) ? '<meta name="robots" content="noindex"/>' : '';
  out = out.replace('</head>', `<link rel="canonical" href="${url}"/><meta property="og:url" content="${url}"/>${robots}${early}${CODE[path] ? code(CODE[path]) : ''}${extra.early ?? ''}${extra.sharing ?? shared}${extra.head ?? ''}</head>`);
  return extra.body ? out.replace('<div id="root"></div>', `<div id="root"></div><noscript>${extra.body}</noscript>`) : out;
}

/** Codes that Google Search Console and Bing Webmaster Tools give to the owner of a website; they are meant to be public. */
const verification = [['google-site-verification', config.googleVerification], ['msvalidate.01', config.bingVerification]]
  .filter(([, code]) => /^[\w-]{16,100}$/.test(code ?? ''))
  .map(([name, code]) => `<meta name="${name}" content="${code}"/>`).join('');

const listed = [];
for (const [path, meta] of Object.entries(PAGES)) {
  const head = path === '/' ? jsonLd({'@type': 'WebSite', name: 'Avatarium', url: base + '/', description: `${catalog.packCount} avatar packs for your Jellyfin app.`}) + verification : '';
  // The avatars come from the search data, their pictures from pCloud: both are asked for while the page is loading.
  const pageEarly = path === '/avatars' ? `${data('/data/search.json')}<link rel="preconnect" href="${config.apiOrigin}"/>` : '';
  write(path === '/' ? 'index.html' : `${path.slice(1)}.html`, page(path, meta, {head, early: pageEarly}));
  if (!UNLISTED.includes(path)) listed.push(path);
}
/** Pack pages show pictures from pCloud: the connection is opened while the page is still loading. */
const packEarly = p => `${code('PackPage')}${data(`/data/packs/${p.id}.json`)}<link rel="preconnect" href="${config.apiOrigin}"/>`;
const lastmod = {};
for (const p of catalog.packs) {
  const path = `/packs/${p.id}`;
  const url = base + path;
  const names = [...new Set(JSON.parse(read(`data/packs/${p.id}.json`)).images.filter(a => !a.provisional).map(a => a.name))];
  const some = someNames(names);
  const sample = some.length ? `: ${some.join(', ')}${names.length > some.length ? ' and more' : ''}` : '';
  const amount = `${p.count} ${p.count === 1 ? 'avatar' : 'avatars'}`;
  const description = `${amount} from ${p.title} (${p.platform}) for your Jellyfin profiles${sample}. Preview the pack and download it from pCloud.`;
  const picture = `${base}/social/${p.id}.jpg?v=${social[p.id]}`;
  if (!social[p.id]) throw new Error(`${p.id} has no sharing picture: run scripts/build-social.py`);
  const platformUrl = `${base}/packs?platform=${encodeURIComponent(p.platform)}`;
  const head = jsonLd({
    '@graph': [
      {'@type': 'BreadcrumbList', itemListElement: [
        {'@type': 'ListItem', position: 1, name: 'Explore', item: `${base}/packs`},
        {'@type': 'ListItem', position: 2, name: p.platform, item: platformUrl},
        {'@type': 'ListItem', position: 3, name: p.title, item: url},
      ]},
      {'@type': 'CollectionPage', name: p.title, description, url, image: picture, isPartOf: {'@type': 'WebSite', name: 'Avatarium', url: base + '/'}},
    ],
  });
  // Read by search engines and browsers without JavaScript; the app takes over for everyone else.
  const list = names.length ? `<h2>Characters</h2><ul>${names.map(n => `<li>${escape(n)}</li>`).join('')}</ul>` : '';
  const body = `<main class="page"><p class="eyebrow"><a href="${escape(platformUrl)}">${escape(p.platform)}</a> · ${escape(p.universe)}</p><h1>${escape(p.title)}</h1><p class="page-intro">${escape(amount)} for your Jellyfin profiles.</p>${list}<p><a href="${escape(base)}/packs">Explore all ${catalog.packCount} packs</a></p></main>`;
  write(`packs/${p.id}.html`, page(path, [p.title, description], {head, body, early: packEarly(p), sharing: sharing(escape(picture), `${p.title}: ${amount} from ${p.platform}`)}));
  listed.push(path);
  lastmod[path] = p.added;
}

write('404.html', template.replace(/<title>[^<]*<\/title>/, '<title>Page not found — Avatarium</title>').replace('</head>', `<meta name="robots" content="noindex"/>${shared}</head>`));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map(p => `<url><loc>${escape(base + p)}</loc>${lastmod[p] ? `<lastmod>${lastmod[p]}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
// The page "What's new" as a feed: one entry for each note and one for the packs of a day.
const notes = JSON.parse(readFileSync('src/content/news.json', 'utf8'));
const slug = s => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const items = newsDays(catalog.packs, notes).flatMap(day => [
  ...day.notes.map(n => ({date: day.date, id: `${day.date}-${slug(n.title)}`, title: n.title, url: base + (n.to ?? '/new'), html: `<p>${escape(n.text)}</p>`})),
  ...(day.first
    ? [{date: day.date, id: `${day.date}-packs`, title: 'Avatarium opens', url: `${base}/packs`, html: `<p>The library starts with ${day.packs.length} packs.</p>`}]
    : day.packs.length
    ? [{date: day.date, id: `${day.date}-packs`, title: `${packsLine(day.packs)}: ${day.packs.slice(0, 3).map(p => p.title).join(', ')}${day.packs.length > 3 ? ' and more' : ''}`, url: day.packs.length === 1 ? `${base}/packs/${day.packs[0].id}` : `${base}/new`, html: `<p>${escape(dayName(day.date))}</p><ul>${day.packs.map(p => `<li><a href="${base}/packs/${p.id}">${escape(p.title)}</a> (${escape(p.platform)}, ${p.count})</li>`).join('')}</ul>`}]
    : []),
]);
const rssDate = day => new Date(day + 'T12:00:00Z').toUTCString();
write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Avatarium: what’s new</title><link>${base}/new</link><description>New avatar packs for your Jellyfin app.</description><language>en</language><lastBuildDate>${rssDate(items[0].date)}</lastBuildDate><atom:link href="${base}/feed.xml" rel="self" type="application/rss+xml"/>\n${items.map(x => `<item><title>${escape(x.title)}</title><link>${escape(x.url)}</link><guid isPermaLink="false">${escape(x.id)}</guid><pubDate>${rssDate(x.date)}</pubDate><description>${escape(x.html)}</description></item>`).join('\n')}\n</channel></rss>\n`);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
console.log(`Prerendered ${listed.length + UNLISTED.length} pages for ${base}`);
