import {useSyncExternalStore} from 'react';
import {fetchZip, saveBlob} from './pcloud.ts';

/** What a download is doing. "handed" means that the browser itself is downloading it. */
export type JobState = 'waiting' | 'running' | 'done' | 'handed' | 'failed';

export interface Job {
  id: number;
  key: string;
  name: string;
  /** Guide page that explains what to do with the file; only pack ZIPs have one. */
  guide?: string;
  /** Address the browser can download by itself if the page cannot. */
  direct?: string;
  state: JobState;
  received: number;
  total: number;
}

type Report = (received: number, total: number) => void;

export interface DownloadRequest extends Pick<Job, 'key' | 'name' | 'guide' | 'direct'> {
  total?: number;
  /** Returns the finished file, or "handed" once the browser has taken over. */
  run: (signal: AbortSignal, report: Report) => Promise<Blob | 'handed'>;
}

/** Finished downloads kept on screen when a new one starts. */
const KEPT = 2;
const REPORT_EVERY = 120;

const listeners = new Set<() => void>();
const requests = new Map<number, DownloadRequest>();
const controls = new Map<number, AbortController>();
const files = new Map<number, Blob>();
let snapshot: {jobs: Job[]; said: string} = {jobs: [], said: ''};
let last = 0;
let handing = false;

export const isActive = (job?: Job) => job?.state === 'waiting' || job?.state === 'running';

function publish(jobs: Job[], said = snapshot.said) {
  snapshot = {jobs, said};
  listeners.forEach(f => f());
}

const update = (id: number, patch: Partial<Job>, said?: string) => publish(snapshot.jobs.map(j => (j.id === id ? {...j, ...patch} : j)), said);

function forget(id: number) {
  requests.delete(id);
  controls.delete(id);
  files.delete(id);
}

/** Leaving the site would stop the downloads that the page itself is receiving. */
function warn(e: BeforeUnloadEvent) {
  if (!handing) e.preventDefault();
}
function guard() {
  if (snapshot.jobs.some(isActive)) addEventListener('beforeunload', warn);
  else removeEventListener('beforeunload', warn);
}

/** Lets the browser download an address by itself, with its own progress and its own finished message. */
export function hand(url: string): 'handed' {
  handing = true;
  location.assign(url);
  setTimeout(() => (handing = false), 2000);
  return 'handed';
}

/**
 * Largest ZIP the page receives itself, which is how it knows when a download has finished. Phones stop
 * a page that is in the background, so there the browser takes over much sooner.
 */
const ownLimit = () => (matchMedia('(pointer: coarse)').matches ? 50e6 : 400e6);

/** A ZIP packed by pCloud: received by the page with its progress, or handed to the browser when it is very large. */
export function zipRequest(url: string, guide?: string): DownloadRequest {
  return {
    key: url,
    name: new URL(url).searchParams.get('filename') || 'AVATARIUM.zip',
    guide,
    direct: url,
    run: async (signal, report) => (await fetchZip(url, ownLimit(), signal, report)) ?? hand(url),
  };
}

async function work(id: number, request: DownloadRequest) {
  const control = new AbortController();
  controls.set(id, control);
  let shown = 0;
  try {
    const result = await request.run(control.signal, (received, total) => {
      const now = Date.now();
      if (control.signal.aborted || (now - shown < REPORT_EVERY && received < total)) return;
      shown = now;
      update(id, {state: 'running', received, total});
    });
    if (control.signal.aborted) return;
    if (result === 'handed') {
      update(id, {state: 'handed'}, `Your browser is downloading ${request.name}.`);
    } else {
      files.set(id, result);
      saveBlob(result, request.name);
      update(id, {state: 'done', received: result.size, total: result.size}, `Download complete: ${request.name}.`);
    }
  } catch {
    if (!control.signal.aborted) update(id, {state: 'failed'}, `Download failed: ${request.name}.`);
  } finally {
    controls.delete(id);
    guard();
  }
}

export const downloads = {
  /** Starts a download, unless the same one is already on its way. */
  start(request: DownloadRequest) {
    if (snapshot.jobs.some(j => j.key === request.key && isActive(j))) return;
    const others = snapshot.jobs.filter(j => j.key !== request.key);
    const finished = others.filter(j => !isActive(j)).slice(-KEPT);
    const kept = others.filter(j => isActive(j) || finished.includes(j));
    for (const j of snapshot.jobs) if (!kept.includes(j)) forget(j.id);
    const {key, name, guide, direct, total = 0} = request;
    const id = ++last;
    requests.set(id, request);
    publish([...kept, {id, key, name, guide, direct, state: 'waiting', received: 0, total}], `Downloading ${name}.`);
    guard();
    void work(id, request);
  },
  retry(id: number) {
    const request = requests.get(id);
    if (request) downloads.start(request);
  },
  /** Hands the finished file to the browser once more, for example after its "save" question was dismissed. */
  saveAgain(id: number) {
    const file = files.get(id);
    const job = snapshot.jobs.find(j => j.id === id);
    if (file && job) saveBlob(file, job.name);
  },
  /** Stops a download that is still running, or takes a finished one off the screen. */
  close(id: number) {
    const job = snapshot.jobs.find(j => j.id === id);
    if (!job) return;
    controls.get(id)?.abort();
    forget(id);
    publish(snapshot.jobs.filter(j => j.id !== id), isActive(job) ? `Download cancelled: ${job.name}.` : '');
    guard();
  },
};

function subscribe(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}
export const readDownloads = () => snapshot;

export const useDownloads = () => useSyncExternalStore(subscribe, readDownloads, readDownloads);

/** True while the download with this key is on its way. */
export const useDownloading = (key: string) => {
  const active = () => snapshot.jobs.some(j => j.key === key && isActive(j));
  return useSyncExternalStore(subscribe, active, active);
};
