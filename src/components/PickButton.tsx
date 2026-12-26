import {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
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
  if (compact) {
    return (
      <button
        className={'pick-chip' + (picked ? ' is-picked' : '')}
        aria-pressed={picked}
        aria-label={picked ? `Remove ${avatar.name} from My Pack` : `Add ${avatar.name} to My Pack`}
        title={hint ?? (picked ? 'In My Pack' : 'Add to My Pack')}
        disabled={full}
        onClick={() => myPack.toggle(avatar)}
      >
        <Icon name={picked ? 'check' : 'plus'} size={16} />
      </button>
    );
  }
  return (
    <button className={'button ' + (picked ? 'selected' : primary ? '' : 'ghost')} aria-pressed={picked} disabled={full} title={hint} onClick={() => myPack.toggle(avatar)}>
      <Icon name={picked ? 'check' : 'plus'} size={18} /> {picked ? 'In My Pack' : 'Add to My Pack'}
    </button>
  );
}

/** Appears after the first avatar is picked on a page, so its new home is one tap away. */
export function PickBar() {
  const {avatars} = useMyPack();
  const first = useRef(avatars);
  const [closed, setClosed] = useState(false);
  useEffect(() => setClosed(false), [avatars]);
  if (closed || !avatars.length || avatars === first.current) return null;
  return (
    <div className="pick-bar">
      <p role="status"><strong>{avatarCount(avatars.length)}</strong> in My Pack</p>
      <Link className="button small" to="/selection">Open <Icon name="arrow" size={16} /></Link>
      <button className="icon-button" onClick={() => setClosed(true)} aria-label="Hide this message"><Icon name="close" size={18} /></button>
    </div>
  );
}
