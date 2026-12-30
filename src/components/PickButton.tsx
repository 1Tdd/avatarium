import {useState} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {myPack, useMyPack, MAX_PICKS} from '../lib/mypack';
import type {PickedAvatar} from '../lib/mypack';
import {avatarCount} from '../lib/pcloud';
import {Icon} from './Icon';

/** Adds one avatar to the visitor's own pack: a small round button on a picture, or a full one with a label. */
export function PickButton({avatar, compact = false, primary = false}: {avatar: PickedAvatar; compact?: boolean; primary?: boolean}) {
  const {avatars} = useMyPack();
  const picked = avatars.some(x => x.id === avatar.id);
  const full = !picked && avatars.length >= MAX_PICKS;
  const hint = full ? `My Pack holds up to ${MAX_PICKS} avatars` : undefined;
  // Right after a click the check mark stays, although the pointer is still there: the cross is for the next visit.
  const [fresh, setFresh] = useState(false);
  if (compact) {
    return (
      <button
        className={'pick-chip' + (picked ? ' is-picked' : '') + (fresh ? ' is-fresh' : '')}
        aria-pressed={picked}
        aria-label={picked ? `Remove ${avatar.name} from My Pack` : `Add ${avatar.name} to My Pack`}
        title={hint ?? (picked ? 'Remove from My Pack' : 'Add to My Pack')}
        disabled={full}
        onClick={() => { setFresh(true); myPack.toggle(avatar); }}
        onPointerLeave={() => setFresh(false)}
      >
        <Icon className="pick-plus" name="plus" size={16} />
        <Icon className="pick-check" name="check" size={16} />
        <Icon className="pick-cross" name="close" size={15} />
      </button>
    );
  }
  return (
    <button className={'button ' + (picked ? 'selected' : primary ? '' : 'ghost')} aria-pressed={picked} disabled={full} title={hint} onClick={() => myPack.toggle(avatar)}>
      <Icon name={picked ? 'check' : 'plus'} size={18} /> {picked ? 'In My Pack' : 'Add to My Pack'}
    </button>
  );
}

const CLOSED = 'avatarium-pick-bar-closed';

/**
 * Follows the visitor through the pages where avatars are chosen, so My Pack is always one tap away, also
 * after going back or opening another pack. Closing it lasts until the pack changes again.
 */
export function PickBar() {
  const {pathname} = useLocation();
  const {avatars} = useMyPack();
  const now = avatars.map(x => x.id).join();
  const [closed, setClosed] = useState(() => {
    try {
      return sessionStorage.getItem(CLOSED);
    } catch {
      return null;
    }
  });
  function close() {
    setClosed(now);
    try {
      sessionStorage.setItem(CLOSED, now);
    } catch {
      /* Private mode: it stays closed until the page is loaded again. */
    }
  }
  const browsing = pathname === '/' || pathname === '/preview' || /^\/(packs|avatars)(\/|$)/.test(pathname);
  if (!browsing || !avatars.length || closed === now) return null;
  return (
    <aside className="pick-bar" aria-label="My Pack">
      <p role="status"><strong key={avatars.length}>{avatarCount(avatars.length)}</strong> in My Pack</p>
      <Link className="button small" to="/selection">Open <Icon name="arrow" size={16} /></Link>
      <button className="icon-button" onClick={close} aria-label="Hide this message"><Icon name="close" size={18} /></button>
    </aside>
  );
}
