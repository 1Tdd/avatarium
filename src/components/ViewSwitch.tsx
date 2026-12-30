import {Link, useSearchParams} from 'react-router-dom';
import {useLibrary} from '../lib/data';
import {formatCount} from '../lib/pcloud';

/** The two ways to look at the library. What is searched and filtered in one is kept in the other. */
export function ViewSwitch({view}: {view: 'packs' | 'avatars'}) {
  const {catalog} = useLibrary();
  const [params] = useSearchParams();
  const kept = new URLSearchParams();
  for (const key of ['q', 'platform', 'category']) params.getAll(key).forEach(x => x && kept.append(key, x));
  if (/^(animated|full)$/.test(params.get('format') ?? '')) kept.set('format', 'animated');
  const search = kept.size ? `?${kept}` : '';
  return (
    <nav className="view-switch" aria-label="View">
      <Link to={`/packs${search}`} aria-current={view === 'packs' ? 'page' : undefined}>Packs <span>{formatCount(catalog.packCount)}</span></Link>
      <Link to={`/avatars${search}`} aria-current={view === 'avatars' ? 'page' : undefined}>Avatars <span>{formatCount(catalog.imageCount)}</span></Link>
    </nav>
  );
}
