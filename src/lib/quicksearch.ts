import type {Pack, SearchEntry} from '../types.ts';
import type {IconName} from '../components/Icon.tsx';
import {search, wordsOf} from './search.ts';
import type {SearchIndex} from './search.ts';

/** Pages of the website, with the words people use for them. */
export const PAGES: {title: string; to: string; icon: IconName; words: string}[] = [
  {title: 'Browse avatars', to: '/avatars', icon: 'spark', words: 'browse avatars all single characters pictures animated gif moving'},
  {title: 'What’s new', to: '/new', icon: 'spark', words: 'whats new latest recent updates changes news feed rss'},
  {title: 'Installation guide', to: '/guide', icon: 'folder', words: 'installation guide install setup how to tutorial instructions start import'},
  {title: 'Connect your app', to: '/guide?step=5', icon: 'cloud', words: 'connect app webdav server source jellyfin login pcloud'},
  {title: 'Change your picture in Jellyfin', to: '/jellyfin', icon: 'play', words: 'change jellyfin profile picture web browser plugin getavatar gallery upload plain normal'},
  {title: 'Downloads', to: '/downloads', icon: 'download', words: 'downloads complete library zip manifests json pcloud'},
  {title: 'Troubleshooting & FAQ', to: '/help', icon: 'help', words: 'troubleshooting faq help error problem missing fix support questions'},
  {title: 'Who’s Watching preview', to: '/preview', icon: 'play', words: 'whos watching preview profiles screen try set household family house'},
  {title: 'My selection', to: '/selection', icon: 'stack', words: 'my selection own pack picks collected'},
  {title: 'Request a pack', to: '/request', icon: 'plus', words: 'request pack report wrong name broken missing contact'},
  {title: 'Privacy & removal requests', to: '/privacy', icon: 'check', words: 'privacy removal copyright dmca cookies tracking contact'},
  {title: 'About this library', to: '/about', icon: 'spark', words: 'about library project torbox'},
];
export type SitePage = (typeof PAGES)[number];

/** Shown before anything is typed. */
export const SHORTCUTS = ['/preview', '/guide', '/selection', '/help'].map(to => PAGES.find(p => p.to === to)!);

const MAX_PACKS = 4;
const MAX_CHARACTERS = 6;
const MAX_PAGES = 2;

export interface QuickResults {
  packs: Pack[];
  characters: SearchEntry[];
  pages: SitePage[];
  /** Packs come first when the words are the beginning of a title: "stranger" is the show, "joker" is a character. */
  packsFirst: boolean;
  corrected: string;
  total: number;
}

export function findPages(query: string): SitePage[] {
  const words = wordsOf(query);
  if (!words.length || words.join('').length < 3) return [];
  return PAGES.filter(p => {
    const known = p.words.split(' ');
    return words.every(w => known.some(k => k.startsWith(w)));
  }).slice(0, MAX_PAGES);
}

/** A short list for the search window. The catalog page shows everything. */
export function quickSearch(index: SearchIndex, packs: Pack[], query: string): QuickResults {
  const pages = findPages(query);
  const {hits, packs: found, corrected} = search(index, query);
  const phrase = wordsOf(corrected || query).join('');
  const rank = (p: Pack) => {
    const title = wordsOf(p.title).join('');
    return title === phrase ? 0 : title.startsWith(phrase) ? 1 : title.includes(phrase) ? 2 : 3;
  };
  const ranked = packs.filter(p => found.has(p.id)).map(p => ({p, rank: rank(p)})).sort((a, b) => a.rank - b.rank || a.p.title.localeCompare(b.p.title));
  // A corrected guess is not worth showing next to a page that matches exactly what was typed.
  const guess = !!corrected && pages.length > 0;
  return {
    packs: guess ? [] : ranked.slice(0, MAX_PACKS).map(x => x.p),
    characters: guess ? [] : hits.slice(0, MAX_CHARACTERS),
    pages,
    packsFirst: !!ranked.length && ranked[0].rank < 2,
    corrected: guess ? '' : corrected,
    total: guess ? 0 : hits.length + ranked.length,
  };
}
