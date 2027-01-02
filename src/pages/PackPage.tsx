import {useEffect, useMemo, useState} from 'react';
import {Link, useParams, useSearchParams} from 'react-router-dom';
import type {PackDetail} from '../types';
import {useLibrary, useResource} from '../lib/data';
import {packZip, thumbUrl, formatBytes, formatCount, avatarCount} from '../lib/pcloud';
import {Thumbnail, Lightbox} from '../components/Media';
import {PackCard, SelectButton, formatLabel} from '../components/PackCard';
import {Icon} from '../components/Icon';
import {PickButton} from '../components/PickButton';
import {buildIndex, search} from '../lib/search';
import {ManifestButton, ZipButton} from '../components/DownloadButton';
import {ShareButton} from '../components/ShareButton';
import {relatedPacks} from '../lib/related';
import {packsForSets} from '../lib/sets';
import {BackgroundSwitch} from '../components/BackgroundSwitch';
import {background, detailOn, sameAvatar, useBackground} from '../lib/background';

const PAGE_SIZE = 60;

export default function PackPage() {
  const {id} = useParams();
  const {catalog} = useLibrary();
  const exists = catalog.packs.some(p => p.id === id);
  useEffect(() => {
    if (!exists) document.title = 'Pack not found — Avatarium';
  }, [exists]);
  if (!exists) return <PackNotFound id={id ?? ''} />;
  return <PackContent key={id} id={id!} />;
}

/** An old or mistyped address: suggest the packs whose names share the most words with it. */
function PackNotFound({id}: {id: string}) {
  const {catalog} = useLibrary();
  // Platform words ("rockstar", "netflix") match too many packs to tell anything.
  const common = new Set(['the', 'and', 'season', ...catalog.packs.flatMap(p => p.platform.toLowerCase().split(/\W+/))]);
  const words = id.toLowerCase().split('-').filter(w => w.length > 2 && !common.has(w));
  const suggestions = catalog.packs
    .map(p => ({p, score: words.filter(w => p.id.split('-').includes(w)).length}))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.title.localeCompare(b.p.title))
    .slice(0, 6)
    .map(x => x.p);
  // The catalog search matches one phrase, so offer the most telling single word.
  const search = [...words].sort((a, b) => b.length - a.length)[0] ?? '';
  return (
    <section className="page">
      <header className="page-head">
        <p className="eyebrow">404</p>
        <h1>Pack not found.</h1>
        <p className="page-intro">It may have been renamed or removed.{suggestions.length ? ' Is it one of these?' : ''}</p>
      </header>
      {suggestions.length ? (
        <div className="pack-grid">
          <h2 className="sr-only">Similar packs</h2>
          {suggestions.map(p => <PackCard key={p.id} pack={p} />)}
        </div>
      ) : null}
      <div className="actions after-grid">
        <Link className="button" to={search ? `/packs?q=${encodeURIComponent(search)}` : '/packs'}>{search ? `Search “${search}”` : 'Explore packs'}</Link>
        <Link className="button ghost" to="/packs">All packs</Link>
      </div>
    </section>
  );
}

