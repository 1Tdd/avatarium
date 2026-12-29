import {useRef} from 'react';
import type {PointerEvent} from 'react';

const START = 8;

/**
 * Moves an element with the finger and calls "go" with 1 (next) or -1 (previous) when it is let go far
 * or fast enough. Touch only: a mouse has the arrows. Up and down stay with the browser, for scrolling.
 */
export function useSwipe(enabled: boolean, go: (step: number) => void) {
  const held = useRef<{id: number; x: number; y: number; at: number; moving: boolean} | null>(null);

  function place(el: HTMLElement, dx: number) {
    el.style.translate = dx ? `${dx}px` : '';
    el.style.rotate = dx ? `${dx * 0.03}deg` : '';
  }
  function end(e: PointerEvent<HTMLElement>, decide: boolean) {
    const h = held.current;
    if (!h || h.id !== e.pointerId) return;
    held.current = null;
    const el = e.currentTarget;
    el.classList.remove('is-held');
    if (!h.moving) return;
    place(el, 0);
    const dx = e.clientX - h.x;
    const speed = Math.abs(dx) / Math.max(1, e.timeStamp - h.at);
    if (decide && (Math.abs(dx) > el.clientWidth * 0.25 || (Math.abs(dx) > 30 && speed > 0.45))) go(dx < 0 ? 1 : -1);
  }

  if (!enabled) return {};
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.pointerType !== 'touch') return;
      // A second finger means zooming.
      if (!e.isPrimary) {
        held.current = null;
        e.currentTarget.classList.remove('is-held');
        return place(e.currentTarget, 0);
      }
      held.current = {id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moving: false};
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const h = held.current;
      if (!h || h.id !== e.pointerId) return;
      const dx = e.clientX - h.x;
      if (!h.moving) {
        if (Math.abs(dx) < START || Math.abs(dx) < Math.abs(e.clientY - h.y)) return;
        h.moving = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.classList.add('is-held');
      }
      place(e.currentTarget, dx);
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => end(e, true),
    onPointerCancel: (e: PointerEvent<HTMLElement>) => end(e, false),
  };
}
