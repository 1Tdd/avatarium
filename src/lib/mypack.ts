import {useSyncExternalStore} from 'react';
import {DEFAULT_PACK_NAME} from './packfiles';

/** One avatar the visitor picked for a pack of their own. Stored only in this browser. */
export interface PickedAvatar {
  id: string;
  name: string;
  pack: string;
}

export interface MyPack {
  title: string;
  avatars: PickedAvatar[];
}

export const MAX_PICKS = 150;
/** The ZIP is built in the browser's memory, so its size has a limit. */
export const MAX_PACK_BYTES = 200e6;
const KEY = 'avatarium-my-pack';
const listeners = new Set<() => void>();
let cached: MyPack | null = null;

function read(): MyPack {
  if (cached) return cached;
  cached = {title: DEFAULT_PACK_NAME, avatars: []};
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || 'null');
    const seen = new Set<string>();
    if (value && Array.isArray(value.avatars)) {
      cached = {
        title: typeof value.title === 'string' ? value.title.slice(0, 40) : DEFAULT_PACK_NAME,
        avatars: value.avatars
          .filter((x: PickedAvatar) => x && typeof x.id === 'string' && /^\d+$/.test(x.id) && typeof x.name === 'string' && typeof x.pack === 'string' && !seen.has(x.id) && seen.add(x.id))
          .slice(0, MAX_PICKS),
      };
    }
  } catch {
    /* Unreadable: start with an empty pack. */
  }
  return cached!;
}

function write(next: MyPack) {
  cached = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* Private mode: the pack simply lasts for this visit. */
  }
  listeners.forEach(f => f());
}

// Another tab changed the pack.
addEventListener('storage', e => {
  if (e.key !== KEY && e.key !== null) return;
  cached = null;
  listeners.forEach(f => f());
});

function subscribe(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

export const myPack = {
  addMany(more: PickedAvatar[]) {
    const {title, avatars} = read();
    const known = new Set(avatars.map(x => x.id));
    write({title, avatars: [...avatars, ...more.filter(x => !known.has(x.id)).map(({id, name, pack}) => ({id, name, pack}))].slice(0, MAX_PICKS)});
  },
  remove: (ids: string[]) => write({...read(), avatars: read().avatars.filter(x => !ids.includes(x.id))}),
  toggle(x: PickedAvatar) {
    if (read().avatars.some(a => a.id === x.id)) myPack.remove([x.id]);
    else myPack.addMany([x]);
  },
  rename: (title: string) => write({...read(), title: title.slice(0, 40)}),
  restore: (pack: MyPack) => write(pack),
  clear: () => write({title: DEFAULT_PACK_NAME, avatars: []}),
};

export function useMyPack() {
  return useSyncExternalStore(subscribe, read, read);
}
