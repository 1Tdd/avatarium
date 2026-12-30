import {useEffect, useRef, useState} from 'react';
import {Link, NavLink, Outlet, useLocation} from 'react-router-dom';
import {useCloud} from './CloudDialog';
import {useLibrary} from '../lib/data';
import {useSelection} from '../lib/selection';
import {useMyPack} from '../lib/mypack';
import {useScrollMemory} from '../lib/scroll';
import {torboxReferralUrl} from '../lib/text';
import {Icon} from './Icon';
import {PickBar} from './PickButton';
import {DownloadTray} from './DownloadTray';
import {LogoMark, TorBoxMark} from './Logo';
import {QuickSearch} from './QuickSearch';
import type {QuickSearchHandle} from './QuickSearch';

export function Layout() {
  const [menu, setMenu] = useState(false);
  const location = useLocation();
  const {config} = useLibrary();
  const cloud = useCloud();
  const selection = useSelection();
  const singles = useMyPack().avatars.length;
  const count = selection.ids.length + singles;
  const referralUrl = torboxReferralUrl(config.torboxReferralUrl);
  const quick = useRef<QuickSearchHandle>(null);
  useScrollMemory();

  // Ctrl+K or ⌘K anywhere, and "/" where the page has no field of its own for it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName);
      const slash = e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && !/^\/(packs|avatars)\/?$/.test(location.pathname);
      if (!slash && !((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k')) return;
      e.preventDefault();
      quick.current?.open();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [location.pathname]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenu(false);
      document.querySelector<HTMLElement>('.menu-toggle')?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menu]);

  useEffect(() => {
    setMenu(false);
    if (location.key !== 'default') document.querySelector<HTMLElement>('#main')?.focus({preventScroll: true});
  }, [location.pathname]);

  const section = location.pathname.split('/')[1];
  const opened = useRef(section);
  const moved = useRef(false);
  if (section !== opened.current) moved.current = true;

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="wordmark" to="/" aria-label="Avatarium home">
            <LogoMark />
            <strong>AVATARIUM</strong>
          </Link>
          <button className="header-search" onClick={() => { setMenu(false); quick.current?.open(); }} aria-label="Search the library" aria-keyshortcuts="Control+K Meta+K">
            <Icon name="search" size={18} /> <span>Search</span> <kbd aria-hidden="true">/</kbd>
          </button>
          <button className="menu-toggle" onClick={() => setMenu(v => !v)} aria-expanded={menu} aria-controls="site-nav">
            <span className="sr-only">{menu ? 'Close menu' : 'Open menu'}</span>
            <Icon name={menu ? 'close' : 'menu'} />
            {count && !menu ? <span className="menu-dot" aria-hidden="true" /> : null}
          </button>
          <nav id="site-nav" className={menu ? 'is-open' : ''} aria-label="Main navigation">
            <NavLink to="/packs" className={({isActive}) => (isActive || section === 'avatars' ? 'active' : '')}>Explore</NavLink>
            <NavLink to="/guide">Guide</NavLink>
            <NavLink to="/downloads">Downloads</NavLink>
            <NavLink to="/help">Help</NavLink>
            <NavLink to="/selection" className="nav-selection">
              <Icon name="stack" size={18} /> My selection
              <span className={'count-pill' + (count ? ' has-items' : '')} aria-label={`${selection.ids.length} packs and ${singles} single avatars selected`}>{count}</span>
            </NavLink>
            <button className="button small" onClick={cloud}>
              <Icon name="cloud" size={18} /> Add to pCloud
            </button>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} key={section} className={moved.current ? 'is-next' : undefined}>
        <Outlet />
      </main>
      <QuickSearch ref={quick} />
      <PickBar />
      <DownloadTray />
      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <Link className="wordmark" to="/">
              <LogoMark />
              <strong>AVATARIUM</strong>
            </Link>
            <p>An unofficial community project. Not affiliated with Jellyfin, pCloud{referralUrl ? ', TorBox' : ''} or the owners of the characters. All artwork and trademarks belong to their respective owners.</p>
          </div>
          <nav aria-label="Library">
            <h2>Library</h2>
            <Link to="/packs">Explore packs</Link>
            <Link to="/avatars">Browse avatars</Link>
            <Link to="/avatars?format=animated">Animated avatars</Link>
            <Link to="/new">What’s new</Link>
            <Link to="/preview">Who’s Watching preview</Link>
            <Link to="/selection">My selection</Link>
            <Link to="/downloads">Downloads</Link>
          </nav>
          <nav aria-label="Support">
            <h2>Support</h2>
            <Link to="/guide">Installation guide</Link>
            <Link to="/jellyfin">Without a special app</Link>
            <Link to="/help">Troubleshooting &amp; FAQ</Link>
            <Link to="/request">Request a pack</Link>
            <Link to="/about">About this library</Link>
            <Link to="/privacy">Privacy &amp; removal requests</Link>
            {referralUrl ? (
              <a href={referralUrl} target="_blank" rel="noopener noreferrer">
                <TorBoxMark size={16} /> Support via TorBox <Icon name="external" size={14} />
              </a>
            ) : null}
          </nav>
        </div>
      </footer>
    </>
  );
}
