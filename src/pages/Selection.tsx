import {useEffect, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {encodeSelection, decodeSelection} from '../lib/share';
import {SharedPack} from '../components/SharedPack';
import {useShare} from '../lib/useShare';
import {useLibrary, useArchiveBytes} from '../lib/data';
import {useSelection} from '../lib/selection';
import {selectionZip, manifestsZip, manifestsZipFor, formatBytes, formatCount, avatarCount, SELECTION_ZIP_LIMIT} from '../lib/pcloud';
import {Thumbnail} from '../components/Media';
import {BackgroundSwitch} from '../components/BackgroundSwitch';
import {Icon} from '../components/Icon';
import {LibraryButton, ManifestButton, ZipButton} from '../components/DownloadButton';
import {MyPack} from '../components/MyPack';
import {PackPicks} from '../components/PackPicks';
import {myPack, useMyPack} from '../lib/mypack';
import {focusNext} from '../lib/focus';

const LIST_PREVIEW = 30;

export default function Selection() {
  const {catalog, config} = useLibrary();
  const archiveBytes = useArchiveBytes();
  const {packs, remove, clear, addMany, all} = useSelection();
  const singles = useMyPack().avatars.length;
  const [expanded, setExpanded] = useState(false);
  const sharing = useShare('My Avatarium selection', `/selection?s=${encodeSelection(catalog, packs.map(p => p.id))}`);
  const shareNote = sharing.state === 'copied' ? 'Link copied. Anyone who opens it can add these packs to their own selection.' : sharing.state === 'shown' ? sharing.address : '';
  const [params, setParams] = useSearchParams();
  // Emptying a list is one click, so it can be taken back until the page is left.
  const [undo, setUndo] = useState<{text: string; restore: () => void} | null>(null);
  const undoNotice = undo ? (
    <div className="notice undo-notice" role="status">
      <p>{undo.text}</p>
      <button className="button ghost small" onClick={() => { undo.restore(); setUndo(null); }}>Undo</button>
    </div>
  ) : null;
  function clearPacks(text: string) {
    const before = packs.map(p => p.id);
    setUndo({text, restore: () => { clear(); addMany(before); }});
    clear();
  }
  const singlesPack = <MyPack onEmptied={before => setUndo({text: `My Pack is empty: ${avatarCount(before.avatars.length)} removed.`, restore: () => myPack.restore(before)})} />;

  // A shared link never replaces the visitor's own selection without asking.
  const sharedIds = params.get('s') ? decodeSelection(catalog, params.get('s')!) : [];
  const current = new Set(packs.map(p => p.id));
  const sharedNew = sharedIds.filter(id => !current.has(id));
  const dismiss = () => setParams({}, {replace: true});
  const shared = params.get('a') ? <SharedPack value={params.get('a')!} onReplaced={before => setUndo({text: 'Your pack was replaced with the shared one.', restore: () => myPack.restore(before)})} onDone={dismiss} /> : params.get('s') ? (
    <div className="notice shared-notice" role="status">
      {!sharedIds.length ? (
        <p>This shared link does not match any pack in the library.</p>
      ) : !sharedNew.length ? (
        <p>You already have all {sharedIds.length} {sharedIds.length === 1 ? 'pack' : 'packs'} from this shared selection.</p>
      ) : (
        <p>
          <strong>Someone shared {sharedIds.length} {sharedIds.length === 1 ? 'pack' : 'packs'} with you.</strong>{' '}
          {packs.length ? `${sharedNew.length} ${sharedNew.length === 1 ? 'is' : 'are'} not in your selection yet.` : `Add ${sharedIds.length === 1 ? 'it' : 'them'} to start your selection.`}
        </p>
      )}
      <div className="actions">
        {sharedNew.length ? <button className="button small" onClick={() => { addMany(sharedNew); dismiss(); }}><Icon name="plus" size={16} /> Add {sharedNew.length === 1 ? 'it' : sharedNew.length === sharedIds.length ? 'them' : `the ${sharedNew.length} new`}</button> : null}
        {sharedNew.length && packs.length ? <button className="button ghost small" onClick={() => { clearPacks('Your selection was replaced with the shared one.'); addMany(sharedIds); dismiss(); }}>Replace mine</button> : null}
        <button className="text-link" onClick={dismiss}>Dismiss</button>
      </div>
    </div>
  ) : null;

  useEffect(() => {
    document.title = 'My Selection — Avatarium';
  }, []);

  const avatars = packs.reduce((n, p) => n + p.count, 0);
  const bytes = packs.reduce((n, p) => n + p.bytes + p.manifestBytes, 0);
  // pCloud builds each ZIP from the IDs in the URL, so very large selections are split into parts.
  const manifestParts = (list: {url: string; count: number}[]) =>
    list.map((part, i) => (
      <ZipButton className="button ghost block" key={i} url={part.url}>
        {list.length > 1 ? `Manifests only, part ${i + 1} of ${list.length} (ZIP)` : 'Manifests only (ZIP)'}
      </ZipButton>
    ));
  const parts = Array.from({length: Math.ceil(packs.length / SELECTION_ZIP_LIMIT)}, (_, i) => packs.slice(i * SELECTION_ZIP_LIMIT, (i + 1) * SELECTION_ZIP_LIMIT));
  const listed = expanded ? packs : packs.slice(0, LIST_PREVIEW);
  const addEverything = () => addMany(catalog.packs.map(p => p.id));

  if (!packs.length && singles) {
    return (
      <section className="page selection-page">
        <header className="page-head">
          <p className="eyebrow">My selection</p>
          <h1>Your own pack.</h1>
          {shared}
          <p className="page-intro">Only the avatars you picked, in one ZIP that is ready for your Jellyfin app. You can add whole packs too: press the <Icon className="in-text" name="plus" size={18} /> on any pack.</p>
        </header>
        {undoNotice}
        {singlesPack}
        <div className="actions after-grid">
          <Link className="button ghost" to="/packs">Explore packs <Icon name="arrow" size={18} /></Link>
        </div>
        <p className="small muted">Your selection is stored only in this browser.</p>
      </section>
    );
  }

  if (!packs.length) {
    return (
      <section className="page">
        <header className="page-head">
          <p className="eyebrow">My selection</p>
          <h1>{shared ? 'Shared with you.' : 'Nothing here yet.'}</h1>
          {shared}
          <p className="page-intro">Tap the <Icon className="in-text" name="plus" size={18} /> on any pack, or on single avatars inside a pack, to collect them here. Then download everything ready for your Jellyfin app. Want it all? Add the whole library in one go.</p>
        </header>
        {undoNotice}
        <div className="actions">
          <Link className="button large" to="/packs">Explore packs <Icon name="arrow" /></Link>
          <button className="button ghost large" onClick={addEverything}><Icon name="plus" /> Add all {catalog.packCount} packs</button>
        </div>
        <PackPicks title="Or start with one of these" />
      </section>
    );
  }

  return (
    <section className="page selection-page">
      <header className="page-head">
        <p className="eyebrow">My selection</p>
        <h1>{all ? 'The whole library.' : 'Your own library.'}</h1>
        <p className="page-intro">
          {singles
            ? 'The avatars you picked one by one, and the packs you chose whole. Each comes as a ZIP already laid out the way your Jellyfin app expects.'
            : all
            ? `All ${catalog.packCount} packs in one ZIP, packed by pCloud and downloaded straight to you — image folders and manifests already laid out the way your Jellyfin app expects.`
            : `${parts.length > 1 ? 'ZIPs' : 'One ZIP'} with only the packs you chose — image folders and manifests already laid out the way your Jellyfin app expects.`}
        </p>
      </header>

      {shared}
      {undoNotice}
      {singles ? singlesPack : null}
      {singles ? <header className="section-head packs-head"><h2>Whole packs</h2></header> : null}
      <div className="selection-layout">
        <div>
          <ul className="selection-list">
            {listed.map(p => (
              <li key={p.id}>
                <Link className="selection-art" to={`/packs/${p.id}`} tabIndex={-1} aria-hidden="true">
                  {p.preview[0] ? <Thumbnail avatar={p.preview[0]} size={128} alt="" /> : null}
                </Link>
                <div>
                  <h3><Link to={`/packs/${p.id}`}>{p.title}</Link></h3>
                  <p className="pack-meta">{p.platform} · {avatarCount(p.count)} · {formatBytes(p.bytes)}</p>
                </div>
                <button className="icon-button" onClick={e => { focusNext(e.currentTarget); remove(p.id); }} aria-label={`Remove ${p.title}`}>
                  <Icon name="close" size={18} />
                </button>
              </li>
            ))}
          </ul>
          {packs.length > LIST_PREVIEW ? (
            <div className="load-more">
              <button className="button ghost" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>
                {expanded ? 'Show fewer' : `Show all ${packs.length} packs`}
              </button>
            </div>
          ) : null}
        </div>

        <aside className="summary-card" aria-label="Selection summary">
          <dl>
            <div><dt>Packs</dt><dd>{packs.length}</dd></div>
            <div><dt>Avatars</dt><dd>{formatCount(avatars)}</dd></div>
            <div><dt>Approx. size</dt><dd>{formatBytes(all && archiveBytes ? archiveBytes : bytes)}</dd></div>
          </dl>
          {!all && packs.some(p => p.dark) ? <BackgroundSwitch /> : null}
          {!config.downloadsEnabled ? (
            <button className="button block" disabled>Downloads unavailable</button>
          ) : all ? (
            <LibraryButton className="button block" label="Download complete ZIP" />
          ) : parts.length === 1 ? (
            <ZipButton className="button block" url={selectionZip(config, packs)} guide="/guide?path=selected&step=3">
              <Icon name="download" size={18} /> Download selection ZIP
            </ZipButton>
          ) : (
            <div className="zip-parts">
              {parts.map((part, i) => (
                <ZipButton className={'button block' + (i ? ' ghost' : '')} key={i} url={selectionZip(config, part, i + 1)} guide="/guide?path=selected&step=3">
                  <Icon name="download" size={18} /> ZIP part {i + 1} of {parts.length} <span className="small">({part.length} packs)</span>
                </ZipButton>
              ))}
              <p className="small muted">Large selections come in {parts.length} parts. Extract them all into the same folder.</p>
            </div>
          )}
          {all ? (
            config.downloadsEnabled ? manifestParts(manifestsZip(config, catalog)) : null
          ) : packs.length > 1 ? (
            config.downloadsEnabled ? manifestParts(manifestsZipFor(config, packs)) : null
          ) : (
            <ManifestButton className="button ghost block" id={packs[0].manifestId} filename={packs[0].manifest} label="Manifest only" />
          )}
          <p className="small muted">
            {all
              ? <>The ZIP contains the <code>AVATARIUM</code> folder. Extract it and upload that folder to your storage. It is a single large file: your browser shows its progress and tells you when it is complete.</>
              : <>Extract the ZIP, then upload its contents into <code>AVATARIUM</code> on your storage. pCloud packs the archive on request, so it downloads as one file.</>}
          </p>
          <button className="text-link" onClick={sharing.share}><Icon name="share" size={16} /> Share this selection</button>
          {shareNote ? <p className="small muted share-note" role="status">{shareNote}</p> : null}
          {!all ? <button className="text-link" onClick={addEverything}><Icon name="plus" size={16} /> Add all {catalog.packCount} packs</button> : null}
          <Link className="text-link" to={all ? '/guide?path=manual&step=3' : '/guide?path=selected&step=3'}>{all ? 'Manual-upload guide' : 'Selected-packs guide'} <Icon name="arrow" size={18} /></Link>
          <button className="text-link danger" onClick={() => clearPacks(`Your selection is empty: ${packs.length} ${packs.length === 1 ? 'pack' : 'packs'} removed.`)}><Icon name="trash" size={16} /> Clear selection</button>
        </aside>
      </div>
      <p className="small muted">Your selection is stored only in this browser.</p>
    </section>
  );
}
