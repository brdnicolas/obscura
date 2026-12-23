import type { AssetKind } from '@obscura/immich-adapter';
import { Spinner, cx } from '@obscura/ui';
import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../../lib/immich';
import { thumbhashUrl } from '../thumbhash';
import { type Point, type View, clampPan, IDENTITY, swipeDirection, zoomAt } from './gestures';
import { createStrip, GAP } from './strip';
import styles from './Viewer.module.css';

interface Slide {
  id: string;
  kind: AssetKind;
  thumbhash: string | null;
}

interface StageProps {
  assetId: string;
  kind: AssetKind;
  thumbhash: string | null;
  alt: string;
  /**
   * The photos around this one, nearest first, drawn beside it so a swipe slides from one to the
   * other. Two on each side: with quick swipes the last-but-one photo is still leaving the screen.
   */
  before: readonly Slide[];
  after: readonly Slide[];
  onPrevious: (() => void) | undefined;
  onNext: (() => void) | undefined;
  onDismiss: () => void;
  onTap: () => void;
  /** Laid exactly over the photo, following zoom and pan (face boxes). */
  overlay?: ReactNode;
  /** Width / height of the photo, to place `overlay` on it. */
  ratio?: number | null;
}

const DISMISS = 120;
const AT_REST = 'translate3d(0px, 0px, 0) scale(1)';
/** Height of the browser's own video controls. */
const VIDEO_CONTROLS = 96;
const DOUBLE_TAP_MS = 280;
const MAX_ZOOM = 5;

/**
 * The media itself. Images: pinch, double tap, ctrl+wheel (trackpad pinch) to zoom, drag to pan.
 * At rest: swipe sideways for the neighbours, pull down to close, tap to hide the chrome.
 * Videos keep their native controls, and can be swiped too (not from their timeline).
 */
