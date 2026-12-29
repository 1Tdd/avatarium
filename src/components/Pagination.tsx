import {Fragment} from 'react';
import {Link} from 'react-router-dom';
import {pagesToShow} from '../lib/pages';
import {Icon} from './Icon';

/** Numbered pages as real links: they can be opened in a new tab, shared, and reached with "back". */
export function Pagination({page, pages, address, onGo}: {page: number; pages: number; address: (n: number) => string; onGo: () => void}) {
  if (pages < 2) return null;
  const numbers = pagesToShow(page, pages);
  const step = (n: number, label: string, icon: 'back' | 'arrow') =>
    n < 1 || n > pages ? (
      <span className="button ghost is-disabled" aria-hidden="true"><Icon name={icon} size={18} /></span>
    ) : (
      <Link className="button ghost" to={address(n)} onClick={onGo} aria-label={label} rel={icon === 'back' ? 'prev' : 'next'}><Icon name={icon} size={18} /></Link>
    );
  return (
    <nav className="pagination" aria-label="Catalog pages">
      {step(page - 1, 'Previous page', 'back')}
      <ol>
        {numbers.map((n, i) => (
          <Fragment key={n}>
            {i && n - numbers[i - 1] > 1 ? <li className="page-gap" aria-hidden="true">…</li> : null}
            {/* On a phone only the first, the last and the current page have room next to the arrows. */}
            <li className={pages > 6 && n !== 1 && n !== pages && n !== page ? 'page-extra' : undefined}>
              <Link className="page-number" to={address(n)} onClick={onGo} aria-label={`Page ${n} of ${pages}`} aria-current={n === page ? 'page' : undefined}>{n}</Link>
            </li>
          </Fragment>
        ))}
      </ol>
      {step(page + 1, 'Next page', 'arrow')}
    </nav>
  );
}
