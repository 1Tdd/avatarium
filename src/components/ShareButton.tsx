import {useShare} from '../lib/useShare';
import {Icon} from './Icon';

/** One button that shares a page of the website and says so. */
export function ShareButton({title, path, label = 'Share'}: {title: string; path: string; label?: string}) {
  const {share, state, address} = useShare(title, path);
  return (
    <>
      <button className="button ghost" onClick={share}>
        <Icon name={state === 'copied' ? 'check' : 'share'} size={18} /> {state === 'copied' ? 'Link copied' : label}
      </button>
      <span className="sr-only" role="status">{state === 'copied' ? 'Link copied' : ''}</span>
      {state === 'shown' ? <p className="small share-note">{address}</p> : null}
    </>
  );
}