function PackContent({id}: {id: string}) {
  const {catalog, config} = useLibrary();
  const summary = catalog.packs.find(p => p.id === id)!;
  const {data, error, retry} = useResource<PackDetail>(`/data/packs/${id}.json`);
  const on = useBackground();
  const p = useMemo(() => data && detailOn(data, on), [data, on]);
  const [selected, setSelected] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [onlyAnimated, setOnlyAnimated] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [params, setParams] = useSearchParams();
  const wanted = params.get('avatar');

  // A link from the character search opens straight on that avatar.
  useEffect(() => {
    if (!p || !wanted) return;
    const index = p.images.findIndex(x => [x.id, x.dark, x.base].includes(wanted));
    if (index >= 0) {
      // The link names one picture: show it on the background it was shared with.
      if (p.images[index].id !== wanted) background.set(on === 'dark' ? 'colour' : 'dark');
      setQuery('');
      setOnlyAnimated(false);
      setLimit(n => Math.max(n, index + 1));
      setSelected(index);
    }
    setParams({}, {replace: true});
  }, [p, wanted]);

  useEffect(() => {
    document.title = `${summary.title} — Avatarium`;
  }, [summary]);

  const related = useMemo(() => relatedPacks(catalog.packs, summary), [catalog, summary]);

  const index = useMemo(() => (p ? buildIndex([], p.images.map(x => ({pack: p.id, id: x.id, name: x.name, animated: x.animated, px: Math.min(x.width, x.height)}))) : null), [p]);
  const filtered = useMemo(() => {
    const images = p?.images ?? [];
    const hits = index && query.trim() ? new Set(search(index, query).hits.map(x => x.id)) : null;
    return images.filter(x => (!hits || hits.has(x.id)) && (!onlyAnimated || x.animated));
  }, [p, index, query, onlyAnimated]);
  const shown = filtered.slice(0, limit);
  const canMakeSet = useMemo(() => !!p && packsForSets([summary], new Map([[p.id, p.images.map(x => ({pack: p.id, id: x.id, name: x.name, animated: x.animated, px: 0}))]]), 2).length > 0, [p, summary]);
  // The pictures in view are fetched as soon as the pointer reaches the switch, so the change is immediate.
  const fetchAhead = () => shown.slice(0, 30).forEach(a => { if (a.dark ?? a.base) new Image().src = thumbUrl(config, {id: (a.dark ?? a.base)!}, 240); });
  const mixed = summary.animated > 0 && summary.animated < summary.count;

  return (
    <section className="page pack-page">
      <nav aria-label="Breadcrumb" className="breadcrumb">
        <Link to="/packs">Explore</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/packs?platform=${encodeURIComponent(summary.platform)}`}>{summary.platform}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{summary.title}</span>
      </nav>

      <header className="pack-hero">
        <div className="pack-hero-art" aria-hidden="true">
          {summary.preview.slice(0, 3).map(a => <Thumbnail key={sameAvatar(a)} avatar={a} size={240} eager alt="" />)}
        </div>
        <div className="pack-hero-copy">
          <p className="eyebrow">{summary.platform} · {summary.universe}</p>
          <h1>{summary.title}</h1>
          <ul className="fact-row">
            <li><strong>{formatCount(summary.count)}</strong> {summary.count === 1 ? 'avatar' : 'avatars'}</li>
            <li>{formatLabel(summary)}</li>
            <li>{formatBytes(summary.bytes)}</li>
          </ul>
          {summary.dark ? <BackgroundSwitch onAhead={fetchAhead} /> : null}
          <div className="actions">
            {config.downloadsEnabled ? (
              <ZipButton url={packZip(config, summary)} guide="/guide?path=selected&step=3">
                <Icon name="download" size={18} /> Download pack
              </ZipButton>
            ) : (
              <button className="button" disabled>Download unavailable</button>
            )}
            <SelectButton pack={summary} />
            <ShareButton title={`${summary.title} avatars`} path={`/packs/${summary.id}`} />
          </div>
          <p className="small muted">The pack ZIP holds this image folder and its manifest <code>{summary.manifest}</code>. Already have the pictures? <ManifestButton className="inline-link" id={summary.manifestId} filename={summary.manifest} label="Get the manifest only" />. Building a set? Add packs to your selection, or press <Icon className="in-text" name="plus" size={14} /> on single avatars to collect them in a pack of your own.</p>
        </div>
      </header>

      {error ? (
        <div className="empty-state">
          <h2>The avatars couldn’t load.</h2>
          <p role="alert">{error}</p>
          <button className="button" onClick={retry}>Try again</button>
        </div>
      ) : !p ? (
        <div className="avatar-grid" aria-busy="true">
          {Array.from({length: Math.min(summary.count, 18)}, (_, i) => <div className="avatar skeleton" key={i}><div className="thumbnail is-loading" /><p>&nbsp;</p></div>)}
        </div>
      ) : (
        <>
          {p.count > 24 || mixed ? (
            <div className="pack-tools">
              {p.count > 24 ? (
                <div className="search-field compact">
                  <Icon name="search" size={18} />
                  <input type="search" aria-label="Search this pack" placeholder={`Search ${formatCount(p.count)} avatars…`} value={query} onChange={e => { setQuery(e.target.value); setLimit(PAGE_SIZE); }} />
                </div>
              ) : null}
              {mixed ? (
                <button className={'chip' + (onlyAnimated ? ' is-active' : '')} aria-pressed={onlyAnimated} onClick={() => { setOnlyAnimated(v => !v); setLimit(PAGE_SIZE); }}>
                  <Icon name="play" size={12} /> Animated only <span>{formatCount(p.animated)}</span>
                </button>
              ) : null}
              <p className="small muted" role="status">{filtered.length > limit ? `${formatCount(limit)} of ${avatarCount(filtered.length)} shown` : avatarCount(filtered.length)}</p>
            </div>
          ) : null}

          <ul className="avatar-grid">
            {shown.map((a, i) => (
              <li className="avatar" key={sameAvatar(a)}>
                <div className="avatar-tile">
                  <div className="avatar-face">
                    <button className="avatar-button" onClick={() => setSelected(i)} aria-label={`Preview ${a.name}${a.animated ? ', animated' : ''}`}>
                      <Thumbnail avatar={a} size={240} alt="" />
                      {a.animated ? <span className="badge badge-animated"><Icon name="play" size={11} /><span className="sr-only">Animated</span></span> : null}
                    </button>
                    <PickButton compact avatar={{id: a.id, name: a.name, pack: summary.id}} />
                  </div>
                </div>
                <p title={a.name}>{a.name}</p>
              </li>
            ))}
          </ul>

          {!filtered.length ? (
            <div className="empty-state">
              <h2>No matching avatars.</h2>
              <button className="button ghost" onClick={() => { setQuery(''); setOnlyAnimated(false); }}>Clear search</button>
            </div>
          ) : null}

          {filtered.length > limit ? (
            <div className="load-more">
              <button className="button ghost" onClick={() => setLimit(x => x + PAGE_SIZE * 2)}>
                Show more <span className="muted">({formatCount(filtered.length - limit)} left)</span>
              </button>
            </div>
          ) : null}
        </>
      )}

      {canMakeSet ? <p className="set-link"><Link className="text-link" to={`/preview?set=${summary.id}`}><Icon name="play" size={16} /> Make a set for the whole house</Link></p> : null}

      <section className="install-strip">
        <div>
          <h2>Use this pack in your Jellyfin app</h2>
          <p className="muted">Works with pCloud or any WebDAV storage your Jellyfin app can reach.</p>
        </div>
        <ol>
          <li><span aria-hidden="true">1</span><p>Extract the ZIP into your <code>AVATARIUM</code> folder.</p></li>
          <li><span aria-hidden="true">2</span><p>Upload the image folder and its <code>.json</code> side by side.</p></li>
          <li><span aria-hidden="true">3</span><p>In your Jellyfin app: <strong>Settings → Profile Pictures → Browse Server for Pictures</strong>.</p></li>
        </ol>
        <div className="install-links">
          <Link className="button ghost" to="/guide?path=selected">Step-by-step guide <Icon name="arrow" size={18} /></Link>
          <Link className="text-link" to="/jellyfin">Without a special app</Link>
        </div>
      </section>

      {related.length ? (
        <section className="section flush">
          <header className="section-head">
            <h2>More like this</h2>
            <Link className="text-link" to={`/packs?platform=${encodeURIComponent(summary.platform)}`}>All {summary.platform} packs <Icon name="arrow" size={18} /></Link>
          </header>
          <div className="pack-row is-four">
            <div className="pack-grid">
              {related.map(x => <PackCard key={x.id} pack={x} />)}
            </div>
          </div>
        </section>
      ) : null}

      <p className="small muted">Character names come from the source library; descriptive labels are not confirmed identities. Original filenames and manifest references are preserved.</p>

      {selected !== null && filtered[selected] ? <Lightbox avatars={filtered} index={selected} onIndex={setSelected} onClose={() => setSelected(null)} packId={summary.id} /> : null}
    </section>
  );
}
