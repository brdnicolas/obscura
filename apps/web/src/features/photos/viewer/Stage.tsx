import type { AssetKind } from '@obscura/immich-adapter';
import { Spinner, cx } from '@obscura/ui';
import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../../lib/immich';
import { thumbhashUrl } from '../thumbhash';
import { type Point, type View, clampPan, IDENTITY, zoomAt } from './gestures';
import styles from './Viewer.module.css';

interface StageProps {
  assetId: string;
  kind: AssetKind;
  thumbhash: string | null;
  alt: string;
  onPrevious: (() => void) | undefined;
  onNext: (() => void) | undefined;
  onDismiss: () => void;
  onTap: () => void;
  /** Laid exactly over the photo, following zoom and pan (face boxes). */
  overlay?: ReactNode;
  /** Width / height of the photo, to place `overlay` on it. */
  ratio?: number | null;
}

const SWIPE = 80;
const DISMISS = 120;
const DOUBLE_TAP_MS = 280;
const MAX_ZOOM = 5;

/**
 * The media itself. Images: pinch, double tap, ctrl+wheel (trackpad pinch) to zoom, drag to pan.
 * At rest: swipe sideways for the neighbours, pull down to close, tap to hide the chrome.
 * Videos keep their native controls; arrows and keys still navigate.
 */
