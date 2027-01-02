import {useMemo} from 'react';
import type {SearchEntry} from '../types';
import {useLibrary, useResource} from '../lib/data';
import {avatarCount} from '../lib/pcloud';
import {myPack, useMyPack, MAX_PICKS} from '../lib/mypack';
import type {MyPack} from '../lib/mypack';
import {decodeAvatars} from '../lib/share';
import {Thumbnail} from './Media';
import {allEntries} from '../lib/background';
import {Icon} from './Icon';

const FACES = 12;

/** Avatars that arrived with a link. They join the visitor's own pack only when the visitor says so. */
export function SharedPack({value, onReplaced, onDone}: {value: string; onReplaced: (before: MyPack) => void; onDone: () => void}) {
  const {catalog} = useLibrary();
  const {data, error, retry} = useResource<SearchEntry[]>('/data/search.json');
  const mine = useMyPack();
  const sent = useMemo(() => {
    if (!data) return [];
    const known = new Map(allEntries(data).map(x => [x.id, x]));
    return decodeAvatars(value, MAX_PICKS).map(id => known.get(id)).filter((x): x is SearchEntry => !!x);
  }, [data, value]);
  const have = new Set(mine.avatars.map(x => x.id));
  const fresh = sent.filter(x => !have.has(x.id));
  const fits = mine.avatars.length + fresh.length <= MAX_PICKS;
  const from = [...new Set(sent.map(x => x.pack))].map(id => catalog.packs.find(p => p.id === id)?.title).filter(Boolean);
  const it = fresh.length === 1 ? 'it' : 'them';

  if (error) return (
    <div className="notice shared-notice" role="alert">
      <p>The shared avatars couldn’t load.</p>
      <div className="actions"><button className="button small" onClick={retry}>Try again</button><button className="text-link" onClick={onDone}>Dismiss</button></div>
    </div>
  );
  if (!data) return <div className="notice shared-notice" role="status"><p>Opening the shared avatars…</p></div>;
  return (
    <div className="notice shared-notice shared-pack" role="status">
      {!sent.length ? <p>This shared link does not match any avatar in the library.</p> : (
        <>
          <p>
            <strong>Someone shared {avatarCount(sent.length)} with you</strong>, from {from.slice(0, 3).join(', ')}{from.length > 3 ? ` and ${from.length - 3} more ${from.length === 4 ? 'pack' : 'packs'}` : ''}.{' '}
            {!fresh.length ? 'You already have all of them in My Pack.' : fresh.length < sent.length ? `${fresh.length} ${fresh.length === 1 ? 'is' : 'are'} not in your pack yet.` : ''}
          </p>
          <ul className="shared-faces">
            {sent.slice(0, FACES).map(x => <li key={x.id} title={x.name}><Thumbnail avatar={x} size={128} /></li>)}
            {sent.length > FACES ? <li className="more">+{sent.length - FACES}</li> : null}
          </ul>
          {fresh.length && !fits ? <p className="small">Together they would be more than the {MAX_PICKS} avatars My Pack can hold.</p> : null}
        </>
      )}
      <div className="actions">
        {fresh.length && fits ? <button className="button small" onClick={() => { myPack.addMany(fresh); onDone(); }}><Icon name="plus" size={16} /> Add {it} to My Pack</button> : null}
        {fresh.length && mine.avatars.length ? <button className="button ghost small" onClick={() => { onReplaced(mine); myPack.restore({title: mine.title, avatars: sent.map(({id, name, pack}) => ({id, name, pack}))}); onDone(); }}>Replace mine</button> : null}
        <button className="text-link" onClick={onDone}>Dismiss</button>
      </div>
    </div>
  );
}
