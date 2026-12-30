import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import notes from '../content/news.json';
import {useLibrary} from '../lib/data';
import {dayName, newsDays, packsLine} from '../lib/news';
import type {NewsDay} from '../lib/news';
import {formatCount} from '../lib/pcloud';
import {useShare} from '../lib/useShare';
import {Icon} from '../components/Icon';
import {PackCard} from '../components/PackCard';

const PREVIEW = 6;

/** What changed in the library and on the website, day by day. The same list is published as a feed. */
export default function News() {
  const {catalog} = useLibrary();
  const days = useMemo(() => newsDays(catalog.packs, notes), [catalog]);
  const feed = useShare('Avatarium: what’s new', '/feed.xml');

  useEffect(() => {
    document.title = 'What’s New — Avatarium';
  }, []);

  return (
    <section className="page news-page">
      <header className="page-head">
        <p className="eyebrow">What’s new</p>
        <h1>Fresh faces.</h1>
        <p className="page-intro">New packs, corrections and new things you can do here, the latest first.</p>
      </header>

      <aside className="feed-card" aria-labelledby="feed-heading">
        <div>
          <h2 id="feed-heading">Hear about new packs</h2>
          <p className="muted">Add this address to any feed reader (RSS). No account, no email address.</p>
          {feed.state ? <p className="small share-note" role="status">{feed.state === 'copied' ? 'Address copied. Paste it in your feed reader.' : feed.address}</p> : null}
        </div>
        <div className="actions">
          <button className="button ghost" onClick={feed.share}><Icon name={feed.state === 'copied' ? 'check' : feed.sheet ? 'share' : 'copy'} size={18} /> {feed.sheet ? 'Share the feed' : 'Copy feed address'}</button>
          <a className="text-link" href="/feed.xml">Open the feed</a>
        </div>
      </aside>

      <ol className="news-list">
        {days.map(day => <Day key={day.date} day={day} />)}
      </ol>
    </section>
  );
}

function Day({day}: {day: NewsDay}) {
  const {catalog} = useLibrary();
  const [all, setAll] = useState(false);
  const shown = all ? day.packs : day.packs.slice(0, PREVIEW);
  return (
    <li>
      <h2><time dateTime={day.date}>{dayName(day.date)}</time></h2>
      <div className="news-day">
        {day.notes.length ? (
          <ul className="news-notes">
            {day.notes.map(n => (
              <li key={n.title}>
                <h3>{n.to ? <Link to={n.to}>{n.title} <Icon name="arrow" size={16} /></Link> : n.title}</h3>
                <p>{n.text}</p>
              </li>
            ))}
          </ul>
        ) : null}
        {day.first ? (
          <div className="news-first">
            <h3>Avatarium opens</h3>
            <p>The library starts with {formatCount(day.packs.length)} packs. <Link to="/packs">See all {formatCount(catalog.packCount)} of today</Link>.</p>
          </div>
        ) : day.packs.length ? (
          <>
            <h3 className="news-packs">{packsLine(day.packs)}</h3>
            <div className="pack-grid">
              {shown.map(p => <PackCard key={p.id} pack={p} />)}
            </div>
            {day.packs.length > PREVIEW ? (
              <button className="button ghost small" aria-expanded={all} onClick={() => setAll(v => !v)}>{all ? 'Show fewer' : `Show all ${day.packs.length} packs`}</button>
            ) : null}
          </>
        ) : null}
      </div>
    </li>
  );
}
