import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { monthLabel } from './format';
import { type TimelineLayout, monthAt, yearMarks } from './layout';
import styles from './Scrubber.module.css';

interface ScrubberProps {
  layout: TimelineLayout;
  /** Distance from the top of the page to the top of the grid. */
  margin: number;
}

/**
 * Time scrubber on the right edge: years as landmarks, a thumb for the current position, and a
 * month bubble while dragging. Drag (or click) anywhere on it to jump through the library.
 */
export function Scrubber({ layout, margin }: ScrubberProps) {
  const { t, i18n } = useTranslation();
  const track = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);

  const [scrolling, setScrolling] = useState(false);

  // The track maps the scrollable range (the thumb is at the top of the screen), not the full height.
  const scrollable = Math.max(1, layout.height - window.innerHeight + margin);

  // Each year sits at its 1 January: the thumb reaches the mark when that day is at the top of the
  // screen. Drop labels that would overlap the previous one (less than 4% apart).
  const years = useMemo(() => {
    const marks = yearMarks(layout).map((m) => ({
      ...m,
      at: Math.min(1, (m.at * layout.height + margin) / scrollable),
    }));
    return marks.filter((m, i) => i === 0 || m.at - (marks[i - 1]?.at ?? 0) >= 0.04);
  }, [layout, margin, scrollable]);

  useEffect(() => {
    const update = () => {
      const scrollable = Math.max(1, layout.height - window.innerHeight + margin);
      setPosition(Math.min(1, Math.max(0, window.scrollY / scrollable)));
    };
    update();
    // On phones the years only show while scrolling: flag it, and clear it after a pause.
    let idle: number | undefined;
    const onScroll = () => {
      update();
      setScrolling(true);
      window.clearTimeout(idle);
      idle = window.setTimeout(() => setScrolling(false), 1200);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(idle);
    };
  }, [layout, margin]);

  // The scrubber replaces the native scrollbar while it is on screen.
  const visible = layout.monthStarts.length >= 2;
  useEffect(() => {
    if (!visible) return;
    const root = document.documentElement;
    root.classList.add('hide-scrollbar');
    return () => root.classList.remove('hide-scrollbar');
  }, [visible]);

  if (!visible) return null;

  const fractionAt = (clientY: number) => {
    const rect = track.current?.getBoundingClientRect();
    if (!rect?.height) return 0;
    return Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
  };
  const jump = (fraction: number) => {
    const scrollable = Math.max(0, layout.height - window.innerHeight + margin);
    window.scrollTo({ top: fraction * scrollable });
    setDrag(fraction);
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    jump(fractionAt(event.clientY));
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag !== null) jump(fractionAt(event.clientY));
  };
  const stop = () => setDrag(null);

  const shown = drag ?? position;
  // The grid offset at the top of the screen (the page header sits above the grid).
  const month = monthAt(layout, Math.max(0, shown * scrollable - margin));

  return (
    <div
      ref={track}
      className={styles.track}
      data-no-marquee
      data-dragging={drag !== null || undefined}
      data-scrolling={scrolling || undefined}
      role="slider"
      tabIndex={-1}
      aria-label={t('photos.scrubber')}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(shown * 100)}
      aria-valuetext={month ? monthLabel(month, i18n.language) : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      {years.map(({ year, at }) => (
        <span key={year} className={styles.year} style={{ top: `${at * 100}%` }}>
          {year}
        </span>
      ))}
      <span className={styles.thumb} style={{ top: `${shown * 100}%` }} />
      {drag !== null && month && (
        <span className={styles.bubble} style={{ top: `${shown * 100}%` }}>
          {monthLabel(month, i18n.language)}
        </span>
      )}
    </div>
  );
}
