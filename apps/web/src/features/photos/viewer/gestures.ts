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
