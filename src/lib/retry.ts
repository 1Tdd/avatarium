const KEY = 'avatarium-retry';
const LIMIT = 8;

/** A file of the website that is not there: usually an update that is still reaching every server. */
export const isMissingFile = (error: unknown) => /dynamically imported module|importing a module script|preload CSS/i.test(String((error as Error)?.message));

/** Opens the page again in a few seconds. Says no after a few times in a row, see also public/retry.js. */
export function retrySoon() {
  try {
    const tries = Number(sessionStorage.getItem(KEY)) || 0;
    if (tries >= LIMIT) return false;
    sessionStorage.setItem(KEY, String(tries + 1));
  } catch {
    return false;
  }
  setTimeout(() => location.reload(), 5000);
  return true;
}

export function retryWorked() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* Storage is off: nothing was counted. */
  }
}
