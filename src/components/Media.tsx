import {useCallback, useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import type {Avatar, Catalog} from '../types';
import {useLibrary} from '../lib/data';
import {thumbUrl, loadAnimation, formatBytes, avatarDownloadUrl, savePicture} from '../lib/pcloud';
import {profiles, useProfiles, MAX_PROFILES} from '../lib/profiles';
import {useShare} from '../lib/useShare';
import {useSwipe} from '../lib/useSwipe';
import {Icon} from './Icon';
import {PickButton} from './PickButton';
import {BackgroundSwitch} from './BackgroundSwitch';
import {hasBackgrounds, sameAvatar} from '../lib/background';

type Status = 'loading' | 'loaded' | 'failed';

/** Pack covers saved on the website itself (public/covers, made by scripts/build-covers.py). */
const coverSets = new WeakMap<Catalog, Set<string>>();
function covers(catalog: Catalog) {
  let set = coverSets.get(catalog);
  if (!set) {
    set = new Set(catalog.packs.flatMap(p => p.preview.map(a => a.id)));
    coverSets.set(catalog, set);
  }
  return set;
}
export const COVER_SIZE = 240;
const PREVIEW_SIZE = 640;

/**
 * Square pCloud thumbnail with a shimmer placeholder. A failed preview retries once by itself and
 * again when the connection returns; `retry` adds a button where the thumbnail is not inside a link.
 * Pack covers come from the website; if one is missing, pCloud's thumbnail takes its place.
 */
export function Thumbnail({avatar, eager = false, size = 320, alt, retry = false}: {avatar: Pick<Avatar, 'id' | 'name'>; eager?: boolean; size?: number; alt?: string; retry?: boolean}) {
  const {config, catalog} = useLibrary();
  const img = useRef<HTMLImageElement>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);
  const [local, setLocal] = useState(true);
  // Changing background: the earlier picture stays underneath until the new one has faded in.
  const last = useRef('');
  const [under, setUnder] = useState('');
  const cover = local && size <= COVER_SIZE && covers(catalog).has(avatar.id);

  useEffect(() => {
    setAttempt(0);
    setLocal(true);
    setUnder(last.current);
    setStatus(img.current?.complete && img.current.naturalWidth ? 'loaded' : 'loading');
  }, [avatar.id, size]);

  useEffect(() => {
    if (!under || status !== 'loaded') return;
    const timer = setTimeout(() => setUnder(''), 500);
    return () => clearTimeout(timer);
  }, [under, status]);

  useEffect(() => {
    if (status !== 'failed') return;
    const again = () => {
      setAttempt(n => n + 1);
      setStatus('loading');
    };
    const timer = attempt === 0 ? setTimeout(again, 4000) : undefined;
    addEventListener('online', again);
    return () => {
      clearTimeout(timer);
      removeEventListener('online', again);
    };
  }, [status, attempt]);

  const src = cover ? `/covers/${avatar.id}.webp` : thumbUrl(config, avatar, size) + (attempt ? `&retry=${attempt}` : '');
  return (
    <div className={`thumbnail is-${status}`} style={under && status !== 'failed' ? {backgroundImage: `url("${under}")`} : undefined}>
      {status === 'failed' ? (
        <span className="media-error" role={retry ? undefined : 'img'} aria-label={retry ? undefined : `${alt || avatar.name}: preview unavailable`} title="The preview could not be loaded from pCloud">
          <Icon name="cloud" />
          <span className="media-error-text">No preview</span>
          {retry ? (
            <button className="button ghost small" onClick={() => { setAttempt(n => n + 1); setStatus('loading'); }}>
              Try again
            </button>
          ) : null}
        </span>
      ) : (
        <img
          ref={img}
          src={src}
          alt={alt ?? avatar.name}
          width={size}
          height={size}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          onLoad={() => { last.current = src; setStatus('loaded'); }}
          onError={() => (cover ? setLocal(false) : setStatus('failed'))}
        />
      )}
    </div>
  );
}

