import {useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import type {Avatar, PackDetail, SearchEntry} from '../types';
import {loadJson, useLibrary, useResource} from '../lib/data';
import {filterAvatars, mixed, PICTURE_SIZES} from '../lib/browse';
import {buildIndex, search} from '../lib/search';
import {formatCount} from '../lib/pcloud';
import {myPack, useMyPack, MAX_PICKS} from '../lib/mypack';
import {Lightbox, Thumbnail} from '../components/Media';
import {BackgroundSwitch} from '../components/BackgroundSwitch';
import {allImages, entriesOn, sameAvatar, useBackground} from '../lib/background';
import {Icon} from '../components/Icon';
import {Pagination} from '../components/Pagination';
import {PickButton} from '../components/PickButton';
import {ViewSwitch} from '../components/ViewSwitch';

const PAGE_SIZE = 60;
const SORTS = [
  ['', 'Mixed'],
  ['new', 'Newest first'],
  ['az', 'A–Z'],
  ['sharp', 'Largest pictures'],
] as const;

/** Every avatar of the library, one by one instead of pack by pack. */
export default function Avatars() {
  const {catalog} = useLibrary();
  const {data, error, retry} = useResource<SearchEntry[]>('/data/search.json');
  const on = useBackground();
  const entries = useMemo(() => data && entriesOn(data, on), [data, on]);
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const picked = useMyPack().avatars;

  const query = params.get('q') || '';
  const deferred = useDeferredValue(query);
  const platforms = params.getAll('platform');
  const animated = params.get('format') === 'animated';
  const px = PICTURE_SIZES.some(([v]) => v && v === params.get('px')) ? params.get('px')! : '';
  const sort = params.get('sort') || '';
  const mix = params.get('mix') || catalog.version;

  useEffect(() => {
    document.title = 'Browse Avatars — Avatarium';
  }, []);

  // "/" jumps to the search field, like on the packs page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || document.querySelector('dialog[open]')) return;
      e.preventDefault();
      input.current?.focus();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  function change(edit: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(params);
    edit(next);
    next.delete('page');
    setParams(next, {replace: true});
  }
  const update = (key: string, value: string) => change(next => (value ? next.set(key, value) : next.delete(key)));
  const togglePlatform = (platform: string) =>
    change(next => {
      next.delete('platform');
      (platforms.includes(platform) ? platforms.filter(x => x !== platform) : [...platforms, platform]).forEach(x => next.append('platform', x));
    });

  const packs = useMemo(() => new Map(catalog.packs.map(p => [p.id, p])), [catalog]);
  const categoryNames = useMemo(() => new Set(catalog.packs.map(p => p.universe)), [catalog]);
  const asked = params.get('category') || '';
  const category = categoryNames.has(asked) ? asked : '';
  const index = useMemo(() => (entries ? buildIndex(catalog.packs, entries) : null), [catalog, entries]);
  const found = useMemo(() => (index && deferred.trim() ? search(index, deferred, {byPack: true}) : null), [index, deferred]);

  const {result, platformCounts, categoryCounts} = useMemo(() => {
    // A search keeps the closest names first; everything else is mixed, so one large pack does not fill the page.
    const base = found ? found.hits : entries ? mixed(entries, mix) : [];
    const size = Number(px) || 0;
    const count = (list: SearchEntry[], of: 'platform' | 'universe') => {
      const n = new Map<string, number>();
      for (const x of list) {
        const name = packs.get(x.pack)?.[of];
        if (name) n.set(name, (n.get(name) ?? 0) + 1);
      }
      return [...n].sort((a, b) => b[1] - a[1]);
    };
    const list = filterAvatars(base, packs, {platforms, category, animated, px: size});
    if (sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'sharp') list.sort((a, b) => b.px - a.px);
    if (sort === 'new') list.sort((a, b) => packs.get(b.pack)!.added.localeCompare(packs.get(a.pack)!.added));
    return {
      result: list,
      // The numbers beside each choice follow the other filters: they say what a click will show.
      platformCounts: count(filterAvatars(base, packs, {category, animated, px: size}), 'platform'),
      categoryCounts: count(filterAvatars(base, packs, {platforms, animated, px: size}), 'universe'),
    };
  }, [entries, found, packs, platforms.join('|'), category, animated, px, sort, mix]);

  const pages = Math.max(1, Math.ceil(result.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.get('page'))) || 1));
  const visible = useMemo(() => result.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [result, page]);
  const fieldFilters = [category, px].filter(Boolean).length;
  const filtered = !!(query || platforms.length || animated || fieldFilters);
  const inPack = useMemo(() => new Set(picked.map(x => x.id)), [picked]);
  const allPicked = result.length > 0 && result.length <= MAX_PICKS && result.every(x => inPack.has(x.id));
  const room = picked.length + result.filter(x => !inPack.has(x.id)).length <= MAX_PICKS;

  function clearFilters() {
    setParams(sort ? {sort} : {}, {replace: true});
  }
  function pageAddress(n: number) {
    const next = new URLSearchParams(params);
    if (n > 1) next.set('page', String(n));
    else next.delete('page');
    return `?${next}`;
  }

  // The full details of a picture live in its pack: they are read when it is opened, together with its neighbours.
  const [details, setDetails] = useState<Map<string, Avatar>>(new Map());
  useEffect(() => {
    if (open === null || !visible.length) return;
    let active = true;
    const near = [open, open + 1, open - 1].map(i => visible[(i + visible.length) % visible.length].pack);
    for (const id of new Set(near)) {
      loadJson<PackDetail>(`/data/packs/${id}.json`)
        .then(p => active && setDetails(known => (known.has(p.images[0]?.id) ? known : new Map([...known, ...allImages(p).map(a => [a.id, a] as const)]))))
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [open, visible]);
  const opened = useMemo(
    () => visible.map(x => ({...(details.get(x.id) ?? {id: x.id, name: x.name, path: '', bytes: 0, width: x.px, height: x.px, animated: x.animated, provisional: false}), pack: x.pack})),
    [visible, details],
  );
  // "General" says little under a character: the platform does.
  const packTitle = (id: string) => {
    const p = packs.get(id)!;
    return /^(General|Other|Classics)$/.test(p.title) ? p.platform : p.title;
  };

  return (
    <section className="page catalog-page avatars-page">
      <header className="page-head">
        <p className="eyebrow">Explore</p>
        <h1>Face by face.</h1>
        <p className="page-intro">All {formatCount(catalog.imageCount)} avatars, one by one. Press the <Icon className="in-text" name="plus" size={18} /> on the ones you like and take them home as a pack of your own.</p>
        <ViewSwitch view="avatars" />
      </header>

      <div className="catalog-tools">
        <div className="search-field">
          <Icon name="search" />
          <input ref={input} aria-label="Search avatars by character or show" type="search" placeholder="Search a character or a show…" value={query} onChange={e => update('q', e.target.value)} />
          <kbd aria-hidden="true">/</kbd>
        </div>
        <div className="chip-row" role="group" aria-label="Filter by platform">
          <button className={'chip' + (!platforms.length ? ' is-active' : '')} aria-pressed={!platforms.length} onClick={() => change(next => next.delete('platform'))}>All</button>
          {(entries ? platformCounts : []).map(([p, n]) => (
            <button key={p} className={'chip' + (platforms.includes(p) ? ' is-active' : '')} aria-pressed={platforms.includes(p)} onClick={() => togglePlatform(p)}>
              {p} <span>{formatCount(n)}</span>
            </button>
          ))}
          {platforms.filter(p => !platformCounts.some(([name]) => name === p)).map(p => (
            <button key={p} className="chip is-active" aria-pressed="true" onClick={() => togglePlatform(p)}>{p} <span>0</span></button>
          ))}
        </div>
        <div className="results-toolbar">
          <p role="status" aria-live="polite">{entries ? <><strong>{formatCount(result.length)}</strong> {result.length === 1 ? 'avatar' : 'avatars'}</> : error ? '' : 'Loading the avatars…'}</p>
          <div className="toolbar-selects">
            {platforms.length && result.some(x => x.dark) ? <BackgroundSwitch /> : null}
            <button className={'chip' + (animated ? ' is-active' : '')} aria-pressed={animated} onClick={() => update('format', animated ? '' : 'animated')}>
              <Icon name="play" size={12} /> Animated
            </button>
            <button className={'button small filters-toggle ' + (fieldFilters ? 'selected' : 'ghost')} aria-expanded={filtersOpen} aria-controls="avatar-filters" onClick={() => setFiltersOpen(v => !v)}>
              <Icon name="filter" size={16} /> Filters{fieldFilters ? ` (${fieldFilters})` : ''}
            </button>
            <div id="avatar-filters" className={'filter-fields' + (filtersOpen ? ' is-open' : '')}>
              <label>
                <span>Category</span>
                <select aria-label="Category" value={category} onChange={e => update('category', e.target.value)}>
                  <option value="">All categories</option>
                  {category && !categoryCounts.some(([name]) => name === category) ? <option value={category}>{category} (0)</option> : null}
                  {categoryCounts.map(([name, n]) => <option key={name} value={name}>{name} ({formatCount(n)})</option>)}
                </select>
              </label>
              <label>
                <span>Picture</span>
                <select aria-label="Picture size" value={px} onChange={e => update('px', e.target.value)}>
                  {PICTURE_SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
            </div>
            <select aria-label="Sort avatars" value={sort} onChange={e => update('sort', e.target.value)}>
              {SORTS.map(([v, l]) => <option key={v} value={v}>{!v && query ? 'Best match' : l}</option>)}
            </select>
            {!sort && !query && entries ? (
              <button className="button small ghost" onClick={() => update('mix', Math.random().toString(36).slice(2, 6))}>
                <Icon name="shuffle" size={16} /> Shuffle
              </button>
            ) : null}
            {filtered ? <button className="text-link" onClick={clearFilters}>Reset</button> : null}
            {filtered && result.length > 1 && result.length <= MAX_PICKS ? (
              <button
                className={'button small ' + (allPicked ? 'selected' : 'ghost add-all')}
                aria-pressed={allPicked}
                disabled={!allPicked && !room}
                title={!allPicked && !room ? `My Pack holds up to ${MAX_PICKS} avatars` : undefined}
                onClick={() => (allPicked ? myPack.remove(result.map(x => x.id)) : myPack.addMany(result))}
              >
                <Icon name={allPicked ? 'check' : 'plus'} size={16} /> {allPicked ? 'All in My Pack' : `Add all ${result.length} to My Pack`}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {found?.corrected ? (
        <p className="notice search-notice" role="status">
          Nothing matches “{deferred.trim()}”. Showing results for <strong>“{found.corrected}”</strong>. <Link className="text-link" to={`/request?name=${encodeURIComponent(deferred.trim())}`}>Request it instead</Link>
        </p>
      ) : null}

      <h2 className="sr-only">Avatars</h2>
      {error ? (
        <div className="empty-state">
          <h2>The avatars couldn’t load.</h2>
          <p role="alert">Check your connection, then try again. The packs are still one click away.</p>
          <div className="actions">
            <button className="button" onClick={retry}>Try again</button>
            <Link className="button ghost" to="/packs">Explore packs</Link>
          </div>
        </div>
      ) : !entries ? (
        <div className="avatar-grid" aria-busy="true">
          {Array.from({length: 24}, (_, i) => <div className="avatar skeleton" key={i}><div className="thumbnail is-loading" /><p>&nbsp;</p></div>)}
        </div>
      ) : !result.length ? (
        <div className="empty-state">
          <h2>No matching avatars.</h2>
          <p>Try another name or clear your filters. Missing a show or a character? Tell us.</p>
          <div className="actions">
            <button className="button ghost" onClick={clearFilters}>Clear filters</button>
            <Link className="button ghost" to={query ? `/request?name=${encodeURIComponent(query)}` : '/request'}>Request a pack</Link>
          </div>
        </div>
      ) : (
        <ul className="avatar-grid">
          {visible.map((x, i) => (
            <li className="avatar" key={sameAvatar(x)}>
              <div className="avatar-tile">
                <div className="avatar-face">
                  <button className="avatar-button" onClick={() => setOpen(i)} aria-label={`Preview ${x.name}, from ${packs.get(x.pack)!.title}${x.animated ? ', animated' : ''}`}>
                    <Thumbnail avatar={x} size={240} alt="" />
                    {x.animated ? <span className="badge badge-animated"><Icon name="play" size={11} /><span className="sr-only">Animated</span></span> : null}
                  </button>
                  <PickButton compact avatar={{id: x.id, name: x.name, pack: x.pack}} />
                </div>
              </div>
              <p title={x.name}>{x.name}</p>
              <Link className="avatar-from" to={`/packs/${x.pack}`} title={packs.get(x.pack)!.title}>{packTitle(x.pack)}</Link>
            </li>
          ))}
        </ul>
      )}

      <Pagination page={page} pages={pages} address={pageAddress} onGo={() => document.querySelector('.catalog-tools')?.scrollIntoView({block: 'start'})} />
      {open !== null && opened[open] ? <Lightbox avatars={opened} index={open} onIndex={setOpen} onClose={() => setOpen(null)} /> : null}
    </section>
  );
}
