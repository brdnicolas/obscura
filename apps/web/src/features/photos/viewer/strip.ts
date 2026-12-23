import { springStep } from './gestures';

/** Black space between two photos while sliding. */
export const GAP = 16;

/**
 * The strip of photos (previous, current, next) under the finger. It moves its element directly,
 * outside React, to follow at the screen's rate. Letting go hands over to a spring at the finger's
 * speed; when the next photo becomes the current one, `arrive` shifts the strip by one photo in the
 * same frame, so nothing jumps and the pictures already on screen stay as they are.
 */
export function createStrip() {
  let element: HTMLElement | null = null;
  let x = 0;
  let v = 0;
  let target = 0;
  let frame = 0;
  /** A swipe on its way: 1 to the next photo, -1 to the previous one. */
  let pending = 0;

  const step = () => (element?.clientWidth ?? 0) + GAP;
  const paint = () => {
    if (element) element.style.transform = `translate3d(${x}px, 0, 0)`;
  };
  const stop = () => cancelAnimationFrame(frame);

  return {
    attach(el: HTMLElement | null) {
      if (!el) stop();
      element = el;
    },
    /** A finger landed: stops there, and says where that is. */
    grab() {
      stop();
      v = 0;
      return x;
    },
    move(to: number) {
      x = to;
      paint();
    },
    /** Lets go at `velocity` (px/s): on to a neighbour (±1), or back in place (0). */
    release(direction: -1 | 0 | 1, velocity: number) {
      stop();
      pending = direction;
      v = velocity;
      target = direction === 0 ? 0 : -direction * step();
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        x = target;
        return paint();
      }
      let last = performance.now();
      const tick = (now: number) => {
        // A late frame (the page was busy) must not throw the photo across the screen.
        const dt = Math.min(0.032, Math.max(0, (now - last) / 1000));
        last = now;
        ({ x, v } = springStep(x, v, target, dt));
        const settled = Math.abs(x - target) < 0.5 && Math.abs(v) < 5;
        if (settled) x = target;
        paint();
        if (!settled) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    },
    /**
     * Another photo is the current one. After a swipe the strip carries on, counted from it;
     * otherwise (arrows, keys, deletion) it is simply there.
     */
    arrive() {
      if (pending === 0) {
        stop();
        x = 0;
      } else x += pending * step();
      pending = 0;
      target = 0;
      paint();
    },
  };
}
