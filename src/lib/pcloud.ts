import type {Avatar, Config, Pack, Catalog} from '../types';

export function apiUrl(c: Config, method: string, params: Record<string, string | number> = {}) {
  const url = new URL(method, c.apiOrigin + '/');
  url.search = new URLSearchParams({
    code: c.shareCode,
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
  })
    .toString()
    // Keep ID lists compact: pCloud reads plain commas, and long multi-pack URLs must stay short.
    .replace(/%2C/g, ',');
  return url.href;
}

/** Square thumbnail served by pCloud. Sizes must be multiples of 4. */
export function thumbUrl(c: Config, a: Pick<Avatar, 'id'>, size = 320) {
  return apiUrl(c, 'getpubthumb', {fileid: a.id, size: `${size}x${size}`, crop: 1});
}

export function zipUrl(c: Config, params: Record<string, string | number>) {
  return apiUrl(c, 'getpubzip', params);
}

export function packZip(c: Config, p: Pack) {
  return zipUrl(c, {folderids: p.folderId, fileids: p.manifestId, filename: `${p.folder}.zip`});
}

/**
 * One ZIP with several packs: every image folder plus its root-level manifest.
 * The IDs travel in the URL and pCloud drops requests much above 4 KB (150 packs pass, 190 fail),
 * so one ZIP holds at most 140 packs; larger selections are split into parts.
 */
export const SELECTION_ZIP_LIMIT = 140;
export function selectionZip(c: Config, packs: Pack[], part?: number) {
  return zipUrl(c, {
    folderids: packs.map(p => p.folderId).join(','),
    fileids: packs.map(p => p.manifestId).join(','),
    filename: part ? `AVATARIUM_part_${part}.zip` : 'AVATARIUM.zip',
  });
}

/**
 * Address of the ready-made complete ZIP. `libraryArchive` is the code of a pCloud public link to that
 * file; pCloud answers with a short-lived direct download address, so the download starts at once
 * instead of waiting for pCloud to pack 2.5 GB on request.
 */
export async function libraryArchiveUrl(c: Config) {
  if (!c.libraryArchive || !/^[A-Za-z0-9]+$/.test(c.libraryArchive)) throw Error('No ready-made archive.');
  return directLink(`${c.apiOrigin}/getpublinkdownload?code=${c.libraryArchive}&forcedownload=1`);
}

/** Address that saves one original picture, under its own file name. */
export function avatarDownloadUrl(c: Config, a: Pick<Avatar, 'id'>) {
  return directLink(apiUrl(c, 'getpublinkdownload', {fileid: a.id, forcedownload: 1}));
}

/** Asks pCloud for a short-lived direct download address and checks that it points to pCloud. */
async function directLink(request: string) {
  const response = await fetch(request, {
    // pCloud refuses this call when it carries the address of another website.
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  const host = Array.isArray(data.hosts) ? data.hosts[0] : '';
  if (data.result !== 0 || !/^[a-z0-9.-]+\.pcloud\.com$/i.test(host) || typeof data.path !== 'string' || !data.path.startsWith('/')) throw Error('pCloud could not provide the file.');
  return `https://${host}${data.path}`;
}

let archiveBytes: Promise<number> | undefined;

/** Current size of the ready-made complete ZIP, read from its pCloud public link (asked once per visit). */
export function libraryArchiveBytes(c: Config) {
  if (!c.libraryArchive || !/^[A-Za-z0-9]+$/.test(c.libraryArchive)) return Promise.reject(Error('No ready-made archive.'));
  archiveBytes ??= fetch(`${c.apiOrigin}/showpublink?code=${c.libraryArchive}`, {referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000)})
    .then(r => r.json())
    .then(data => {
      const size = data?.metadata?.size;
      if (data?.result !== 0 || !Number.isSafeInteger(size) || size <= 0) throw Error('pCloud did not report the archive size.');
      return size as number;
    })
    .catch(e => {
      archiveBytes = undefined;
      throw e;
    });
  return archiveBytes;
}

/** The complete library packed by pCloud on request. Slow to start; used when no ready-made archive is set. */
export function fullZip(c: Config, cat: Catalog) {
  return zipUrl(c, {folderids: cat.rootFolderId, filename: 'AVATARIUM.zip'});
}

/**
 * Small ZIPs holding only the manifests of the given packs. The same URL length limit applies,
 * so one ZIP lists at most 240 manifests; longer lists come as numbered parts.
 */
export const MANIFESTS_ZIP_LIMIT = 240;
export function manifestsZipFor(c: Config, packs: Pack[], name = 'AVATARIUM_SELECTED_MANIFESTS') {
  const count = Math.ceil(packs.length / MANIFESTS_ZIP_LIMIT);
  return Array.from({length: count}, (_, i) => {
    const part = packs.slice(i * MANIFESTS_ZIP_LIMIT, (i + 1) * MANIFESTS_ZIP_LIMIT);
    return {
      count: part.length,
      url: zipUrl(c, {fileids: part.map(p => p.manifestId).join(','), filename: count > 1 ? `${name}_${i + 1}.zip` : `${name}.zip`}),
    };
  });
}

export function manifestsZip(c: Config, cat: Catalog) {
  return manifestsZipFor(c, cat.packs, 'AVATARIUM_PACK_MANIFESTS');
}

export function formatBytes(bytes: number) {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1e6) return `${(bytes / 1000).toFixed(1)} KB`;
  if (bytes < 1e9) return `${(bytes / 1e6).toFixed(bytes < 1e7 ? 2 : 1)} MB`;
  return `${(bytes / 1e9).toFixed(2)} GB`;
}

