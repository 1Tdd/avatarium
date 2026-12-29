import {useEffect, useState} from 'react';

/** Phones and tablets have a share sheet people know; on a computer a copied link is quicker. */
const hasShareSheet = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;

/**
 * Shares an address of this website: with the phone's own share sheet, otherwise by copying the link.
 * "shown" means that neither worked and the address has to be shown on the page instead.
 */
export function useShare(title: string, path: string) {
  const address = location.origin + path;
  const [state, setState] = useState<'' | 'copied' | 'shown'>('');
  useEffect(() => setState(''), [path]);

  async function share() {
    if (hasShareSheet()) {
      try {
        await navigator.share({title, url: address});
        return;
      } catch (e) {
        // Closing the sheet is an answer too; anything else falls back to the link.
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(address);
      setState('copied');
    } catch {
      setState('shown');
    }
  }
  return {share, state, address, sheet: hasShareSheet()};
}
