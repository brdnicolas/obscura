import type { Face } from '@obscura/immich-adapter';
import { cx } from '@obscura/ui';
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './Viewer.module.css';

type Box = Face['box'];

/** Smallest face that can be drawn, as a fraction of the photo's side. */
const MIN = 0.02;

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Laid exactly over the photo (inside the zoomed layer, so it follows zoom and pan). Outlines the
 * face hovered in the info panel; while drawing, a drag traces the box of a new face.
 */
export function FaceLayer({
  faces,
  highlight,
  drawing,
  pending = null,
  onDrawn,
  onCancel,
}: {
  faces: Face[];
  highlight: string | null;
  drawing: boolean;
  /** A box drawn and waiting for its person: it stays on the photo meanwhile. */
  pending?: Box | null;
  onDrawn: (box: Box) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const layer = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [box, setBox] = useState<Box | null>(null);

  // Escape stops drawing (the viewer stays open: it ignores Escape while drawing).
  useEffect(() => {
    if (!drawing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      start.current = null;
      setBox(null);
      onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawing, onCancel]);

  const at = (event: ReactPointerEvent) => {
    const r = layer.current?.getBoundingClientRect();
    if (!r || r.width === 0 || r.height === 0) return { x: 0, y: 0 };
    return { x: clamp((event.clientX - r.left) / r.width), y: clamp((event.clientY - r.top) / r.height) };
  };
  const between = (a: { x: number; y: number }, b: { x: number; y: number }): Box => ({
    left: Math.min(a.x, b.x),
    top: Math.min(a.y, b.y),
    right: Math.max(a.x, b.x),
    bottom: Math.max(a.y, b.y),
  });

  const shown = drawing ? faces : faces.filter((f) => f.id === highlight);

  return (
    <div
      ref={layer}
      className={cx(styles.faceLayer, drawing && styles.drawing)}
      data-testid="face-layer"
      // While drawing, the photo's own gestures (swipe, zoom, tap) stay out of the way.
      {...(drawing
        ? {
            onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
              event.stopPropagation();
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture?.(event.pointerId);
              start.current = at(event);
              setBox(null);
            },
            onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
              event.stopPropagation();
              if (start.current) setBox(between(start.current, at(event)));
            },
            onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => {
              event.stopPropagation();
              const from = start.current;
              start.current = null;
              if (!from) return;
              const drawn = between(from, at(event));
              setBox(null);
              if (drawn.right - drawn.left >= MIN && drawn.bottom - drawn.top >= MIN) onDrawn(drawn);
            },
            onClick: (event: React.MouseEvent) => event.stopPropagation(),
          }
        : {})}
    >
      {shown.map((face) => (
        <span
          key={face.id}
          className={cx(styles.faceBox, face.id === highlight && styles.faceBoxOn)}
          style={place(face.box)}
          aria-hidden
        />
      ))}
      {(box ?? pending) && (
        <span
          className={cx(styles.faceBox, styles.faceBoxOn)}
          style={place((box ?? pending) as Box)}
          aria-hidden
        />
      )}
      {drawing && (
        <p className={styles.drawHint} role="status">
          {t('faces.drawHint')}
        </p>
      )}
    </div>
  );
}

const place = (b: Box) => ({
  left: `${b.left * 100}%`,
  top: `${b.top * 100}%`,
  width: `${(b.right - b.left) * 100}%`,
  height: `${(b.bottom - b.top) * 100}%`,
});
