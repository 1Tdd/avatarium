import type {Pack} from '../types';

/** "One Piece - Gear Five" and "One Piece" are the same series. */
const series = (franchise: string) => franchise.split(/ - |: /)[0].toLowerCase();

/**
 * Packs to show under a pack: the same franchise first, then its spin-offs, then the same category and platform. Among equals the
 * neighbours in the catalog win, so each page suggests different packs and not always the first of the alphabet.
 */
export function relatedPacks<T extends Pick<Pack, 'id' | 'platform' | 'universe' | 'franchises'>>(packs: T[], pack: T, limit = 4): T[] {
  const at = packs.findIndex(x => x.id === pack.id);
  const own = pack.franchises.map(series);
  const score = (x: T) => (x.franchises.some(f => pack.franchises.includes(f)) ? 8 : x.franchises.some(f => own.includes(series(f))) ? 4 : 0) + (x.universe === pack.universe ? 2 : 0) + (x.platform === pack.platform ? 1 : 0);
  const distance = (i: number) => {
    const d = Math.abs(i - at);
    return Math.min(d, packs.length - d);
  };
  return packs
    .map((x, i) => ({x, score: score(x), distance: distance(i)}))
    .filter(r => r.x.id !== pack.id && r.score > 0)
    .sort((a, b) => b.score - a.score || a.distance - b.distance)
    .slice(0, limit)
    .map(r => r.x);
}
