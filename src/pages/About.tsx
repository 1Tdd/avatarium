import {useEffect} from 'react';
import {Link} from 'react-router-dom';
import {useLibrary} from '../lib/data';
import {formatCount} from '../lib/pcloud';
import {torboxReferralUrl} from '../lib/text';
import {Icon} from '../components/Icon';
import {TorBoxMark} from '../components/Logo';

export default function About() {
  const {catalog, config} = useLibrary();
  const referralUrl = torboxReferralUrl(config.torboxReferralUrl);
  useEffect(() => {
    document.title = 'About the Library — Avatarium';
  }, []);
  return (
    <section className="page prose-page">
      <header className="page-head">
        <p className="eyebrow">About</p>
        <h1>A world of characters.</h1>
        <p className="page-intro">An unofficial community collection of {formatCount(catalog.imageCount)} pictures for personalising your Jellyfin profiles.</p>
      </header>
      <div className="prose-grid">
        <section>
          <h2>Find a picture that feels like you</h2>
          <p>Explore characters from film, television, anime and games. Browse by platform, search for a favourite character, and choose a classic portrait or an animated avatar.</p>
          <p>Collect individual packs into your own selection, or take the complete library. The installation guide covers saving the files and adding packs in your Jellyfin app.</p>
        </section>
        <section>
          <h2>Made for browsing</h2>
          <p>Small thumbnails keep the catalog light. Full-size animations play only when you ask for them. Descriptive labels help with pictures whose character identity is not confirmed.</p>
        </section>
        <section>
          <h2>Your library, on your storage</h2>
          <p>Images and downloads are served by pCloud. Save a copy to your account, or download the files and upload them to any WebDAV storage. Your Jellyfin app then reads the packs from there.</p>
          <p>This website never asks for your password or storage credentials, and uses no analytics or advertising scripts. Your selection is kept only in your browser. <Link to="/privacy">Privacy in detail</Link></p>
        </section>
        <section>
          <h2>Independent community project</h2>
          <p>This project is not affiliated with, endorsed by or operated by Jellyfin, pCloud{referralUrl ? ', TorBox,' : ','} or the owners of any depicted characters. Artwork and trademarks belong to their respective owners.</p>
          <p>If some of this artwork is yours and you want it removed, <Link to="/privacy#removal">ask here</Link>.</p>
        </section>
      </div>
      {referralUrl ? (
        <aside className="callout support-callout" aria-labelledby="support-heading">
          <div>
            <div className="support-header">
              <TorBoxMark size={40} />
              <div>
                <p className="eyebrow">Support this project</p>
                <h2 id="support-heading">Using TorBox with your Jellyfin app?</h2>
              </div>
            </div>
            <p>
              Avatarium runs without ads, accounts or tracking. If you also use <strong>TorBox</strong> as a companion WebDAV media source in your app, signing up for your first plan through this referral link gives you bonus days and supports the library.
            </p>
            <p className="small">
              TorBox’s WebDAV is read-only for media streaming — keep your avatar packs on pCloud or another writable WebDAV storage.
            </p>
          </div>
          <a className="button" href={referralUrl} target="_blank" rel="noopener noreferrer">
            Try TorBox <Icon name="external" size={16} />
          </a>
        </aside>
      ) : null}
      <div className="actions">
        <Link className="button" to="/packs">Explore packs <Icon name="arrow" size={18} /></Link>
        <Link className="button ghost" to="/guide">Installation guide</Link>
      </div>
    </section>
  );
}
