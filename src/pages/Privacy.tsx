import {useEffect} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {useLibrary} from '../lib/data';
import {contactEmail} from '../lib/text';
import {Icon} from '../components/Icon';

/** What the website knows about its visitors, and how an owner has artwork removed. */
export default function Privacy() {
  const {config} = useLibrary();
  const {hash} = useLocation();
  const email = contactEmail(config.contactEmail);
  useEffect(() => {
    document.title = 'Privacy & Removal Requests — Avatarium';
  }, []);
  // /privacy#removal opens on that section, after the layout has moved a new page to its top.
  useEffect(() => {
    if (hash !== '#removal') return;
    const timer = setTimeout(() => document.getElementById('removal')?.scrollIntoView(), 80);
    return () => clearTimeout(timer);
  }, [hash]);
  return (
    <section className="page prose-page">
      <header className="page-head">
        <p className="eyebrow">Privacy & removals</p>
        <h1>Nothing to sign, nothing tracked.</h1>
        <p className="page-intro">Avatarium has no accounts, no cookies, no analytics and no advertising. This page says what that means, and how to have artwork removed.</p>
      </header>

      <div className="prose-grid">
        <section>
          <h2>What stays in your browser</h2>
          <p>Your selected packs, your My Pack avatars and your Who’s Watching preview are saved in your own browser, so they are still there next time. So is the background you chose for the avatars that come on two, and your choice to hide a message. They are never sent to this website.</p>
          <p>To erase them, empty them on <Link to="/selection">My selection</Link> and on the <Link to="/preview">preview</Link>, or clear this site’s data in your browser.</p>
        </section>
        <section>
          <h2>What other services see</h2>
          <p>Pictures and downloads come from pCloud. Like any server on the internet, pCloud and the company hosting these pages receive your IP address and browser type when they answer you, and handle them under their own privacy policies.</p>
          <p>This project does not use that data to recognise or follow visitors.</p>
        </section>
        <section>
          <h2>When you write to us</h2>
          <p>The <Link to="/request">request form</Link> only prepares a text: nothing is sent until you send it yourself. Requests on GitHub are public, so leave out private details.</p>
          {email ? <p>Messages sent by email are read only to answer them.</p> : null}
        </section>
        <section>
          <h2>Links to other sites</h2>
          <p>Some links lead to pCloud, GitHub{config.torboxReferralUrl ? ' or TorBox' : ''}. {config.torboxReferralUrl ? 'The TorBox link is a referral: it tells TorBox that you came from here, and it supports the library. ' : ''}Nothing from those sites is loaded here until you open them, except the pictures served by pCloud.</p>
        </section>
      </div>

      <section className="callout removal" id="removal" aria-labelledby="removal-heading">
        <div>
          <p className="eyebrow">For rights holders</p>
          <h2 id="removal-heading">Ask for artwork to be removed</h2>
          <p>The characters and pictures belong to their owners. If something here is yours, or you act for its owner, ask for it to be taken down. Please say:</p>
          <ul>
            <li>which pack or picture it is, with a link if you can;</li>
            <li>that the work is yours, or for whom you are writing;</li>
            <li>how we can reach you, if we need to ask something.</li>
          </ul>
          <p>Once a request is confirmed, the pictures are removed from this website, from the shared pCloud folder and from the complete ZIP. Copies that people saved to their own storage earlier are out of our reach.</p>
          <h3>How long it takes</h3>
          <ul>
            <li><strong>Copyright:</strong> for a request sent to us the law sets no number of days, it asks for prompt action. Requests are handled without undue delay.</li>
            <li><strong>Your personal data,</strong> for example a picture of you or a message you sent: you get an answer without undue delay and within one month at the latest, as set by <a href="https://eur-lex.europa.eu/eli/reg/2016/679/oj" target="_blank" rel="noopener noreferrer">Article 12(3) of the GDPR</a>. Complex cases may take up to two more months; you would be told why within the first one.</li>
          </ul>
        </div>
        <div className="actions">
          <Link className="button" to="/request?type=removal">Start a removal request <Icon name="arrow" size={18} /></Link>
          {email ? <a className="button ghost" href={`mailto:${email}?subject=${encodeURIComponent('Avatarium: removal request')}`}>Write an email <Icon name="external" size={16} /></a> : null}
        </div>
      </section>
      <p className="small muted">Last updated: December 26, 2026.</p>
    </section>
  );
}
