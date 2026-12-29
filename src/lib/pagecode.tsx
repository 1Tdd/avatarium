import {lazy, useState} from 'react';
import type {ComponentType} from 'react';
import {retryWorked} from './retry';

const files = new Map<string, () => Promise<unknown>>();

/**
 * A page whose code is a file of its own. Once the file has arrived the page is drawn at once:
 * the empty waiting screen is only for the times when the file is still on its way.
 */
export function pageFrom(route: string, load: () => Promise<{default: ComponentType}>): ComponentType {
  let ready: ComponentType | null = null;
  let loading: Promise<{default: ComponentType}> | null = null;
  const get = () => (loading ??= load().then(
    file => {
      ready = file.default;
      return file;
    },
    error => {
      loading = null;
      throw error;
    },
  ));
  files.set(route, get);
  const Later = lazy(get);
  return function Page() {
    // Chosen once, so that a page already on screen is never built again from scratch.
    const [Content] = useState<ComponentType>(() => ready ?? Later);
    return <Content />;
  };
}

/** Which page an address belongs to: "/packs/arcane" is "packs/:id", the home page is "". */
export function routeOf(pathname: string) {
  const [first = '', second = ''] = pathname.split('/').filter(Boolean);
  return second ? `${first}/:id` : first;
}

/** The code of the page at this address. It never fails and never holds up the start for long. */
export function codeFor(pathname: string) {
  const get = files.get(routeOf(pathname));
  if (!get) return Promise.resolve(retryWorked());
  return Promise.race([get().then(retryWorked, () => {}), new Promise<void>(done => setTimeout(done, 1500))]);
}

/** Fetches the other pages when the browser has nothing better to do, so that they open without waiting. */
export function fetchTheRest() {
  if ((navigator as {connection?: {saveData?: boolean}}).connection?.saveData) return;
  const go = () => files.forEach(get => get().catch(() => {}));
  const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(go, {timeout: 5000}) : setTimeout(go, 1500));
  if (document.readyState === 'complete') idle();
  else window.addEventListener('load', idle, {once: true});
}
