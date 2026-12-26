import type {Pack, SearchEntry} from '../types.ts';
import {normalize} from './text.ts';

/**
 * Character and pack search that forgives the way people type: hyphens and spaces do not matter
 * ("spiderman", "spider man" and "Spider-Man" are the same), words may come from the name and from the
 * pack ("stranger things eleven"), other known titles work ("la casa de papel"), and when nothing at
 * all is found a small typo is corrected ("pikatchu").
 */

/** Other names people type for something in the library. Left: normalized words. Right: what to search instead. */
const ALIASES: [string, string][] = [
  ['la casa de papel', 'money heist'],
  ['la casa di carta', 'money heist'],
  ['casa de papel', 'money heist'],
  ['haus des geldes', 'money heist'],
  ['kimetsu no yaiba', 'demon slayer'],
  ['shingeki no kyojin', 'attack on titan'],
  ['attacco dei giganti', 'attack on titan'],
  ['snk', 'attack on titan'],
  ['aot', 'attack on titan'],
  ['jjk', 'jujutsu kaisen'],
  ['tensura', 'that time i got reincarnated as a slime'],
  ['ore dake level up na ken', 'solo leveling'],
  ['kusuriya no hitorigoto', 'apothecary diaries'],
  ['tate no yuusha', 'rising of the shield hero'],
  ['jigokuraku', 'hells paradise'],
  ['kanojo okarishimasu', 'rent a girlfriend'],
  ['sono bisque doll', 'my dress up darling'],
  ['fumetsu no anata e', 'to your eternity'],
  ['sousou no frieren', 'frieren'],
  ['dbz', 'dragon ball'],
  ['el juego del calamar', 'squid game'],
  ['juego del calamar', 'squid game'],
  ['jeu du calamar', 'squid game'],
  ['oitnb', 'orange is the new black'],
  ['atla', 'avatar the last airbender'],
  ['lotr', 'rings of power'],
  ['gta 3', 'grand theft auto iii'],
  ['gta 4', 'grand theft auto iv'],
  ['gta 5', 'grand theft auto v'],
  ['gta 6', 'grand theft auto vi'],
  ['gta', 'grand theft auto'],
  ['rdr', 'red dead redemption'],
  ['rdr2', 'red dead redemption 2'],
  ['baby yoda', 'grogu'],
  ['k pop', 'kpop'],
  ['mercoledi', 'wednesday'],
  ['ps1', 'ps one'],
  ['psx', 'ps one'],
];

/** Words that say nothing about which character is meant. */
const FILLER = new Set(['the', 'a', 'an', 'of', 'and', 'from', 'in', 'on']);

const telling = (term: string) => term.length > 1 && !FILLER.has(term);

