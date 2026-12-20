import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** A rectangle in page coordinates (scroll included). */
export interface PageRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Pixels the pointer moves before a press becomes a drag (a smaller move is still a click). */
const THRESHOLD = 6;
/** Near the top or bottom edge, the page scrolls on its own while dragging. */
const EDGE = 64;
const MAX_SPEED = 24;

/** Where a drag may not start: the header, controls that are not items, the scrubber. */
const NOT_HERE = 'header, input, textarea, select, [role="menu"], [role="dialog"], [data-no-marquee]';

export function intersects(a: PageRect, b: PageRect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function rectBetween(ax: number, ay: number, bx: number, by: number): PageRect {
  return { left: Math.min(ax, bx), top: Math.min(ay, by), right: Math.max(ax, bx), bottom: Math.max(ay, by) };
}

export interface MarqueeOptions {
  /** Items that can be picked carry `data-select-id` inside the container. */
  enabled: boolean;
  /** A drag began; `additive` when ⌘, Ctrl or Shift was held. */
  onStart: (additive: boolean) => void;
  /** The items under the rectangle so far (also those scrolled out of a virtualised list). */
  onChange: (ids: Set<string>) => void;
  onEnd?: (ids: Set<string>) => void;
}

/**
 * Select by dragging a rectangle with the mouse, as on the desktop. A press that moves becomes a
 * drag (a plain click still clicks); ⌘, Ctrl or Shift adds to the selection instead of replacing
 * it; near the window's edges the page scrolls. Touch screens keep their own gestures.
 * Returns the rectangle to draw, in window coordinates.
 */
export function useMarquee(container: RefObject<HTMLElement | null>, options: MarqueeOptions) {
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });
  const [box, setBox] = useState<PageRect | null>(null);

  useEffect(() => {
    const root = container.current;
    if (!root || !options.enabled) return;

    let start: { x: number; y: number } | null = null;
    let pointer = { x: 0, y: 0 };
    let active = false;
    let frame = 0;
    const seen = new Map<string, PageRect>();
    let picked = new Set<string>();

    const pageRect = (from: { x: number; y: number }): PageRect =>
      rectBetween(from.x, from.y, pointer.x + window.scrollX, pointer.y + window.scrollY);

    const update = () => {
      if (!start) return;
      for (const el of root.querySelectorAll<HTMLElement>('[data-select-id]')) {
        const id = el.dataset.selectId;
        if (!id) continue;
        const r = el.getBoundingClientRect();
        seen.set(id, {
          left: r.left + window.scrollX,
          top: r.top + window.scrollY,
          right: r.right + window.scrollX,
          bottom: r.bottom + window.scrollY,
        });
      }
      const area = pageRect(start);
      const next = new Set<string>();
      for (const [id, rect] of seen) if (intersects(area, rect)) next.add(id);
      if (next.size !== picked.size || [...next].some((id) => !picked.has(id))) {
        picked = next;
        latest.current.onChange(next);
      }
      setBox({
        left: area.left - window.scrollX,
        top: area.top - window.scrollY,
        right: area.right - window.scrollX,
        bottom: area.bottom - window.scrollY,
      });
    };

    const autoScroll = () => {
      frame = 0;
      if (!active) return;
      const speed =
        pointer.y < EDGE
          ? -MAX_SPEED * ((EDGE - pointer.y) / EDGE)
          : pointer.y > window.innerHeight - EDGE
            ? MAX_SPEED * ((pointer.y - (window.innerHeight - EDGE)) / EDGE)
            : 0;
      if (speed !== 0) {
        window.scrollBy(0, Math.round(speed));
        update();
      }
      frame = requestAnimationFrame(autoScroll);
    };

    const onMove = (event: PointerEvent) => {
      if (!start) return;
      pointer = { x: event.clientX, y: event.clientY };
      if (!active) {
        const dx = pointer.x + window.scrollX - start.x;
        const dy = pointer.y + window.scrollY - start.y;
        if (Math.hypot(dx, dy) < THRESHOLD) return;
        active = true;
        document.body.setAttribute('data-marquee', '');
        window.getSelection()?.removeAllRanges();
        latest.current.onStart(event.metaKey || event.ctrlKey || event.shiftKey);
        frame = requestAnimationFrame(autoScroll);
      }
      update();
    };

    const swallowClick = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };

    const finish = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
      if (active) {
        // The click that ends a drag is not a click on the tile under the pointer.
        window.addEventListener('click', swallowClick, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', swallowClick, { capture: true }), 0);
        document.body.removeAttribute('data-marquee');
        latest.current.onEnd?.(picked);
      }
      start = null;
      active = false;
      seen.clear();
      picked = new Set();
      setBox(null);
    };

    const onScroll = () => {
      if (active) update();
    };

    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 || event.pointerType === 'touch') return;
      const target = event.target as HTMLElement;
      if (target.closest(NOT_HERE)) return;
      start = { x: event.clientX + window.scrollX, y: event.clientY + window.scrollY };
      pointer = { x: event.clientX, y: event.clientY };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
      window.addEventListener('scroll', onScroll, { passive: true });
    };
    // Links and images would start the browser's own drag and drop instead.
    const noNativeDrag = (event: DragEvent) => event.preventDefault();

    root.addEventListener('pointerdown', onDown);
    root.addEventListener('dragstart', noNativeDrag);
    return () => {
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('dragstart', noNativeDrag);
      finish();
    };
  }, [container, options.enabled]);

  return box;
}