export function Stage({
  assetId,
  kind,
  thumbhash,
  alt,
  before,
  after,
  onPrevious,
  onNext,
  onDismiss,
  onTap,
  overlay,
  ratio,
}: StageProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [strip] = useState(createStrip);
  const stripRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    strip.attach(stripRef.current);
    return () => strip.attach(null);
  }, [strip]);
  useLayoutEffect(() => strip.arrive(), [strip, assetId]);
  const [view, setView] = useState<View>(IDENTITY);
  /** How far the photo is pulled down to close. */
  const [pull, setPull] = useState(0);
  const [animate, setAnimate] = useState(false);
  // Another photo: back to its natural size, without unmounting the ones already on screen.
  const [shown, setShown] = useState(assetId);
  if (shown !== assetId) {
    setShown(assetId);
    setView(IDENTITY);
    setPull(0);
    setAnimate(false);
  }
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<{
    mode: 'none' | 'pan' | 'swipe' | 'dismiss' | 'pinch';
    start: Point;
    startView: View;
    startDistance: number;
    moved: boolean;
    /** Where the strip was when the finger landed on it (it may still have been sliding). */
    stripX: number;
    /** The last positions, to know the finger's speed on release. */
    trail: { x: number; t: number }[];
  }>({
    mode: 'none',
    start: { x: 0, y: 0 },
    startView: IDENTITY,
    startDistance: 0,
    moved: false,
    stripX: 0,
    trail: [],
  });
  const lastTap = useRef(0);
  const tapTimer = useRef<number | undefined>(undefined);
  const zoomed = view.scale > 1.01;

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
    if (e.button !== 0) return;
    const video = kind === 'video';
    // The native timeline is dragged sideways too: leave it alone.
    if (video && e.clientY > size().top + size().height - VIDEO_CONTROLS) return;
    // A video keeps its clicks (play, pause) until the finger really moves.
    if (!video) e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setAnimate(false);
    const g = gesture.current;
    if (pointers.current.size === 2 && !video) {
      strip.release(0, 0);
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
        stripX: strip.grab(),
        trail: [{ x: e.clientX, t: e.timeStamp }],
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
      if (g.mode !== 'none') e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (g.mode === 'pan')
      setView(clampPan({ ...g.startView, x: g.startView.x + dx, y: g.startView.y + dy }, size()));
    else if (g.mode === 'swipe') {
      // Resist at the ends of the library.
      const blocked = (dx > 0 && !onPrevious) || (dx < 0 && !onNext);
      strip.move(g.stripX + (blocked ? dx / 4 : dx));
      g.trail = [...g.trail.filter((p) => e.timeStamp - p.t < 100), { x: e.clientX, t: e.timeStamp }];
    } else if (g.mode === 'dismiss') setPull(Math.max(0, dy));
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (pointers.current.size > 0) return; // still pinching with the other finger
    setAnimate(true);
    if (g.mode === 'swipe') {
      const first = g.trail.find((p) => e.timeStamp - p.t < 100);
      const elapsed = first ? e.timeStamp - first.t : 0;
      const velocity = first && elapsed > 0 ? ((e.clientX - first.x) / elapsed) * 1000 : 0;
      const direction =
        e.type === 'pointercancel' ? 0 : swipeDirection(e.clientX - g.start.x, velocity, size().width);
      const go = direction === 1 ? onNext : direction === -1 ? onPrevious : undefined;
      strip.release(go ? direction : 0, velocity);
      go?.();
    } else if (g.mode === 'dismiss') {
      if (pull > DISMISS) onDismiss();
      setPull(0);
    } else if (!g.moved) {
      strip.release(0, 0);
      // A touch the system took over, or one that travelled without a move event, is not a tap.
      const travelled = Math.hypot(e.clientX - g.start.x, e.clientY - g.start.y) >= 8;
      g.mode = 'none';
      if (kind === 'video' || e.type === 'pointercancel' || travelled) return;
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

  const fade = pull > 0 ? Math.max(0.3, 1 - pull / 400) : 1;
  const transform =
    `translate3d(${view.x}px, ${pull + view.y}px, 0) ` +
    `scale(${view.scale * (pull > 0 ? Math.max(0.8, 1 - pull / 1200) : 1)})`;
  const slides = [
    ...before.map((slide, i) => ({ ...slide, at: -1 - i })).reverse(),
    { id: assetId, kind, thumbhash, at: 0 },
    ...after.map((slide, i) => ({ ...slide, at: 1 + i })),
  ];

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
      <div ref={stripRef} className={styles.strip}>
        {/* Keyed by photo: a neighbour that becomes the current one keeps its loaded image. */}
        {slides.map((slide) => (
          <div
            key={slide.id}
            className={styles.slide}
            style={{ transform: `translate3d(calc(${slide.at} * (100% + ${GAP}px)), 0, 0)` }}
            aria-hidden={slide.at !== 0 || undefined}
          >
            <div
              className={cx(styles.media, slide.at === 0 && animate && styles.animate)}
              // Always a transform: gaining or losing one makes Safari redraw the photo, black for a frame.
              style={{ transform: slide.at === 0 ? transform : AT_REST }}
            >
              {slide.kind === 'video' && slide.at === 0 ? (
                <video
                  className={styles.video}
                  src={immich.assetVideoUrl(slide.id)}
                  poster={immich.assetThumbnailUrl(slide.id, 'preview', slide.thumbhash)}
                  controls
                  autoPlay
                  playsInline
                />
              ) : (
                <Picture slide={slide} alt={slide.at === 0 ? alt : ''} />
              )}
              {slide.at === 0 && slide.kind === 'image' && overlay && ratio ? (
                <div className={styles.overlay} style={{ '--ratio': ratio } as CSSProperties}>
                  {overlay}
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** One photo: its blur, then the grid's thumbnail, then the sharp preview over them. */
function Picture({ slide, alt }: { slide: Slide; alt: string }) {
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState(false);
  const hash = thumbhashUrl(slide.thumbhash);
  return (
    <>
      {hash && <img className={styles.image} src={hash} alt="" aria-hidden draggable={false} />}
      <img
        className={styles.image}
        src={immich.assetThumbnailUrl(slide.id, 'thumbnail', slide.thumbhash)}
        alt=""
        aria-hidden
        draggable={false}
      />
      <img
        className={cx(styles.image, styles.preview, loaded && styles.loaded)}
        src={immich.assetThumbnailUrl(slide.id, 'preview', slide.thumbhash)}
        alt={alt}
        draggable={false}
        onLoad={() => setLoaded(true)}
      />
      {!loaded && !hash && (
        <div className={styles.spinner}>
          <Spinner label={t('viewer.loading')} />
        </div>
      )}
    </>
  );
}
