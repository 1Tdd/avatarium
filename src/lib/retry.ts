const KEY = 'avatarium-retry';
const LIMIT = 8;

/** A file of the website that is not there: usually an update that is still reaching every server. */
export const isMissingFile = (error: unknown) => /dynamically imported module|importing a module script|preload CSS/i.test(String((error as Error)?.message));

/** The browser may have been told to remember that a file is missing: ask for all of them again. */
function refreshFiles(error: unknown) {
  const named = /https?:\/\/\S+\.(?:js|css)/.exec(String((error as Error)?.message))?.[0];
  const seen = performance.getEntriesByType('resource').map(x => x.name).filter(x => x.startsWith(`${location.origin}/assets/`) && /\.(js|css)$/.test(x));
  return Promise.all([...new Set(named ? [named, ...seen] : seen)].map(url => fetch(url, {cache: 'reload'}).catch(() => {})));
}

/** Opens the page again in a few seconds. Says no after a few times in a row. See also public/retry.js, for when the app cannot even start. */
export function retrySoon(error: unknown) {
  try {
    const tries = Number(sessionStorage.getItem(KEY)) || 0;
    if (tries >= LIMIT) {
      void refreshFiles(error);
      return false;
    }
    sessionStorage.setItem(KEY, String(tries + 1));
  } catch {
    return false;
  }
  setTimeout(() => refreshFiles(error).then(() => location.reload()), 4000);
  return true;
}

export function retryWorked() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* Storage is off: nothing was counted. */
  }
}
