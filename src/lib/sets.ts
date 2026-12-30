import type {Pack, SearchEntry} from '../types.ts';

/** Who is in the picture, without the pose or the season: "S5 Amanda", "Amerie S3", "Luffy - Portrait" and "Asa 2" are Amanda, Amerie, Luffy and Asa. */
export const personOf = (name: string) =>
  name
    .replace(/^S\d+ /, '')
    .split(/ [-–—·] /)[0]
    .replace(/\s*[([].*$/, '')
    .replace(/ S\d+$/, '')
    .replace(/\s+\d+$/, '')
    .trim()
    .toLowerCase();

/** "Lionel" and "Lionel Higgins" are one person. */
const same = (a: string, b: string) => a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ');

const THINGS = /\b(logo|symbol|crest|emblem|title|key visual)\b/i;

/** The avatars of a pack, one for each different character. `order` decides which picture stands for whom. */
export function cast(entries: SearchEntry[], order: (list: SearchEntry[]) => SearchEntry[] = x => x) {
  const people: string[] = [];
  return order(entries.slice()).filter(x => {
    const person = personOf(x.name);
    if (!person || THINGS.test(x.name) || people.some(p => same(p, person))) return false;
    people.push(person);
    return true;
  });
}

/** Packs of a single show with enough different characters for everybody at home. */
export function packsForSets(packs: Pack[], byPack: Map<string, SearchEntry[]>, people: number) {
  return packs.filter(p => p.franchises.length === 1 && p.universe !== 'Mixed collections' && cast(byPack.get(p.id) ?? []).length >= people);
}