/** Full preview with keyboard navigation. Animations download only on request. */
export function Lightbox({avatars, index, onIndex, onClose, packId: ofAll}: {avatars: (Avatar & {pack?: string})[]; index: number; onIndex: (i: number) => void; onClose: () => void; packId?: string}) {
  const {config, catalog} = useLibrary();
  const preview = useProfiles();
  const avatar = avatars[index];
  // Avatars listed together may come from different packs, and their size may still be on its way.
  const packId = avatar.pack ?? ofAll;
  const packTitle = catalog.packs.find(p => p.id === packId)?.title ?? '';
  const known = avatar.bytes > 0;
  const dialog = useRef<HTMLDialogElement>(null);
  const abort = useRef<AbortController | null>(null);
  const urlRef = useRef<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<'' | 'busy' | 'done'>('');
  const current = useRef(avatar.id);
  current.current = avatar.id;
  const {share, state: link, address, sheet} = useShare(avatar.name, packId ? `/packs/${packId}?avatar=${avatar.id}` : '');
  const [from, setFrom] = useState<'' | 'from-left' | 'from-right'>('');

  async function save() {
    const mine = () => current.current === avatar.id;
    setSaving('busy');
    setError('');
    try {
      await savePicture(config, avatar);
      if (mine()) setSaving('done');
    } catch {
      // Second way: pCloud's own address, which the browser downloads by itself.
      try {
        location.assign(await avatarDownloadUrl(config, avatar));
      } catch {
        if (mine()) setError('The picture could not be downloaded. Please try again in a moment.');
      }
      if (mine()) setSaving('');
    }
  }

  const stop = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setUrl(null);
    setBusy(false);
  }, []);

  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    const hidden = () => document.hidden && stop();
    document.addEventListener('visibilitychange', hidden);
    return () => {
      trigger?.focus();
      document.removeEventListener('visibilitychange', hidden);
      abort.current?.abort();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, [stop]);

  // The back button or gesture closes the preview instead of leaving the page.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    history.pushState({...history.state, lightbox: true}, '');
    const onBack = () => close.current();
    addEventListener('popstate', onBack);
    return () => {
      removeEventListener('popstate', onBack);
      if (history.state?.lightbox) history.back();
    };
  }, []);

  // Moving to another avatar always stops the current animation.
  useEffect(() => {
    stop();
    setError('');
    setSaving('');
  }, [avatar.id, stop]);

  const go = useCallback((step: number) => {
    setFrom(step > 0 ? 'from-right' : 'from-left');
    onIndex((index + step + avatars.length) % avatars.length);
  }, [index, avatars.length, onIndex]);

  // The pictures before and after are fetched ahead, so moving on shows them at once.
  const ahead = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    if (avatars.length < 2) return;
    const timer = setTimeout(() => {
      ahead.current = [1, -1].map(step => {
        const img = new Image();
        img.src = thumbUrl(config, avatars[(index + step + avatars.length) % avatars.length], PREVIEW_SIZE);
        return img;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [avatars, index, config]);

  async function play() {
    stop();
    setError('');
    setBusy(true);
    const control = new AbortController();
    abort.current = control;
    const timer = setTimeout(() => control.abort(), 30000);
    try {
      const next = await loadAnimation(config, avatar, control.signal);
      if (control.signal.aborted) {
        URL.revokeObjectURL(next);
        return;
      }
      urlRef.current = next;
      setUrl(next);
    } catch {
      if (abort.current === control) setError(control.signal.aborted ? 'The preview timed out. You can try again.' : 'The animation could not be loaded. Please try again in a moment.');
    } finally {
      clearTimeout(timer);
      if (abort.current === control) setBusy(false);
    }
  }

  const many = avatars.length > 1;
  const swipe = useSwipe(many, go);

  // Arrow keys work wherever the focus is while the preview is open.
  useEffect(() => {
    if (!many) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [many, go]);

  const inPreview = preview.some(x => x.id === avatar.id);
  return (
    <dialog
      className="lightbox"
      ref={dialog}
      aria-labelledby="preview-title"
      onCancel={onClose}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <button className="icon-button close-button" onClick={onClose} aria-label="Close preview">
        <Icon name="close" />
      </button>
      <div className="lightbox-stage">
        {many ? (
          <button className="icon-button lightbox-nav" onClick={() => go(-1)} aria-label="Previous avatar">
            <Icon name="back" />
          </button>
        ) : null}
        <div className={`lightbox-media ${from}${many ? ' can-swipe' : ''}`} onAnimationEnd={() => setFrom('')} {...swipe}>
          {url ? (
            <img className="playing-image" src={url} alt={`${avatar.name}, animated preview`} onError={() => { stop(); setError('This browser could not display the animation.'); }} />
          ) : (
            <Thumbnail key={sameAvatar(avatar)} avatar={avatar} size={PREVIEW_SIZE} eager retry />
          )}
        </div>
        {many ? (
          <button className="icon-button lightbox-nav" onClick={() => go(1)} aria-label="Next avatar">
            <Icon name="arrow" />
          </button>
        ) : null}
      </div>
      <div className="lightbox-caption">
        <h2 id="preview-title">{avatar.name}</h2>
        <p className="small muted">
          {many ? `${index + 1} of ${avatars.length} · ` : ''}
          {known ? `${avatar.width}×${avatar.height} · ${formatBytes(avatar.bytes)} · ` : ''}{avatar.animated ? 'Animated' : 'Static'}
        </p>
        {avatar.pack ? <p className="small"><Link className="text-link" to={`/packs/${avatar.pack}`} replace>{packTitle} <Icon name="arrow" size={16} /></Link></p> : null}
        {avatar.provisional ? <p className="small muted">Descriptive label — the character identity is not confirmed.</p> : null}
      </div>
      {hasBackgrounds(avatar) ? <BackgroundSwitch /> : null}
      <div className="lightbox-controls">
        {avatar.animated && config.previewsEnabled ? (
          <button className="button" disabled={busy || !known} onClick={url ? stop : play}>
            <Icon name={url ? 'stop' : 'play'} />
            {busy ? 'Loading animation…' : url ? 'Stop' : 'Play animation'}
          </button>
        ) : null}
        {packId ? <PickButton avatar={{id: avatar.id, name: avatar.name, pack: packId}} primary={!avatar.animated} /> : null}
        {packId ? (
          <button
            className={'button ' + (inPreview ? 'selected' : 'ghost')}
            aria-pressed={inPreview}
            disabled={!inPreview && preview.length >= MAX_PROFILES}
            title={!inPreview && preview.length >= MAX_PROFILES ? `The preview holds ${MAX_PROFILES} profiles` : undefined}
            onClick={() => (inPreview ? profiles.remove(avatar.id) : profiles.add({id: avatar.id, name: avatar.name, pack: packId}))}
          >
            <Icon name={inPreview ? 'check' : 'plus'} size={18} /> {inPreview ? 'In Who’s Watching' : 'Try in Who’s Watching'}
          </button>
        ) : null}
        {config.downloadsEnabled ? (
          <button className="button ghost" disabled={saving === 'busy' || !known} onClick={save}>
            <Icon name={saving === 'done' ? 'check' : 'download'} size={18} /> {saving === 'busy' ? 'Downloading…' : saving === 'done' ? 'Picture saved' : 'Download picture'}
          </button>
        ) : null}
        {packId ? (
          <button className="button ghost" onClick={share}>
            <Icon name={link === 'copied' ? 'check' : sheet ? 'share' : 'link'} size={18} /> {link === 'copied' ? 'Link copied' : sheet ? 'Share' : 'Copy link'}
          </button>
        ) : null}
      </div>
      <p className="sr-only" role="status">{saving === 'done' ? 'Picture saved' : link === 'copied' ? 'Link copied' : ''}</p>
      {link === 'shown' ? <p className="small share-note center">{address}</p> : null}
      {avatar.animated && known && !url && !error ? <p className="small muted center">Plays only on request and downloads {formatBytes(avatar.bytes)}.</p> : null}
      {error ? <p role="alert" className="error-text center">{error}</p> : null}
      {packId && inPreview ? <p className="small center"><Link className="text-link" to="/preview" replace>See your Who’s Watching preview <Icon name="arrow" size={16} /></Link></p> : null}
      {packId ? <p className="small center lightbox-report"><Link className="muted" replace to={`/request?type=name&name=${encodeURIComponent(`${packTitle}, ${avatar.name}`)}`}>Wrong name or picture?</Link></p> : null}
    </dialog>
  );
}
