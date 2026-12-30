import type {Catalog} from '../types';

/** Letters that Unicode does not split into a plain letter and an accent. */
const PLAIN: Record<string, string> = {ł: 'l', ı: 'i', ø: 'o', đ: 'd', ß: 'ss', æ: 'ae', œ: 'oe'};

/** Lowercase without accents, so "Pokemon" finds "Pokémon" and "Stanislaw" finds "Stanisław". */
export const normalize = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[łıøđßæœ]/g, c => PLAIN[c]);

/** The same list in a new order, each time a different one. */
export function shuffled<T>(list: T[]) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Free space the complete library needs, in whole GB with a small margin: on the storage, and on a
 * computer that holds the ZIP and its extracted copy at the same time.
 */
export function librarySpace(catalog: Catalog) {
  const gb = ((catalog.imageBytes + catalog.globalManifestBytes) * 1.05) / 1e9;
  return {storage: Math.ceil(gb), local: Math.ceil(gb * 2)};
}

/**
 * Fills the library figures into the written guide and help texts, so they follow the catalog:
 * {packs}, {folders}, {jsons}, {storage} and {local}.
 */
export function fillCounts(text: string, catalog: Catalog) {
  const space = librarySpace(catalog);
  const values: Record<string, string> = {
    packs: String(catalog.packCount),
    folders: String(catalog.packCount),
    jsons: String(catalog.packCount + 1),
    storage: `${space.storage} GB`,
    local: `${space.local} GB`,
  };
  return text.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);
}

/** The configured contact address, or nothing when it is missing or not a plain email address. */
export const contactEmail = (value?: string) => (/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(value ?? '') ? value! : '');

/** Returns the configured TorBox referral link only when it is a valid HTTPS torbox.app URL. */
export function torboxReferralUrl(url?: string) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && (parsed.hostname === 'torbox.app' || parsed.hostname.endsWith('.torbox.app')) ? parsed.href : '';
  } catch {
    return '';
  }
}
