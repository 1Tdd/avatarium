import {useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {loadJson, useLibrary} from '../lib/data';
import {useSelection} from '../lib/selection';
import type {SearchEntry} from '../types';
import {formatCount, avatarCount} from '../lib/pcloud';
import {buildIndex, search} from '../lib/search';
import {PackCard} from '../components/PackCard';
import {Thumbnail} from '../components/Media';
import {BackgroundSwitch} from '../components/BackgroundSwitch';
import {entriesOn, useBackground} from '../lib/background';
import {Icon} from '../components/Icon';
import {PickButton} from '../components/PickButton';
import {Pagination} from '../components/Pagination';
import {ViewSwitch} from '../components/ViewSwitch';

const PAGE_SIZE = 24;
const FORMATS = [
  ['', 'Static & animated'],
  ['static', 'Static only'],
  ['animated', 'Includes animation'],
  ['full', 'Fully animated'],
] as const;
const SIZES = [
  ['', 'Any pack size'],
  ['small', 'Up to 10 avatars'],
  ['medium', '11 to 50 avatars'],
  ['large', 'More than 50'],
] as const;
const SORTS = [
  ['az', 'A–Z'],
  ['new', 'Newest first'],
  ['za', 'Z–A'],
  ['count', 'Most avatars'],
  ['few', 'Fewest avatars'],
  ['large', 'Largest download'],
  ['small', 'Smallest download'],
] as const;
const HITS_PREVIEW = 12;
const HITS_MAX = 60;

export default function Catalog() {
  const {catalog} = useLibrary();
  const selection = useSelection();
  const [params, setParams] = useSearchParams();
  const [allEntries, setSearchIndex] = useState<SearchEntry[] | null>(null);
  const on = useBackground();
  const searchIndex = useMemo(() => allEntries && entriesOn(allEntries, on), [allEntries, on]);
  const [searchError, setSearchError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const query = params.get('q') || '';
  const deferred = useDeferredValue(query);
  const platforms = params.getAll('platform');
  const format = params.get('format') || '';
  const sort = params.get('sort') || 'az';
  const size = params.get('size') || '';
  const [allHits, setAllHits] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    document.title = 'Explore Packs — Avatarium';
  }, []);

  // "/" jumps to the search field, like most catalogs.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!query || searchIndex) return;
    let active = true;
    setSearchError(false);
    loadJson<SearchEntry[]>('/data/search.json')
      .then(x => active && setSearchIndex(x))
      .catch(() => active && setSearchError(true));
    return () => {
      active = false;
    };
  }, [query, searchIndex, attempt]);

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'category') next.delete('universe');
    next.delete('page');
    setParams(next, {replace: true});
  }

  function togglePlatform(platform: string) {
    const next = new URLSearchParams(params);
    const values = platforms.includes(platform) ? platforms.filter(x => x !== platform) : [...platforms, platform];
    next.delete('platform');
    values.forEach(x => next.append('platform', x));
    next.delete('page');
    setParams(next, {replace: true});
  }

  const platformCounts = useMemo(
    () => Object.entries(catalog.packs.reduce<Record<string, number>>((o, p) => ((o[p.platform] = (o[p.platform] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]),
    [catalog],
  );
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of catalog.packs) counts.set(p.universe, (counts.get(p.universe) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [catalog]);
  // Categories have changed over time: an old link with an unknown one shows every pack.
  const asked = params.get('category') || params.get('universe') || '';
  const category = categories.some(([name]) => name === asked) ? asked : '';
  const index = useMemo(() => buildIndex(catalog.packs, searchIndex ?? []), [catalog, searchIndex]);
  const found = useMemo(() => (deferred.trim() ? search(index, deferred) : null), [index, deferred]);

  const {result, matches, hits} = useMemo(() => {
    const matches = new Map<string, string[]>();
    for (const x of found?.hits ?? []) {
      const list = matches.get(x.pack) ?? [];
      if (!list.includes(x.name)) list.push(x.name);
      matches.set(x.pack, list);
    }
    const filtered = catalog.packs.filter(
      p =>
        (!platforms.length || platforms.includes(p.platform)) &&
        (!category || p.universe === category) &&
        (!format || (format === 'full' ? p.animated === p.count : format === 'static' ? p.animated === 0 : p.animated > 0)) &&
        (!size || (size === 'small' ? p.count <= 10 : size === 'large' ? p.count > 50 : p.count > 10 && p.count <= 50)) &&
        (!found || found.packs.has(p.id) || matches.has(p.id)),
    );
    const order: Record<string, (a: typeof filtered[number], b: typeof filtered[number]) => number> = {
      za: (a, b) => b.title.localeCompare(a.title),
      new: (a, b) => b.added.localeCompare(a.added),
      count: (a, b) => b.count - a.count,
      few: (a, b) => a.count - b.count,
      large: (a, b) => b.bytes - a.bytes,
      small: (a, b) => a.bytes - b.bytes,
    };
    filtered.sort((a, b) => (order[sort]?.(a, b) || a.title.localeCompare(b.title)) || a.platform.localeCompare(b.platform));
    // Character matches follow the other filters; the search already put the closest names first.
    const shown = new Set(filtered.map(p => p.id));
    return {result: filtered, matches, hits: (found?.hits ?? []).filter(x => shown.has(x.pack))};
  }, [catalog, found, platforms.join('|'), category, format, sort, size]);
  // "General" says little under a character: the platform does.
  const packTitle = useMemo(() => new Map(catalog.packs.map(p => [p.id, /^(General|Other|Classics)$/.test(p.title) ? p.platform : p.title])), [catalog]);

  useEffect(() => setAllHits(false), [deferred]);

  const pages = Math.max(1, Math.ceil(result.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(params.get('page'))) || 1));
  const visible = result.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const searching = !!query && !searchIndex && !searchError;
  const fieldFilters = [category, format, size].filter(Boolean).length;
  const filtered = !!(query || platforms.length || fieldFilters);
  const avatars = result.reduce((n, p) => n + p.count, 0);
  const resultIds = result.map(p => p.id);
  const allAdded = resultIds.length > 0 && resultIds.every(id => selection.has(id));

  // Clearing the filters keeps the chosen order.
  function clearFilters() {
    setParams(sort === 'az' ? {} : {sort}, {replace: true});
  }

  function pageAddress(n: number) {
    const next = new URLSearchParams(params);
    if (n > 1) next.set('page', String(n));
    else next.delete('page');
    return `?${next}`;
  }

  return (
    <section className="page catalog-page">
      <header className="page-head">
        <p className="eyebrow">Explore</p>
        <h1>Find your universe.</h1>
        <p className="page-intro">{catalog.packCount} packs and {formatCount(catalog.imageCount)} avatars. Search a character, a show or a platform.</p>
        <ViewSwitch view="packs" />
      </header>

      <div className="catalog-tools">
        <div className="search-field">
          <Icon name="search" />
          <input ref={input} aria-label="Search characters, packs, franchises or platforms" type="search" placeholder="Search characters and packs…" value={query} onChange={e => update('q', e.target.value)} />
          <kbd aria-hidden="true">/</kbd>
        </div>
        <div className="chip-row" role="group" aria-label="Filter by platform">
          <button className={'chip' + (!platforms.length ? ' is-active' : '')} aria-pressed={!platforms.length} onClick={() => { const next = new URLSearchParams(params); next.delete('platform'); next.delete('page'); setParams(next, {replace: true}); }}>
            All
          </button>
          {platformCounts.map(([p, n]) => (
            <button key={p} className={'chip' + (platforms.includes(p) ? ' is-active' : '')} aria-pressed={platforms.includes(p)} onClick={() => togglePlatform(p)}>
              {p} <span>{n}</span>
            </button>
          ))}
        </div>
        <div className="results-toolbar">
          <p role="status" aria-live="polite">
            {searching ? 'Searching all characters…' : (<><strong>{result.length}</strong> {result.length === 1 ? 'pack' : 'packs'} · {avatarCount(avatars)}</>)}
          </p>
          <div className="toolbar-selects">
            {platforms.length && result.some(p => p.dark) ? <BackgroundSwitch /> : null}
            <button className={'button small filters-toggle ' + (fieldFilters ? 'selected' : 'ghost')} aria-expanded={filtersOpen} aria-controls="catalog-filters" onClick={() => setFiltersOpen(v => !v)}>
              <Icon name="filter" size={16} /> Filters{fieldFilters ? ` (${fieldFilters})` : ''}
            </button>
            <div id="catalog-filters" className={'filter-fields' + (filtersOpen ? ' is-open' : '')}>
              <label>
                <span>Category</span>
                <select aria-label="Category" value={category} onChange={e => update('category', e.target.value)}>
                  <option value="">All categories</option>
                  {categories.map(([name, n]) => <option key={name} value={name}>{name} ({n})</option>)}
                </select>
              </label>
              <label>
                <span>Format</span>
                <select aria-label="Format" value={format === 'mixed' ? 'animated' : format} onChange={e => update('format', e.target.value)}>
                  {FORMATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label>
                <span>Pack size</span>
                <select aria-label="Pack size" value={size} onChange={e => update('size', e.target.value)}>
                  {SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
            </div>
            <select aria-label="Sort packs" value={sort} onChange={e => update('sort', e.target.value === 'az' ? '' : e.target.value)}>
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {filtered ? <button className="text-link" onClick={clearFilters}>Reset</button> : null}
            {result.length && !searching ? (
              <button className={'button small ' + (allAdded ? 'selected' : 'ghost add-all')} aria-pressed={allAdded} onClick={() => (allAdded ? selection.removeMany(resultIds) : selection.addMany(resultIds))}>
                <Icon name={allAdded ? 'check' : 'plus'} size={16} />
                {allAdded ? (result.length === 1 ? 'Added' : filtered ? 'All added' : 'Whole library added') : result.length === 1 ? 'Add this pack' : filtered ? `Add all ${result.length}` : `Add all ${result.length} packs`}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {searchError ? (
        <div role="alert" className="notice">
          Character search is unavailable. Pack names and filters still work. <button className="text-link" onClick={() => setAttempt(x => x + 1)}>Retry</button>
        </div>
      ) : null}

      {found?.corrected ? (
        <p className="notice search-notice" role="status">
          Nothing matches “{deferred.trim()}”. Showing results for <strong>“{found.corrected}”</strong>. <Link className="text-link" to={`/request?name=${encodeURIComponent(deferred.trim())}`}>Request it instead</Link>
        </p>
      ) : null}

      {hits.length ? (
        <section className="character-hits" aria-label="Matching characters">
          <header>
            <h2>Characters <span>{formatCount(hits.length)}</span></h2>
            {hits.length > HITS_PREVIEW ? (
              <button className="text-link" aria-expanded={allHits} onClick={() => setAllHits(v => !v)}>
                {allHits ? 'Show fewer' : `Show ${hits.length > HITS_MAX ? `first ${HITS_MAX}` : `all ${hits.length}`}`}
              </button>
            ) : null}
          </header>
          <ul className="hit-grid">
            {hits.slice(0, allHits ? HITS_MAX : HITS_PREVIEW).map(x => (
              <li className="hit" key={x.id}>
                <Link to={`/packs/${x.pack}?avatar=${x.id}`}>
                  <Thumbnail avatar={x} size={128} alt="" />
                  <span className="hit-name">{x.name}</span>
                  <span className="hit-pack" title={packTitle.get(x.pack)}>{packTitle.get(x.pack)}</span>
                </Link>
                <PickButton compact avatar={{id: x.id, name: x.name, pack: x.pack}} />
              </li>
            ))}
          </ul>
          {allHits && hits.length > HITS_MAX ? <p className="small muted">Showing the first {HITS_MAX}. Add a word to narrow the search.</p> : null}
        </section>
      ) : null}

      {result.length ? <h2 className={hits.length ? 'results-heading' : 'sr-only'}>Packs</h2> : null}

      {!result.length && !searching ? (
        <div className="empty-state">
          <h2>No matching packs.</h2>
          <p>Try another name or clear your filters. Missing a show or a character? Tell us.</p>
          <div className="actions">
            <button className="button ghost" onClick={clearFilters}>Clear filters</button>
            <Link className="button ghost" to={query ? `/request?name=${encodeURIComponent(query)}` : '/request'}>Request a pack</Link>
          </div>
        </div>
      ) : (
        <div className="pack-grid">
          {visible.map(p => <PackCard key={p.id} pack={p} matches={matches.get(p.id)} />)}
        </div>
      )}

      <Pagination page={page} pages={pages} address={pageAddress} onGo={() => document.querySelector('.catalog-tools')?.scrollIntoView({block: 'start'})} />
    </section>
  );
}
