import {useMemo, useState} from 'react';
import type {SearchEntry} from '../types';
import {useLibrary} from '../lib/data';
import {profiles, MAX_PROFILES} from '../lib/profiles';
import type {PreviewProfile} from '../lib/profiles';
import {cast, packsForSets} from '../lib/sets';
import {shuffled} from '../lib/text';
import {Icon} from './Icon';

const PEOPLE = [2, 3, 4, 5].filter(n => n <= MAX_PROFILES);

/** One show, one character each: fills the Who's Watching preview for the whole house. */
export function SetMaker({entries, current, wanted, onMade}: {entries: SearchEntry[]; current: PreviewProfile[]; wanted: string; onMade: () => void}) {
  const {catalog} = useLibrary();
  const byPack = useMemo(() => {
    const map = new Map<string, SearchEntry[]>();
    for (const x of entries) map.set(x.pack, [...(map.get(x.pack) ?? []), x]);
    return map;
  }, [entries]);
  const [people, setPeople] = useState(() => {
    const characters = cast(byPack.get(wanted) ?? []).length;
    return characters > 1 ? Math.min(4, characters) : 4;
  });
  const groups = useMemo(() => {
    const map = new Map<string, typeof catalog.packs>();
    for (const p of packsForSets(catalog.packs, byPack, people).sort((a, b) => a.title.localeCompare(b.title))) map.set(p.universe, [...(map.get(p.universe) ?? []), p]);
    return [...map].sort((a, b) => b[1].length - a[1].length);
  }, [catalog, byPack, people]);
  const all = groups.flatMap(([, list]) => list);
  // Two packs can share a title: the platform tells them apart.
  const titles = new Map<string, number>();
  all.forEach(p => titles.set(p.title, (titles.get(p.title) ?? 0) + 1));

  const [show, setShow] = useState(wanted);
  const chosen = all.some(p => p.id === show) ? show : '';
  const made = current.length > 1 && current.every(x => x.pack === current[0].pack) ? current[0].pack : '';

  function make() {
    const pack = chosen || shuffled(all.map(p => p.id))[0];
    // The names already written stay with their place at home; the characters change.
    const names = current.map(x => (x.label && x.label !== shortName(x.avatar) ? x.label : ''));
    const before = new Set(current.map(x => x.id));
    // Other faces first, so that pressing again really shows something else.
    const list = cast(byPack.get(pack)!, x => shuffled(x).sort((a, b) => Number(before.has(a.id)) - Number(before.has(b.id)))).slice(0, people);
    profiles.set(list.map((x, i) => ({id: x.id, avatar: x.name, pack: x.pack, label: names[i] || shortName(x.name)})));
    onMade();
  }

  return (
    <section className="set-maker" aria-labelledby="set-heading">
      <div>
        <h2 id="set-heading">A set for the whole house</h2>
        <p className="muted">One show, a different character for everybody.</p>
      </div>
      <form onSubmit={e => { e.preventDefault(); make(); }}>
        <fieldset className="people">
          <legend>People</legend>
          {PEOPLE.map(n => (
            <label key={n}><input type="radio" name="people" checked={people === n} onChange={() => setPeople(n)} /><span>{n}</span></label>
          ))}
        </fieldset>
        <label className="set-show">
          <span>Show</span>
          <select value={chosen} onChange={e => setShow(e.target.value)}>
            <option value="">Surprise us</option>
            {groups.map(([name, list]) => (
              <optgroup key={name} label={name}>
                {list.map(p => <option key={p.id} value={p.id}>{p.title}{titles.get(p.title)! > 1 ? ` (${p.platform})` : ''}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <button className="button" type="submit"><Icon name="shuffle" size={18} /> {made && (made === chosen || !chosen) ? 'Make another' : 'Make the set'}</button>
      </form>
    </section>
  );
}

const shortName = (name: string) => name.split(/ [-—·] /)[0].slice(0, 14);