export function Stage({
  assetId,
  kind,
  thumbhash,
  alt,
  onPrevious,
  onNext,
  onDismiss,
  onTap,
  overlay,
  ratio,
}: StageProps) {
  const { t } = useTranslation();
  const frame = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(IDENTITY);
  const [drag, setDrag] = useState<Point>({ x: 0, y: 0 });
  const [animate, setAnimate] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<{
    mode: 'none' | 'pan' | 'swipe' | 'dismiss' | 'pinch';
    start: Point;
    startView: View;
    startDistance: number;
    moved: boolean;
  }>({ mode: 'none', start: { x: 0, y: 0 }, startView: IDENTITY, startDistance: 0, moved: false });
  const lastTap = useRef(0);
  const tapTimer = useRef<number | undefined>(undefined);
  const zoomed = view.scale > 1.01;
  const hash = thumbhashUrl(thumbhash);

  const size = () => {
    const rect = frame.current?.getBoundingClientRect();
    return { width: rect?.width ?? 0, height: rect?.height ?? 0, left: rect?.left ?? 0, top: rect?.top ?? 0 };
  };
  const local = (p: Point): Point => {
    const s = size();
    return { x: p.x - s.left - s.width / 2, y: p.y - s.top - s.height / 2 };
  };

  // Trackpad pinch arrives as ctrl+wheel; it needs a non-passive listener to stop page zoom.
  useEffect(() => {
    const el = frame.current;
    if (!el || kind !== 'image') return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && view.scale <= 1.01) return;
      e.preventDefault();
      setAnimate(false);
      setView((v) => {
        const s = size();
        if (!e.ctrlKey) return clampPan({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }, s);
        const scale = Math.min(MAX_ZOOM, Math.max(1, v.scale * Math.exp(-e.deltaY / 100)));
        return clampPan(zoomAt(v, scale, local({ x: e.clientX, y: e.clientY })), s);
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (kind !== 'image' || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setAnimate(false);
    const g = gesture.current;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      Object.assign(g, {
        mode: 'pinch',
        startView: view,
        startDistance: Math.hypot(a.x - b.x, a.y - b.y),
        moved: true,
      });
    } else {
      Object.assign(g, {
        mode: 'none',
        start: { x: e.clientX, y: e.clientY },
        startView: view,
        moved: false,
      });
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (g.mode === 'pinch' && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [Point, Point];
      const scale = Math.min(
        MAX_ZOOM,
        Math.max(1, g.startView.scale * (Math.hypot(a.x - b.x, a.y - b.y) / g.startDistance)),
      );
      setView(
        clampPan(zoomAt(g.startView, scale, local({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })), size()),
      );
      return;
    }
    const dx = e.clientX - g.start.x;
    const dy = e.clientY - g.start.y;
    if (g.mode === 'none') {
      if (Math.hypot(dx, dy) < 8) return;
      g.moved = true;
      g.mode = zoomed ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'swipe' : dy > 0 ? 'dismiss' : 'none';
    }
    if (g.mode === 'pan')
      setView(clampPan({ ...g.startView, x: g.startView.x + dx, y: g.startView.y + dy }, size()));
    else if (g.mode === 'swipe') {
      // Resist at the ends of the library.
      const blocked = (dx > 0 && !onPrevious) || (dx < 0 && !onNext);
      setDrag({ x: blocked ? dx / 4 : dx, y: 0 });
    } else if (g.mode === 'dismiss') setDrag({ x: 0, y: Math.max(0, dy) });
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (pointers.current.size > 0) return; // still pinching with the other finger
    setAnimate(true);
    if (g.mode === 'swipe') {
      if (drag.x < -SWIPE && onNext) onNext();
      else if (drag.x > SWIPE && onPrevious) onPrevious();
      setDrag({ x: 0, y: 0 });
    } else if (g.mode === 'dismiss') {
      if (drag.y > DISMISS) onDismiss();
      setDrag({ x: 0, y: 0 });
    } else if (!g.moved) {
      const now = Date.now();
      if (now - lastTap.current < DOUBLE_TAP_MS) {
        window.clearTimeout(tapTimer.current);
        lastTap.current = 0;
        setView(
          zoomed ? IDENTITY : clampPan(zoomAt(view, 2.5, local({ x: e.clientX, y: e.clientY })), size()),
        );
      } else {
        lastTap.current = now;
        tapTimer.current = window.setTimeout(onTap, DOUBLE_TAP_MS);
      }
    }
    g.mode = 'none';
  };

  useEffect(() => () => window.clearTimeout(tapTimer.current), []);

  const fade = drag.y > 0 ? Math.max(0.3, 1 - drag.y / 400) : 1;
  const transform =
    `translate3d(${drag.x + view.x}px, ${drag.y + view.y}px, 0) ` +
    `scale(${view.scale * (drag.y > 0 ? Math.max(0.8, 1 - drag.y / 1200) : 1)})`;

  return (
    <div
      ref={frame}
      className={cx(styles.stage, zoomed && styles.zoomed)}
      style={{ backgroundColor: `rgb(0 0 0 / ${fade})` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      data-testid="viewer-stage"
    >
      <div className={cx(styles.media, animate && styles.animate)} style={{ transform }}>
        {kind === 'video' ? (
          <video
            className={styles.video}
            src={immich.assetVideoUrl(assetId)}
            poster={immich.assetThumbnailUrl(assetId, 'preview', thumbhash)}
            controls
            autoPlay
            playsInline
          />
        ) : (
          <>
            {hash && <img className={styles.image} src={hash} alt="" aria-hidden draggable={false} />}
            <img
              className={styles.image}
              src={immich.assetThumbnailUrl(assetId, 'thumbnail', thumbhash)}
              alt=""
              aria-hidden
              draggable={false}
            />
            <img
              className={cx(styles.image, styles.preview, loaded && styles.loaded)}
              src={immich.assetThumbnailUrl(assetId, 'preview', thumbhash)}
              alt={alt}
              draggable={false}
              onLoad={() => setLoaded(true)}
            />
            {overlay && ratio ? (
              <div className={styles.overlay} style={{ '--ratio': ratio } as CSSProperties}>
                {overlay}
              </div>
            ) : null}
          </>
        )}
      </div>
      {kind === 'image' && !loaded && !hash && (
        <div className={styles.spinner}>
          <Spinner label={t('viewer.loading')} />
        </div>
      )}
    </div>
  );
}
