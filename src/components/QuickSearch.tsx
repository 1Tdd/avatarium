import {forwardRef, useDeferredValue, useEffect, useImperativeHandle, useMemo, useRef, useState} from 'react';
import type {KeyboardEvent, ReactNode} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import type {SearchEntry} from '../types';
import {loadJson, useLibrary} from '../lib/data';
import {avatarCount} from '../lib/pcloud';
import {quickSearch, SHORTCUTS} from '../lib/quicksearch';
import {buildIndex} from '../lib/search';
import {Icon} from './Icon';
import type {IconName} from './Icon';
import {Thumbnail} from './Media';
import {entriesOn, useBackground} from '../lib/background';

const EXAMPLES = ['Joker', 'Eren', 'Eleven', 'Kratos', 'Stewie', 'Wednesday'];

export interface QuickSearchHandle {
  open: () => void;
}

/**
 * Search from any page: characters, packs and the pages of the website. It is always in the page, closed,
 * because phones only bring up the keyboard when the field gets the focus during the tap itself.
 */
export const QuickSearch = forwardRef<QuickSearchHandle>(function QuickSearch(_, ref) {
  const {catalog} = useLibrary();
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [used, setUsed] = useState(false);
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const wanted = useDeferredValue(query.trim());

  useImperativeHandle(ref, () => ({
    open() {
      if (document.querySelector('dialog[open]')) return;
      dialog.current?.showModal();
      input.current?.focus();
      input.current?.select();
      setUsed(true);
    },
  }));

  useEffect(() => {
    if (!used || entries) return;
    let on = true;
    setFailed(false);
    loadJson<SearchEntry[]>('/data/search.json').then(x => on && setEntries(x)).catch(() => on && setFailed(true));
    return () => {
      on = false;
    };
  }, [used, entries]);

  const on = useBackground();
  const index = useMemo(() => (used ? buildIndex(catalog.packs, entriesOn(entries ?? [], on)) : null), [used, catalog, entries, on]);
  const found = useMemo(() => (index && wanted ? quickSearch(index, catalog.packs, wanted) : null), [index, catalog, wanted]);
  const titles = useMemo(() => new Map(catalog.packs.map(p => [p.id, /^(General|Other|Classics)$/.test(p.title) ? p.platform : p.title])), [catalog]);
  const everything = `/packs?q=${encodeURIComponent(query.trim())}`;

  useEffect(() => setActive(-1), [wanted, entries]);
  useEffect(() => {
    if (active >= 0) options()[active]?.scrollIntoView({block: 'nearest'});
  }, [active]);

  const options = () => [...(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
  const close = () => dialog.current?.close();

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const count = options().length;
      // One place more than the results: the field itself.
      if (count) setActive(n => ((n + 1 + (e.key === 'ArrowDown' ? 1 : count)) % (count + 1)) - 1);
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const chosen = options()[active];
      if (chosen) chosen.click();
      else if (query.trim()) {
        close();
        navigate(everything);
      }
    }
  }

  let position = 0;
  const row = (key: string, to: string, picture: ReactNode, title: string, detail?: string) => {
    const at = position++;
    return (
      <Link key={key} id={`quick-${at}`} className={'quick-row' + (at === active ? ' is-active' : '')} role="option" aria-selected={at === active} tabIndex={-1} to={to} onClick={close}>
        {picture}
        <span className="quick-text">
          <span>{title}</span>
          {detail ? <small>{detail}</small> : null}
        </span>
        <Icon name="arrow" size={16} />
      </Link>
    );
  };
  const mark = (name: IconName) => <span className="quick-mark"><Icon name={name} size={18} /></span>;
  const group = (title: string, rows: ReactNode[]) =>
    rows.length ? (
      <div role="group" aria-label={title} key={title}>
        <p className="quick-title" aria-hidden="true">{title}</p>
        {rows}
      </div>
    ) : null;

  const packs = () => group('Packs', (found?.packs ?? []).map(p => row(p.id, `/packs/${p.id}`, <Thumbnail avatar={p.preview[0]} size={128} alt="" />, p.title, `${p.platform} · ${avatarCount(p.count)}`)));
  const characters = () => group('Characters', (found?.characters ?? []).map(x => row(x.id, `/packs/${x.pack}?avatar=${x.id}`, <span className="quick-face"><Thumbnail avatar={x} size={128} alt="" /></span>, x.name, titles.get(x.pack))));
  const nothing = !!found && !!entries && !found.total && !found.pages.length;

  return (
    <dialog className="quick-search" ref={dialog} aria-label="Search the library" onClick={e => e.target === e.currentTarget && close()}>
      <div className="quick-field">
        <Icon name="search" />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-label="Search characters, packs and pages"
          aria-expanded={!nothing}
          aria-controls="quick-results"
          aria-activedescendant={active >= 0 ? `quick-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder="Search a character, a show…"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button className="quick-close" onClick={close} aria-label="Close search"><span>Esc</span><Icon name="close" /></button>
      </div>
      {/* Touching the list puts the phone's keyboard away. */}
      <div className="quick-results" onTouchMove={() => input.current?.blur()}>
        {!found ? (
          <div className="quick-start">
            <p className="quick-title">Try</p>
            <div className="chip-row">
              {EXAMPLES.map(x => <button className="chip" key={x} onClick={() => { setQuery(x); input.current?.focus(); }}>{x}</button>)}
            </div>
          </div>
        ) : nothing ? (
          <div className="quick-start">
            <p>Nothing matches “{wanted}”.</p>
            <Link className="text-link" to={`/request?name=${encodeURIComponent(wanted)}`} onClick={close}>Request it</Link>
          </div>
        ) : found.corrected ? (
          <p className="quick-title">Showing results for “{found.corrected}”</p>
        ) : null}
        <div id="quick-results" ref={list} role="listbox" aria-label={found ? 'Results' : 'Pages'} hidden={nothing}>
          {found ? (
            <>
              {found.packsFirst ? <>{packs()}{characters()}</> : <>{characters()}{packs()}</>}
              {group('Pages', found.pages.map(p => row(p.to, p.to, mark(p.icon), p.title)))}
              {found.total ? row('all', everything, mark('search'), `See all results for “${query.trim()}”`) : null}
            </>
          ) : (
            group('Go to', SHORTCUTS.map(p => row(p.to, p.to, mark(p.icon), p.title)))
          )}
        </div>
      </div>
      <p className="quick-status sr-only" role="status">
        {found && entries ? (found.total ? `${found.total} results` : nothing ? 'No results' : '') : ''}
      </p>
      {used && !entries && wanted ? <p className="quick-note">{failed ? 'Character search is unavailable right now. Packs still work.' : 'Loading the characters…'}</p> : null}
      <p className="quick-hint" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> choose <kbd>Enter</kbd> open <kbd>Esc</kbd> close</p>
    </dialog>
  );
});