export const formatCount = (n: number) => n.toLocaleString('en-US');

/** "1 avatar", "12 avatars". */
export const avatarCount = (n: number) => `${formatCount(n)} ${n === 1 ? 'avatar' : 'avatars'}`;

/** Hands a file made in the browser to its downloads. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  // Phones may ask before saving: keep the file available for a while.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Reads a whole answer, reporting its progress and refusing anything larger than expected. */
async function readAll(r: Response, limit: number, onBytes?: (n: number) => void) {
  if (!r.ok || !r.body) throw Error('pCloud did not answer.');
  const reader = r.body.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      if (size > limit) {
        await reader.cancel();
        throw Error('The file exceeds the download limit.');
      }
      chunks.push(part.value);
      onBytes?.(part.value.length);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const x of chunks) {
    bytes.set(x, offset);
    offset += x.length;
  }
  return bytes;
}

const STALLED = 45000;

/** Runs a transfer that is given up when nothing arrives for a while; "alive" is called for every piece received. */
async function guarded<T>(signal: AbortSignal, transfer: (signal: AbortSignal, alive: () => void) => Promise<T>) {
  const control = new AbortController();
  const stop = () => control.abort();
  signal.addEventListener('abort', stop);
  if (signal.aborted) stop();
  let timer = setTimeout(stop, STALLED);
  try {
    return await transfer(control.signal, () => {
      clearTimeout(timer);
      timer = setTimeout(stop, STALLED);
    });
  } catch (e) {
    // Only the visitor's own "Cancel" counts as an abort; a stalled download may be tried again.
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    throw e instanceof DOMException ? Error('The download stalled.') : e;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}

/** Some pictures as one small ZIP packed by pCloud. */
export function fetchPictures(c: Config, ids: string[], limit: number, signal: AbortSignal, onBytes: (n: number) => void = () => {}) {
  return guarded(signal, async (own, alive) => {
    const response = await fetch(zipUrl(c, {fileids: ids.join(','), filename: 'pictures.zip'}), {signal: own});
    return readAll(response, limit, n => {
      alive();
      onBytes(n);
    });
  });
}

/** One manifest as a file, checked before it is saved. */
export function fetchManifest(c: Config, id: number, signal: AbortSignal) {
  return guarded(signal, async own => {
    const response = await fetch(apiUrl(c, 'getpubtextfile', {fileid: id, forcedownload: 1}), {signal: own});
    if (!response.ok) throw Error('pCloud could not provide the manifest.');
    const text = await response.text();
    const parsed = JSON.parse(text);
    if (!parsed.title || !Array.isArray(parsed.images)) throw Error('pCloud returned an unavailable or invalid manifest.');
    return new Blob([text], {type: 'application/json'});
  });
}

/**
 * Receives a ZIP packed by pCloud, reporting its progress. Returns nothing when the ZIP is larger than
 * the limit, and fails when pCloud answers with an error (which it sends as a normal page) or when the
 * file is not complete.
 */
export function fetchZip(url: string, limit: number, signal: AbortSignal, report: (received: number, total: number) => void) {
  return guarded(signal, async (own, alive) => {
    const response = await fetch(url, {signal: own, cache: 'no-store'});
    if (!response.ok || !response.body || !/zip/.test(response.headers.get('content-type') ?? '')) {
      void response.body?.cancel();
      throw Error('pCloud could not provide the ZIP.');
    }
    const total = Number(response.headers.get('content-length')) || 0;
    if (total > limit) {
      void response.body.cancel();
      return null;
    }
    alive();
    report(0, total);
    const reader = response.body.getReader();
    // Finished pieces become Blobs, which the browser may keep on disk instead of in memory.
    const pieces: Blob[] = [];
    let chunks: BlobPart[] = [];
    let held = 0;
    let received = 0;
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      alive();
      chunks.push(value);
      held += value.length;
      received += value.length;
      if (held >= 8e6) {
        pieces.push(new Blob(chunks));
        chunks = [];
        held = 0;
      }
      report(received, total);
    }
    if (!received || (total && received !== total)) throw Error('The ZIP is not complete.');
    return new Blob([...pieces, ...chunks], {type: 'application/zip'});
  });
}

/** One original file: pCloud wraps it in a ZIP, because only its ZIPs may be read by a website. */
async function fetchOriginal(c: Config, a: Avatar, limit: number, signal: AbortSignal) {
  const bytes = await fetchPictures(c, [a.id], limit + 1048576, signal);
  const {unzipSync} = await import('fflate');
  const filename = a.path.split('/').pop()!;
  const file = unzipSync(bytes, {filter: f => f.name === filename && f.originalSize === a.bytes})[filename];
  if (!file || file.length !== a.bytes) throw Error('pCloud could not provide the expected picture.');
  const type = {png: 'image/png', gif: 'image/gif', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg'}[filename.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';
  return {filename, blob: new Blob([file.slice().buffer as ArrayBuffer], {type})};
}

/** Saves one original picture under its own file name, and returns once it has been received completely. */
export async function savePicture(c: Config, a: Avatar) {
  const {filename, blob} = await fetchOriginal(c, a, a.bytes, new AbortController().signal);
  saveBlob(blob, filename);
}

/** Fetches one original animated file and returns a temporary Blob URL. */
export async function loadAnimation(c: Config, a: Avatar, signal: AbortSignal) {
  if (a.bytes > c.previewLimitBytes) throw Error('This animation is too large for an inline preview. Open it on pCloud instead.');
  const {blob} = await fetchOriginal(c, a, c.previewLimitBytes, signal);
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  return URL.createObjectURL(blob);
}
