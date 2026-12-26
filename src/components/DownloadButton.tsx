import type {ReactNode} from 'react';
import {useArchiveBytes, useLibrary} from '../lib/data';
import {downloads, hand, useDownloading, zipRequest} from '../lib/downloads';
import {fetchManifest, fullZip, libraryArchiveUrl} from '../lib/pcloud';
import {Icon} from './Icon';

/**
 * A link to a ZIP packed by pCloud. A plain click downloads it with progress and a finished message; the
 * address stays a normal link for everything else, such as copying it or opening it in a new tab.
 */
export function ZipButton({url, guide, className = 'button', children}: {url: string; guide?: string; className?: string; children: ReactNode}) {
  const busy = useDownloading(url);
  return (
    <a
      className={className}
      href={url}
      aria-busy={busy || undefined}
      onClick={e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        downloads.start(zipRequest(url, guide));
      }}
    >
      {busy ? 'Downloading…' : children}
    </a>
  );
}

export function ManifestButton({id, filename, label = 'Download manifest', className = 'button ghost'}: {id: number; filename: string; label?: string; className?: string}) {
  const {config} = useLibrary();
  const key = `manifest-${id}`;
  const busy = useDownloading(key);
  return (
    <button className={className} disabled={busy || !config.downloadsEnabled} onClick={() => downloads.start({key, name: filename, run: signal => fetchManifest(config, id, signal)})}>
      {!config.downloadsEnabled ? 'Unavailable' : busy ? 'Downloading…' : label}
    </button>
  );
}

/**
 * Downloads the complete library: the ready-made archive when there is one, otherwise a ZIP packed on
 * request. pCloud does not let a website read the archive, so the browser downloads it by itself.
 */
export function LibraryButton({className = 'button ghost block', label = 'Download ZIP'}: {className?: string; label?: string}) {
  const {config, catalog} = useLibrary();
  const bytes = useArchiveBytes();
  const packed = fullZip(config, catalog);
  const busy = useDownloading(packed);
  if (!config.downloadsEnabled) return <button className={className} disabled>Unavailable</button>;
  return (
    <a
      className={className}
      href={packed}
      aria-busy={busy || undefined}
      onClick={e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        const onRequest = zipRequest(packed, '/guide?path=manual&step=3');
        downloads.start({
          ...onRequest,
          total: bytes,
          run: async (signal, report) => {
            const ready = await libraryArchiveUrl(config).catch(() => '');
            if (signal.aborted) throw Error('Cancelled.');
            return ready ? hand(ready) : onRequest.run(signal, report);
          },
        });
      }}
    >
      {busy ? 'Starting download…' : label} <Icon name="download" size={16} />
    </a>
  );
}
