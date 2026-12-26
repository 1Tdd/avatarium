import {strToU8, unzipSync, zipSync} from 'fflate';
import {batches, packFiles, packTexts} from './packfiles.ts';
import type {PackFile} from './packfiles.ts';

/** Asks pCloud for some pictures as one ZIP and returns its bytes. */
export type FetchZip = (ids: string[], onBytes: (n: number) => void) => Promise<Uint8Array>;

const TRIES = 3;

/**
 * Builds the visitor's own pack in the browser: the original pictures come from pCloud in a few small
 * ZIPs and are packed again with fresh manifests. Every picture must arrive complete, or nothing is saved.
 */
export async function buildPack({folder, title, avatars, fetchZip, onProgress}: {folder: string; title: string; avatars: PackFile['avatar'][]; fetchZip: FetchZip; onProgress?: (bytes: number) => void}) {
  const files = packFiles(avatars);
  const content: Record<string, Uint8Array> = {};
  let done = 0;
  for (const batch of batches(files)) {
    const size = batch.reduce((n, f) => n + f.avatar.bytes, 0);
    for (let attempt = 1; ; attempt++) {
      try {
        let received = 0;
        const zip = await fetchZip(batch.map(f => f.avatar.id), n => {
          received += n;
          onProgress?.(done + Math.min(received, size));
        });
        const unpacked = unzipSync(zip);
        for (const f of batch) {
          const data = unpacked[f.source];
          if (!data || data.length !== f.avatar.bytes) throw Error(`pCloud did not send “${f.avatar.name}”.`);
          content[f.target] = data;
        }
        break;
      } catch (e) {
        if (attempt === TRIES || (e instanceof DOMException && e.name === 'AbortError')) throw e;
      }
    }
    done += size;
    onProgress?.(done);
  }
  const zip: Record<string, Uint8Array> = {};
  for (const [name, text] of Object.entries(packTexts(folder, title, files))) zip[name] = strToU8(text);
  // In the order they were picked, which is also the order of the manifest.
  for (const f of files) zip[`${folder}/${f.target}`] = content[f.target];
  // Pictures are already compressed: storing them as they are is much faster.
  return zipSync(zip, {level: 0});
}
