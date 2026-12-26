import {useLayoutEffect, useRef} from 'react';
import {useLocation, useNavigationType} from 'react-router-dom';

const KEY = 'avatarium-scroll';
const RESTORE_MS = 2500;
const positions = new Map<string, number>();

// A reload keeps the place; an address typed or opened again starts at the top.
try {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (entry && entry.type !== 'navigate') for (const [k, y] of JSON.parse(sessionStorage.getItem(KEY) || '[]')) positions.set(k, y);
} catch {
  /* Private mode or old data: every page starts at the top. */
}
addEventListener('pagehide', () => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...positions].slice(-50)));
  } catch {
    /* Nothing to keep. */
  }
});

/** The page may still be loading: keep trying until it is tall enough, or until the visitor scrolls. */
function restore(y: number) {
  const until = performance.now() + RESTORE_MS;
  let stopped = false;
  const stop = () => {
    stopped = true;
  };
  const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
  events.forEach(x => addEventListener(x, stop, {once: true, passive: true}));
  const end = () => {
    stop();
    events.forEach(x => removeEventListener(x, stop));
  };
  const step = () => {
    if (stopped) return end();
    window.scrollTo({top: y, behavior: 'instant'});
    if (Math.abs(window.scrollY - y) < 2 || performance.now() > until) return end();
    requestAnimationFrame(step);
  };
  step();
  return end;
}

/** New pages open at the top; going back or forward returns to where the visitor was. */
export function useScrollMemory() {
  const location = useLocation();
  const type = useNavigationType();
  const place = `${location.key} ${location.pathname}${location.search}`;
  const current = useRef(place);
  const path = useRef('');

  useLayoutEffect(() => {
    history.scrollRestoration = 'manual';
    const onScroll = () => positions.set(current.current, Math.round(window.scrollY));
    addEventListener('scroll', onScroll, {passive: true});
    return () => removeEventListener('scroll', onScroll);
  }, []);

  useLayoutEffect(() => {
    const samePage = path.current === location.pathname;
    path.current = location.pathname;
    current.current = place;
    const saved = type === 'POP' ? positions.get(place) : undefined;
    if (saved !== undefined) return restore(saved);
    if (samePage) positions.set(place, Math.round(window.scrollY));
    else window.scrollTo({top: 0, behavior: 'instant'});
  }, [place]);
}
