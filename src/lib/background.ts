import {useSyncExternalStore} from 'react';
import type {Avatar, Background, Catalog, Pack, PackDetail, SearchEntry} from '../types';

/**
 * Some packs come on two backgrounds: in colour, and on the dark grey of the service they come from.
 * The visitor chooses once and the whole site follows: covers, packs, search and downloads.
 * The choice is stored only in this browser.
 */
const KEY = 'avatarium-background';
const listeners = new Set<() => void>();
let cached: Background | null = null;

function read(): Background {
  if (cached) return cached;
  try {
    cached = localStorage.getItem(KEY) === 'dark' ? 'dark' : 'colour';
  } catch {
    cached = 'colour';
  }
  return cached;
}

// Another tab changed it.
if (typeof addEventListener === 'function') {
  addEventListener('storage', e => {
    if (e.key !== KEY && e.key !== null) return;
    cached = null;
    listeners.forEach(f => f());
  });
}

function subscribe(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

export const background = {
  set(next: Background) {
    if (next === read()) return;
    cached = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* Private mode: the choice simply lasts for this visit. */
    }
    listeners.forEach(f => f());
  },
};

export function useBackground() {
  return useSyncExternalStore(subscribe, read, read);
}

/** The pack with the folder, the manifest and the pictures of the chosen background. */
export function packOn<T extends Pack>(pack: T, on: Background): T {
  return on === 'dark' && pack.dark ? {...pack, ...pack.dark} : pack;
}

export function catalogOn(catalog: Catalog, on: Background): Catalog {
  return on === 'dark' && catalog.packs.some(p => p.dark) ? {...catalog, packs: catalog.packs.map(p => packOn(p, on))} : catalog;
}

export function detailOn(pack: PackDetail, on: Background): PackDetail {
  return on === 'dark' && pack.darkImages ? {...packOn(pack, on), images: pack.darkImages} : pack;
}

export function entriesOn(entries: SearchEntry[], on: Background): SearchEntry[] {
  return on === 'dark' ? entries.map(x => (x.dark ? {...x, id: x.dark, base: x.id} : x)) : entries;
}

/** Every picture of a pack, whatever its background: what the visitor saved earlier must always be found. */
export const allImages = (pack: PackDetail): Avatar[] => [...pack.images, ...(pack.darkImages ?? [])];
export const allEntries = (entries: SearchEntry[]): SearchEntry[] => [...entries, ...entriesOn(entries.filter(x => x.dark), 'dark')];

/** The same avatar keeps its place on the page when its background changes. */
export const sameAvatar = (a: {id: string; base?: string}) => a.base ?? a.id;
export const hasBackgrounds = (a: {dark?: unknown; base?: string}) => !!(a.dark || a.base);
