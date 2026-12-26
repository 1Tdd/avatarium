import type {Avatar} from '../types.ts';

/**
 * The visitor's own pack: single avatars from any pack, laid out exactly like the packs of the library,
 * so a Jellyfin app reads it the same way. Everything here is plain data; the download is in buildpack.ts.
 */

export const DEFAULT_PACK_NAME = 'My Pack';

/** A pack name that every computer and storage accepts as a folder name. */
export function folderName(title: string, taken: string[] = []) {
  let name = title
    .normalize('NFC')
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .replace(/[. ]+$/, '');
  if (!name || /^\.+$/.test(name)) name = DEFAULT_PACK_NAME;
  // Windows keeps these names for itself.
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name)) name += ' Pack';
  // Never the folder of an existing pack: extracting it would mix the two.
  const used = new Set(taken.map(x => x.toLowerCase()));
  while (used.has(name.toLowerCase())) name += ' (mine)';
  return name;
}

/** Encodes one part of an address the way the library's own manifests do. */
const encode = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

const csvField = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export interface PackFile {
  avatar: Pick<Avatar, 'id' | 'name' | 'path' | 'bytes'>;
  /** File name on pCloud, and file name inside the new pack (different when two pictures share one). */
  source: string;
  target: string;
}

/** Gives every picture a file name of its own: the second "Luffy.png" becomes "Luffy 2.png". */
export function packFiles(avatars: PackFile['avatar'][]): PackFile[] {
  const used = new Set<string>();
  return avatars.map(avatar => {
    const source = avatar.path.split('/').pop()!;
    const dot = source.lastIndexOf('.');
    const [stem, extension] = [source.slice(0, dot), source.slice(dot)];
    let target = source;
    for (let n = 2; used.has(target.toLowerCase()); n++) target = `${stem} ${n}${extension}`;
    used.add(target.toLowerCase());
    return {avatar, source, target};
  });
}

/** The three small text files of a pack: the manifest beside the folder, and the two inside it. */
export function packTexts(folder: string, title: string, files: PackFile[]): Record<string, string> {
  const manifest = (prefix: string) => JSON.stringify({title, images: files.map(f => ({name: f.avatar.name, url: prefix + encode(f.target)}))}, null, 2);
  return {
    [`pack - ${folder}.json`]: manifest(encode(folder) + '/'),
    [`${folder}/pack - ${folder}.json`]: manifest(''),
    [`${folder}/avatar-names.csv`]: ['filename,display_name', ...files.map(f => `${csvField(f.target)},${csvField(f.avatar.name)}`)].join('\n') + '\n',
  };
}

/** One request to pCloud: the IDs travel in its address, and it must not hold two files with the same name. */
export const BATCH_FILES = 60;
export const BATCH_BYTES = 30e6;
export function batches(files: PackFile[]): PackFile[][] {
  const list: {files: PackFile[]; names: Set<string>; bytes: number}[] = [];
  for (const file of files) {
    const name = file.source.toLowerCase();
    let batch = list.find(b => b.files.length < BATCH_FILES && !b.names.has(name) && b.bytes + file.avatar.bytes <= BATCH_BYTES);
    if (!batch) list.push((batch = {files: [], names: new Set(), bytes: 0}));
    batch.files.push(file);
    batch.names.add(name);
    batch.bytes += file.avatar.bytes;
  }
  return list.map(b => b.files);
}
