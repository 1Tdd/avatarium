import type {Pack} from '../types.ts';

/** Something new on the website that is not a pack. */
export interface Note {
  date: string;
  title: string;
  text: string;
  to?: string;
}

export interface NewsDay {
  date: string;
  notes: Note[];
  packs: Pack[];
  /** The day the library opened, when most packs arrived together. */
  first: boolean;
}

/** Everything that is new, day by day, the latest first. Packs come from the catalog, the rest from content/news.json. */
export function newsDays(packs: Pack[], notes: Note[]): NewsDay[] {
  const first = packs.reduce((d, p) => (p.added < d ? p.added : d), packs[0]?.added ?? '');
  const days = [...new Set([...packs.map(p => p.added), ...notes.map(n => n.date)])].filter(d => d >= first).sort().reverse();
  return days.map(date => ({
    date,
    notes: notes.filter(n => n.date === date),
    packs: packs.filter(p => p.added === date).sort((a, b) => a.platform.localeCompare(b.platform) || a.title.localeCompare(b.title)),
    first: date === first,
  }));
}

/** "December 26, 2026", the same in every time zone. */
export const dayName = (date: string) => new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC'});

/** "3 new packs, 57 avatars" */
export function packsLine(packs: Pack[]) {
  const avatars = packs.reduce((n, p) => n + p.count, 0);
  return `${packs.length} new ${packs.length === 1 ? 'pack' : 'packs'}, ${avatars.toLocaleString('en-US')} ${avatars === 1 ? 'avatar' : 'avatars'}`;
}
