export interface Point {
  x: number;
  y: number;
}

/** Zoom and pan of the media, relative to the centre of the stage. */
export interface View {
  scale: number;
  x: number;
  y: number;
}

export const IDENTITY: View = { scale: 1, x: 0, y: 0 };

/** Zooms to `scale` keeping `focus` (relative to the stage centre) under the finger. */
export function zoomAt(view: View, scale: number, focus: Point): View {
  if (scale <= 1) return IDENTITY;
  const ratio = scale / view.scale;
  return { scale, x: focus.x - (focus.x - view.x) * ratio, y: focus.y - (focus.y - view.y) * ratio };
}

/** Keeps the zoomed media covering the stage: no panning past its edges. */
export function clampPan(view: View, stage: { width: number; height: number }): View {
  if (view.scale <= 1) return IDENTITY;
  const maxX = (stage.width * (view.scale - 1)) / 2;
  const maxY = (stage.height * (view.scale - 1)) / 2;
  return {
    scale: view.scale,
    x: Math.min(maxX, Math.max(-maxX, view.x)),
    y: Math.min(maxY, Math.max(-maxY, view.y)),
  };
}

/** A critically damped spring, exact for any `dt` (seconds): settles in about a third of a second. */
export function springStep(x: number, v: number, target: number, dt: number): { x: number; v: number } {
  const omega = 18;
  const a = x - target;
  const b = v + omega * a;
  const decay = Math.exp(-omega * dt);
  return { x: target + (a + b * dt) * decay, v: (b - omega * (a + b * dt)) * decay };
}

/**
 * Where a sideways swipe leads: 1 next, -1 previous, 0 back in place. A quick flick is enough, or
 * a third of the screen; a flick back the other way cancels. `velocity` in px/s.
 */
export function swipeDirection(dx: number, velocity: number, width: number): -1 | 0 | 1 {
  if (Math.abs(velocity) > 300 && Math.abs(dx) > 10) {
    if (Math.sign(velocity) !== Math.sign(dx)) return 0;
    return dx < 0 ? 1 : -1;
  }
  if (Math.abs(dx) < width / 3) return 0;
  return dx < 0 ? 1 : -1;
}
