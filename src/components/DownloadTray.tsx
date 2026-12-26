import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useLibrary} from '../lib/data';
import {downloads, isActive, useDownloads} from '../lib/downloads';
import type {Job} from '../lib/downloads';
import {focusNext} from '../lib/focus';
import {formatBytes} from '../lib/pcloud';
import {torboxReferralUrl} from '../lib/text';
import {Icon} from './Icon';
import {TorBoxMark} from './Logo';

const SUPPORT = 'avatarium-support-note';

/** "Don't show again" is remembered in this browser; just closing the message hides it for this visit. */
function useSupportNote() {
  const [hidden, setHidden] = useState(() => {
    try {
      return !!(localStorage.getItem(SUPPORT) || sessionStorage.getItem(SUPPORT));
    } catch {
      return false;
    }
  });
  function hide(forever: boolean) {
    setHidden(true);
    try {
      (forever ? localStorage : sessionStorage).setItem(SUPPORT, 'hidden');
    } catch {
      /* Private mode: it stays hidden until the page is loaded again. */
    }
  }
  return {hidden, hide};
}

const ended = (job: Job) => job.state === 'done' || job.state === 'handed';

/** One download. Only the latest finished pack explains the next step (guide), to keep the list short. */
function JobRow({job, guide, onClose}: {job: Job; guide?: string; onClose: () => void}) {
  const {config} = useLibrary();
  const percent = job.total ? Math.min(100, Math.floor((job.received / job.total) * 100)) : 0;
  const full = !!job.total && job.received >= job.total;
  const title = {
    waiting: 'Preparing your download…',
    running: full ? 'Putting the file together…' : 'Downloading…',
    done: 'Download complete',
    handed: 'Your browser is downloading it',
    failed: 'Download failed',
  }[job.state];
  return (
    <li className={`job is-${job.state}`}>
      <span className="job-mark" aria-hidden="true">
        <Icon name={job.state === 'done' ? 'check' : job.state === 'failed' ? 'close' : 'download'} size={18} />
      </span>
      <div className="job-body">
        <p className="job-title"><strong>{title}</strong>{job.state === 'running' && job.total ? <span>{percent}%</span> : null}</p>
        <p className="job-file" title={job.name}><span>{job.name}</span>{ended(job) && job.total ? ` · ${formatBytes(job.total)}` : ''}</p>
        {isActive(job) ? (
          <progress max={100} value={job.state === 'running' && job.total ? percent : undefined} aria-label={`Downloading ${job.name}`} />
        ) : null}
        {job.state === 'running' ? <p className="job-note">{formatBytes(job.received)}{job.total ? ` of ${formatBytes(job.total)}` : ''}</p> : null}
        {job.state === 'handed' ? <p className="job-note">It tells you when the file is complete.{guide ? ' Then extract it and upload the contents to your storage.' : ''}</p> : null}
        {job.state === 'done' && guide ? <p className="job-note">Next, extract it and upload the contents to your storage.</p> : null}
        {ended(job) ? (
          <p className="job-links">
            {guide ? <Link className="job-link" to={guide}>Show me how</Link> : null}
            {job.state === 'done' ? <button className="job-link" onClick={() => downloads.saveAgain(job.id)} title="If the file is not in your downloads">Save again</button> : null}
          </p>
        ) : null}
        {job.state === 'failed' ? (
          <p className="job-note">
            The file did not arrive complete, so nothing was saved. <button className="job-link" onClick={() => downloads.retry(job.id)}>Try again</button> or{' '}
            {job.direct
              ? <a className="job-link" href={job.direct} target="_blank" rel="noopener noreferrer">let your browser download it</a>
              : <a className="job-link" href={config.shareUrl} target="_blank" rel="noopener noreferrer">open the library on pCloud</a>}.
          </p>
        ) : null}
      </div>
      <button className="icon-button" onClick={e => { focusNext(e.currentTarget); onClose(); }} aria-label={isActive(job) ? `Cancel ${job.name}` : `Close the message about ${job.name}`} title={isActive(job) ? 'Cancel' : 'Close'}>
        <Icon name="close" size={18} />
      </button>
    </li>
  );
}

/** Follows every download across the site: progress, a clear finished message, and what to do next. */
export function DownloadTray() {
  const {jobs, said} = useDownloads();
  const {config} = useLibrary();
  const note = useSupportNote();
  const referral = torboxReferralUrl(config.torboxReferralUrl);
  const packs = jobs.filter(j => j.guide && ended(j));
  const latest = packs[packs.length - 1];
  const supporting = !!latest && !!referral && !note.hidden;
  function close(job: Job) {
    // Shown at most once per visit: it goes away together with the message it came with.
    if (supporting && packs.length === 1 && job === latest) note.hide(false);
    downloads.close(job.id);
    // The keyboard goes back to the page when the last message is closed.
    if (jobs.length === 1) document.querySelector<HTMLElement>('#main')?.focus({preventScroll: true});
  }
  return (
    <>
      <p className="sr-only" role="status">{said}</p>
      {jobs.length ? (
        <section className="download-tray" aria-label="Your downloads">
          <ul>{jobs.map(j => <JobRow key={j.id} job={j} guide={j === latest ? j.guide : undefined} onClose={() => close(j)} />)}</ul>
          {supporting ? (
            <aside className="tray-support" aria-label="Support this project">
              <TorBoxMark size={24} />
              <div>
                <p><strong>Enjoying Avatarium?</strong> If you use TorBox, starting your first plan with this referral link supports the site and gives you bonus days.</p>
                <p className="tray-actions">
                  <a className="text-link" href={referral} target="_blank" rel="noopener noreferrer">Support via TorBox <Icon name="external" size={14} /></a>
                  <button className="text-link quiet" onClick={() => note.hide(true)}>Don’t show again</button>
                </p>
              </div>
            </aside>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
