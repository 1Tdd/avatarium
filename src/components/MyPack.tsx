import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import type {Avatar, PackDetail} from '../types';
import {loadJson, useLibrary} from '../lib/data';
import {myPack, useMyPack, MAX_PACK_BYTES, MAX_PICKS} from '../lib/mypack';
import type {MyPack as Saved} from '../lib/mypack';
import {focusNext} from '../lib/focus';
import {BATCH_BYTES, DEFAULT_PACK_NAME, folderName} from '../lib/packfiles';
import {downloads, useDownloading} from '../lib/downloads';
import {fetchPictures, formatBytes, formatCount} from '../lib/pcloud';
import {encodeAvatars} from '../lib/share';
import {useShare} from '../lib/useShare';
import {Thumbnail} from './Media';
import {allImages} from '../lib/background';
import {Icon} from './Icon';

const LIST_PREVIEW = 24;
const JOB = 'my-pack';

/** The visitor's own pack: single avatars from any pack, saved as one ZIP that is built in the browser. */
export function MyPack({onEmptied}: {onEmptied: (before: Saved) => void}) {
  const {catalog, config} = useLibrary();
  const {title, avatars} = useMyPack();
  const [details, setDetails] = useState<Map<string, Avatar> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [gone, setGone] = useState(0);
  const [expanded, setExpanded] = useState(false);

  // Sizes and file names come from the current pack data, so an avatar corrected later is never out of date here.
  const sources = [...new Set(avatars.map(x => x.pack))].sort().join('|');
  useEffect(() => {
    let active = true;
    setFailed(false);
    const known = new Set(catalog.packs.map(p => p.id));
    Promise.all(sources.split('|').filter(id => known.has(id)).map(id => loadJson<PackDetail>(`/data/packs/${id}.json`)))
      .then(packs => {
        if (!active) return;
        const found = new Map(packs.flatMap(p => allImages(p).map(a => [a.id, a] as const)));
        const lost = avatars.filter(x => !found.has(x.id)).map(x => x.id);
        if (lost.length) {
          setGone(n => n + lost.length);
          myPack.remove(lost);
        }
        setDetails(found);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [sources, catalog, attempt]);

  const list = useMemo(() => avatars.map(x => details?.get(x.id)).filter((a): a is Avatar => !!a), [avatars, details]);
  const ready = list.length === avatars.length;
  const bytes = list.reduce((n, a) => n + a.bytes, 0);
  const tooBig = bytes > MAX_PACK_BYTES;
  const animated = list.filter(a => a.animated).length;
  const packTitle = title.trim() || DEFAULT_PACK_NAME;
  const folder = folderName(packTitle, catalog.packs.map(p => p.folder));
  const packs = useMemo(() => new Map(catalog.packs.map(p => [p.id, p.title])), [catalog]);
  const busy = useDownloading(JOB);
  const sharing = useShare('My Avatarium pack', `/selection?a=${encodeAvatars(avatars.map(x => x.id))}`);

  const download = () => downloads.start({
    key: JOB,
    name: `${folder}.zip`,
    guide: '/guide?path=selected&step=3',
    total: bytes,
    run: async (signal, report) => {
      const {buildPack} = await import('../lib/buildpack');
      const zip = await buildPack({
        folder,
        title: folder,
        avatars: list,
        fetchZip: (ids, onBytes) => fetchPictures(config, ids, BATCH_BYTES + 2e6, signal, onBytes),
        onProgress: n => report(n, bytes),
      });
      return new Blob([zip.buffer as ArrayBuffer], {type: 'application/zip'});
    },
  });

  return (
    <section className="my-pack" aria-labelledby="my-pack-heading">
      <header className="section-head">
        <div>
          <h2 id="my-pack-heading">My Pack</h2>
          <p className="muted">Single avatars from any pack, saved together as one new pack.</p>
        </div>
      </header>
      <div className="selection-layout">
        <div>
          {gone ? <p className="notice" role="status">{gone === 1 ? 'One avatar is' : `${gone} avatars are`} no longer in the library and {gone === 1 ? 'was' : 'were'} taken out of your pack.</p> : null}
          <ul className="avatar-grid pick-grid">
            {(expanded ? avatars : avatars.slice(0, LIST_PREVIEW)).map(x => (
              <li className="avatar" key={x.id}>
                <div className="avatar-tile">
                  <div className="avatar-face">
                    <Link className="avatar-button" to={`/packs/${x.pack}?avatar=${x.id}`} aria-label={`${details?.get(x.id)?.name ?? x.name}, from ${packs.get(x.pack) ?? 'the library'}`}>
                      <Thumbnail avatar={x} size={240} alt="" />
                    </Link>
                    <button className="pick-chip is-remove" onClick={e => { focusNext(e.currentTarget); myPack.remove([x.id]); }} aria-label={`Remove ${x.name} from My Pack`} title="Remove">
                      <Icon name="close" size={15} />
                    </button>
                  </div>
                </div>
                <p title={x.name}>{details?.get(x.id)?.name ?? x.name}</p>
              </li>
            ))}
          </ul>
          {avatars.length > LIST_PREVIEW ? (
            <div className="load-more">
              <button className="button ghost" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>{expanded ? 'Show fewer' : `Show all ${avatars.length} avatars`}</button>
            </div>
          ) : null}
        </div>
        <aside className="summary-card" aria-label="My Pack summary">
          <label className="pack-name">
            <span>Pack name</span>
            <input value={title} maxLength={40} placeholder={DEFAULT_PACK_NAME} onChange={e => myPack.rename(e.target.value)} />
          </label>
          <dl>
            <div><dt>Avatars</dt><dd>{formatCount(avatars.length)}{animated ? <span className="muted small"> · {formatCount(animated)} animated</span> : null}</dd></div>
            <div><dt>Size</dt><dd>{ready ? formatBytes(bytes) : '…'}</dd></div>
          </dl>
          {failed ? (
            <p className="small error-text" role="alert">The details of your avatars couldn’t load. <button className="text-link" onClick={() => setAttempt(n => n + 1)}>Try again</button></p>
          ) : null}
          <button className="button block" disabled={busy || !config.downloadsEnabled || !ready || !list.length || tooBig} onClick={download}>
            {busy ? 'Downloading…' : <><Icon name="download" size={18} /> Download My Pack</>}
          </button>
          {tooBig ? <p className="small error-text" role="alert">Your browser can build packs of up to {formatBytes(MAX_PACK_BYTES)}. Remove some animated avatars, or download their whole packs instead.</p> : null}
          <p className="small muted">The ZIP is put together in your browser, with its own manifest, ready for your Jellyfin app.{avatars.length >= MAX_PICKS ? ` It holds up to ${MAX_PICKS} avatars.` : ''}</p>
          <Link className="text-link" to="/guide?path=selected&step=3">How to add it <Icon name="arrow" size={18} /></Link>
          <button className="text-link" onClick={sharing.share}><Icon name="share" size={16} /> Share My Pack</button>
          {sharing.state ? <p className="small muted share-note" role="status">{sharing.state === 'copied' ? 'Link copied. Whoever opens it sees these avatars and can add them to a pack of their own.' : sharing.address}</p> : null}
          <button className="text-link danger" onClick={() => { setGone(0); onEmptied({title, avatars}); myPack.clear(); }}><Icon name="trash" size={16} /> Empty My Pack</button>
        </aside>
      </div>
    </section>
  );
}
