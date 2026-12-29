import {useState} from 'react';
import {Link} from 'react-router-dom';
import motion from '../content/motion.json';
import {formatCount} from '../lib/pcloud';
import {useLibrary} from '../lib/data';
import {Icon} from './Icon';

/** Visitors who save data get still pictures until they press play. */
const savesData = () => (navigator as Navigator & {connection?: {saveData?: boolean}}).connection?.saveData === true;

/** A few animated avatars, moving: small copies kept on the website (scripts/build-motion.py). */
export function InMotion() {
  const {catalog} = useLibrary();
  const [still, setStill] = useState(savesData);
  return (
    <section className="section spotlight in-column">
      <div>
        <p className="eyebrow">In motion</p>
        <h2>{formatCount(catalog.animatedCount)} avatars that move.</h2>
        <p>Animated packs bring a profile to life. Open any of them and play it full size right in the browser, before you add it.</p>
        <div className="actions">
          <Link className="button" to="/packs?format=animated">See animated packs <Icon name="arrow" size={18} /></Link>
          <button className="button ghost motion-toggle" onClick={() => setStill(v => !v)}>
            <Icon name={still ? 'play' : 'pause'} size={16} /> {still ? 'Play' : 'Pause'}
          </button>
        </div>
      </div>
      <ul className="motion-grid">
        {motion.map(a => (
          <li key={a.id}>
            <Link to={`/packs/${a.pack}?avatar=${a.id}`} title={a.name}>
              <picture>
                <source media="(prefers-reduced-motion: reduce)" srcSet={`/motion/${a.id}-still.webp`} />
                <img src={`/motion/${a.id}${still ? '-still' : ''}.webp`} alt={a.name} width={192} height={192} loading="lazy" decoding="async" draggable={false} />
              </picture>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
