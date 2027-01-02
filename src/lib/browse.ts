import type {Pack, SearchEntry} from '../types.ts';

/** Picture sizes worth asking for: the shorter side in pixels. */
export const PICTURE_SIZES = [
  ['', 'Any picture size'],
  ['200', '200 pixels or more'],
  ['300', '300 pixels or more'],
  ['500', '500 pixels or more'],
] as const;

/** A number made from a text: the same text always gives the same one. */
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * All avatars in a varied order: first one from every pack, then a second one, and so on, so that a pack
 * of a thousand pictures does not fill the page. The same seed gives the same order: pages stay put.
 */
export function mixed(entries: SearchEntry[], seed: string) {
  const packs = new Map<string, {entry: SearchEntry; order: number}[]>();
  for (const entry of entries) {
    const list = packs.get(entry.pack) ?? [];
    list.push({entry, order: hash(seed + (entry.base ?? entry.id))});
    packs.set(entry.pack, list);
  }
  const rows: {entry: SearchEntry; round: number; order: number}[] = [];
  for (const list of packs.values()) list.sort((a, b) => a.order - b.order).forEach((x, round) => rows.push({...x, round}));
  return rows.sort((a, b) => a.round - b.round || a.order - b.order).map(x => x.entry);
}

export interface BrowseFilters {
  platforms?: string[];
  category?: string;
  animated?: boolean;
  /** Shorter side of the picture, at least this many pixels. */
  px?: number;
}

export function filterAvatars(entries: SearchEntry[], packs: Map<string, Pack>, {platforms = [], category = '', animated = false, px = 0}: BrowseFilters) {
  return entries.filter(x => {
    const pack = packs.get(x.pack);
    return !!pack && (!animated || x.animated) && (!px || x.px >= px) && (!platforms.length || platforms.includes(pack.platform)) && (!category || pack.universe === category);
  });
}
