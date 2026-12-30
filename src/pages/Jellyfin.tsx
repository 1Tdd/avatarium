import {useEffect} from 'react';
import {Link} from 'react-router-dom';
import {GETAVATAR} from '../content/getavatar';
import {useLibrary} from '../lib/data';
import {CopyField} from '../components/CopyField';
import {Icon} from '../components/Icon';

/** For people whose app has no picture packs: Jellyfin's own profile picture, and the GetAvatar plugin. */
export default function Jellyfin() {
  const {catalog} = useLibrary();
  const packs = catalog.packs.filter(p => GETAVATAR.tooLargeIn.includes(p.title));
  useEffect(() => {
    document.title = 'Change Your Jellyfin Profile Picture — Avatarium';
  }, []);
  const show = (id: string) => () => document.getElementById(id)?.scrollIntoView({block: 'start', behavior: 'smooth'});

  return (
    <section className="page jellyfin-page">
      <header className="page-head">
        <p className="eyebrow">Jellyfin in the browser</p>
        <h1>No special app needed.</h1>
        <p className="page-intro">Every avatar here works in Jellyfin itself. Change just your own picture, or give everybody on your server a gallery to choose from.</p>
      </header>

      <div className="way-grid">
        <button className="way" onClick={show('picture')}>
          <Icon name="download" size={24} />
          <strong>Just my picture</strong>
          <span>Nothing to install. Two minutes, for any user.</span>
        </button>
        <button className="way" onClick={show('gallery')}>
          <Icon name="stack" size={24} />
          <strong>A gallery for everybody</strong>
          <span>With the free GetAvatar plugin. An administrator sets it up once.</span>
        </button>
        <Link className="way" to="/guide">
          <Icon name="cloud" size={24} />
          <strong>My app has picture packs</strong>
          <span>It shows Profile Pictures in its Settings: follow the installation guide.</span>
        </Link>
      </div>

      <section className="way-section" id="picture" aria-labelledby="picture-heading">
        <div>
          <h2 id="picture-heading">Change your own picture</h2>
          <ol className="instruction-list">
            <li>Find an avatar, open it and choose <strong>Download picture</strong>.</li>
            <li>Open your Jellyfin server in a web browser, click your picture or the user icon at the top right, then <strong>Profile</strong>. In Jellyfin 10.11 a <strong>Settings</strong> page opens in between.</li>
            <li>Choose <strong>Add Image</strong> and pick the file you downloaded. It is saved at once.</li>
            <li>You already have a picture? Choose <strong>Delete Image</strong> first: <strong>Add Image</strong> then takes its place.</li>
          </ol>
          <div className="actions">
            <Link className="button" to="/avatars">Find an avatar <Icon name="arrow" size={18} /></Link>
          </div>
        </div>
        <aside className="way-notes" aria-label="Good to know about your own picture">
          <h3>Good to know</h3>
          <ul>
            <li><strong>Animated avatars</strong> are kept as they are by Jellyfin, so they move in a web browser. In other apps it depends on the app.</li>
            <li><strong>On a TV</strong> the button is not there. Change the picture on a phone or a computer: it is the same account.</li>
            <li><strong>No button at all?</strong> Your administrator can keep users from changing their profile, and can set the picture for you.</li>
            <li><strong>The upload fails?</strong> A proxy in front of Jellyfin may only let small files through. In nginx the setting is <code>client_max_body_size</code>.</li>
          </ul>
        </aside>
      </section>

      <section className="way-section" id="gallery" aria-labelledby="gallery-heading">
        <div>
          <h2 id="gallery-heading">A gallery with GetAvatar</h2>
          <p className="muted">GetAvatar adds a gallery to the profile page of Jellyfin. You need Jellyfin {GETAVATAR.jellyfin} or later and an administrator account.</p>
          <h3>Install the plugin</h3>
          <ol className="instruction-list">
            <li>In Jellyfin open <strong>Dashboard → Plugins → Manage Repositories → New Repository</strong>.</li>
            <li>Type any name, and this as the <strong>Repository URL</strong>:
              <CopyField label="Address" value={GETAVATAR.repository} />
            </li>
            <li>Go back to <strong>Plugins</strong>, open <strong>GetAvatar</strong> and choose <strong>Install</strong>.</li>
            <li>Restart Jellyfin from the <strong>Dashboard</strong>.</li>
          </ol>
          <h3>Add the packs</h3>
          <ol className="instruction-list">
            <li>Download a pack here, or your whole selection, and extract the ZIP on your computer.</li>
            <li>In the <strong>Dashboard</strong> menu open <strong>GetAvatar</strong>, choose <strong>Add Folder</strong> and pick the folder with the pictures: the one with the name of the pack.</li>
            <li>A message says that some files were rejected: that is the pack’s <code>.json</code> file, which GetAvatar does not need. The pictures stay selected.</li>
            <li>Choose <strong>Upload</strong>. The pictures get a category with the name of the folder.</li>
            <li>Repeat for each pack, one folder at a time.</li>
          </ol>
          <h3>Choose a picture</h3>
          <p>Now every user opens <strong>Profile → Choose from Gallery</strong>, clicks a picture and confirms with <strong>Set as My Avatar</strong>.</p>
          <div className="actions">
            <Link className="button" to="/packs">Choose packs <Icon name="arrow" size={18} /></Link>
            <a className="button ghost" href={GETAVATAR.site} target="_blank" rel="noopener noreferrer">GetAvatar on GitHub <Icon name="external" size={16} /></a>
          </div>
        </div>
        <aside className="way-notes" aria-label="Good to know about GetAvatar">
          <h3>Good to know</h3>
          <ul>
            <li><strong>Up to 5 MB per picture.</strong> Only {GETAVATAR.tooLarge} avatars of this library are larger, all of them animated, in {packs.map((p, i) => <span key={p.id}>{i ? ' and ' : ''}<Link to={`/packs/${p.id}`}>{p.title}</Link></span>)}.</li>
            <li><strong>Add each folder once.</strong> A second time adds the same pictures again.</li>
            <li><strong>No gallery button?</strong> Reload the page and clear the browser’s cache. Some themes hide it.</li>
            <li><strong>An independent project.</strong> GetAvatar is not made by Avatarium or by the Jellyfin team. For problems with the plugin, write to its author on GitHub.</li>
          </ul>
        </aside>
      </section>
      <p className="small muted">Names of menus and buttons are the ones of Jellyfin 10.11 and 12 in English. They can change between versions.</p>
    </section>
  );
}