/** Lowercase words without accents or punctuation. Apostrophes join: "Hell's" is "hells". */
export const wordsOf = (s: string) => normalize(s).replace(/['’`]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** A text prepared once, so that thousands of names can be checked while someone types. */
interface Prepared {
  words: string[];
  joined: string;
  /** Where each word begins inside `joined`. */
  starts: Set<number>;
}

function prepare(s: string): Prepared {
  const words = wordsOf(s);
  const starts = new Set<number>();
  let at = 0;
  for (const w of words) {
    starts.add(at);
    at += w.length;
  }
  return {words, joined: words.join(''), starts};
}

/** One searched word: inside a word, or running over several from the start of one ("spiderman" in "Spider-Man"). */
function hasTerm(text: Prepared, term: string, whole: boolean) {
  // A single letter or digit has to be a word of its own, or almost everything would match.
  if (term.length === 1) return text.words.some(w => (whole ? w === term : w.startsWith(term)));
  if (text.words.some(w => w.includes(term))) return true;
  for (let i = text.joined.indexOf(term); i >= 0; i = text.joined.indexOf(term, i + 1)) if (text.starts.has(i)) return true;
  return false;
}

/** Packs write seasons in two ways, "S4" and "Season 4": both are found with either. */
const withSeasons = (title: string) => title.replace(/\b(?:S|Season )(\d+)\b/g, 'S$1 Season $1');

interface PackText {
  id: string;
  /** Title only: what a character search may lean on. */
  title: Prepared;
  /** Everything a pack can be found by. */
  all: Prepared;
}

export interface SearchIndex {
  packs: PackText[];
  entries: {entry: SearchEntry; name: Prepared; pack: Prepared}[];
  /** Every word of the library with how often it appears; made when a typo has to be corrected. */
  vocabulary?: Map<string, number>;
}

export function buildIndex(packs: Pack[], entries: SearchEntry[]): SearchIndex {
  const texts = packs.map(p => ({
    id: p.id,
    title: prepare(`${withSeasons(p.title)} ${p.platform}`),
    all: prepare(`${withSeasons(p.title)} ${p.platform} ${p.universe} ${p.franchises.join(' ')}`),
  }));
  const byId = new Map(texts.map(t => [t.id, t.title]));
  const none = prepare('');
  return {packs: texts, entries: entries.map(entry => ({entry, name: prepare(entry.name), pack: byId.get(entry.pack) ?? none}))};
}

/** The words to look for, with other known titles replaced. */
export function termsOf(query: string) {
  let text = ` ${wordsOf(query).join(' ')} `;
  // Longest first, so "gta 5" is not read as "gta" and a "5".
  for (const [from, to] of [...ALIASES].sort((a, b) => b[0].length - a[0].length)) {
    if (text.includes(` ${from} `)) {
      text = text.replace(` ${from} `, ` ${to} `);
      break;
    }
  }
  const terms = text.trim().split(' ').filter(Boolean);
  const useful = terms.filter(t => t !== 'and');
  return useful.length ? useful : terms;
}

export interface SearchResult {
  hits: SearchEntry[];
  packs: Set<string>;
  /** The words searched instead, when the typed ones were not found anywhere. */
  corrected: string;
}

/**
 * `byPack` also lists every character of a pack whose title matches; without it a character needs at
 * least one searched word in the name itself.
 */
function run(index: SearchIndex, terms: string[], whole: boolean, byPack: boolean) {
  const phrase = terms.join('');
  const scored: {entry: SearchEntry; score: number}[] = [];
  for (const {entry, name, pack} of index.entries) {
    const inName = terms.map(t => hasTerm(name, t, whole));
    if (!inName.every(Boolean)) {
      if (!terms.every((t, i) => inName[i] || hasTerm(pack, t, whole))) continue;
      if (!byPack) {
        // The title alone explains the search ("the boys"): that is a pack, not each of its characters.
        if (terms.every(t => hasTerm(pack, t, whole)) || !terms.some((t, i) => inName[i] && telling(t))) continue;
      }
      scored.push({entry, score: 1});
    } else {
      scored.push({entry, score: name.joined === phrase ? 5 : name.joined.startsWith(phrase) ? 4 : name.joined.includes(phrase) ? 3 : 2});
    }
  }
  scored.sort((a, b) => b.score - a.score);
  const packs = new Set(index.packs.filter(p => terms.every(t => hasTerm(p.all, t, whole))).map(p => p.id));
  return {hits: scored.map(x => x.entry), packs};
}

export function search(index: SearchIndex, query: string, {byPack = false} = {}): SearchResult {
  const terms = termsOf(query);
  if (!terms.length) return {hits: [], packs: new Set(), corrected: ''};
  const attempt = (list: string[]) => {
    let found = run(index, list, list.length > 1, byPack);
    // While a word is still being typed its first letter counts as a beginning.
    if (list.length > 1 && !found.hits.length && !found.packs.size && list.some(t => t.length === 1)) found = run(index, list, false, byPack);
    return found.hits.length || found.packs.size ? found : null;
  };
  const found = attempt(terms);
  if (found) return {...found, corrected: ''};
  if (index.entries.length) {
    // First a typo, then only the words that exist at all: "eren yeager" is simply "Eren" here.
    const fixed = correct(index, terms);
    const known = terms.filter(t => t.length > 1 && isKnown(index, t));
    for (const list of [fixed, known.length < terms.length && known.some(t => telling(t) && t.length > 2) ? known : null]) {
      const other = list && attempt(list);
      if (other) return {...other, corrected: list.join(' ')};
    }
  }
  return {hits: [], packs: new Set(), corrected: ''};
}

function vocabulary(index: SearchIndex) {
  if (!index.vocabulary) {
    const count = new Map<string, number>();
    const add = (w: string) => w.length > 2 && count.set(w, (count.get(w) ?? 0) + 1);
    const read = ({words}: Prepared) => {
      words.forEach(add);
      for (let i = 1; i < words.length; i++) if (words[i - 1].length + words[i].length <= 14) add(words[i - 1] + words[i]);
    };
    index.packs.forEach(p => read(p.all));
    index.entries.forEach(x => read(x.name));
    index.vocabulary = count;
  }
  return index.vocabulary;
}

const isKnown = (index: SearchIndex, term: string) => [...vocabulary(index).keys()].some(w => w.includes(term));

/** Replaces the words that exist nowhere in the library with the closest ones that do. */
function correct(index: SearchIndex, terms: string[]) {
  const known = [...vocabulary(index)];
  let changed = false;
  const fixed = terms.map(term => {
    const allowed = term.length < 4 ? 0 : term.length < 7 ? 1 : 2;
    if (!allowed || known.some(([w]) => w.includes(term))) return term;
    let best = '';
    let bestRank = Infinity;
    for (const [word, uses] of known) {
      if (Math.abs(word.length - term.length) > allowed) continue;
      const d = distance(term, word, allowed);
      if (d > allowed) continue;
      // The closest word wins; between equals, the one with the same first letter, then the more common.
      const rank = d * 10 + (word[0] === term[0] ? 0 : 5) - Math.min(uses, 100) / 100;
      if (rank < bestRank) {
        bestRank = rank;
        best = word;
      }
    }
    if (!best) return term;
    changed = true;
    return best;
  });
  return changed ? fixed : null;
}

/** Number of single-letter changes between two words, counting two swapped letters as one. */
function distance(a: string, b: string, limit: number) {
  let before: number[] = [];
  let previous = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > limit) return limit + 1;
    before = previous;
    previous = row;
  }
  return previous[b.length];
}
