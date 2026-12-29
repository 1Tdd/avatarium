import {useMemo} from 'react';
import {useLibrary} from '../lib/data';
import {shuffled} from '../lib/text';
import {PackCard} from './PackCard';

/** Four packs to start from, on pages that would otherwise be empty. */
export function PackPicks({title}: {title: string}) {
  const {catalog} = useLibrary();
  const picks = useMemo(() => shuffled(catalog.packs.filter(p => p.preview.length >= 3)).slice(0, 4), [catalog]);
  return (
    <section className="section flush">
      <header className="section-head"><h2>{title}</h2></header>
      <div className="pack-row is-four">
        <div className="pack-grid">
          {picks.map(p => <PackCard key={p.id} pack={p} />)}
        </div>
      </div>
    </section>
  );
}
