import type { TimelineAsset, TimelineMonth } from '@obscura/immich-adapter';
import { Thumbnail } from '@obscura/ui';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import {
  type MouseEvent,
  type PointerEvent,
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { dayLabel, formatDuration, monthLabel, monthPlaces, placeOf } from './format';
import { GAP, type TimelineLayout, type TimelineRow, buildLayout, monthAt } from './layout';
import { monthQuery } from './queries';
import { Scrubber } from './Scrubber';
import { thumbhashUrl } from './thumbhash';
import styles from './Timeline.module.css';

export interface TileHandlers {
  /** Undefined outside selection mode. */
  isSelected: (id: string) => boolean | undefined;
  onTileClick: (event: MouseEvent, asset: TimelineAsset) => void;
  onTileLongPress: (asset: TimelineAsset) => void;
}

interface TimelineProps extends TileHandlers {
  months: TimelineMonth[];
}

/** Virtualised continuous grid of the whole library, with a time scrubber on the side. */
export function Timeline({ months, ...handlers }: TimelineProps) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useWidth(ref);
  const layout = useMemo(() => buildLayout(months, width), [months, width]);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    setMargin(ref.current ? ref.current.getBoundingClientRect().top + window.scrollY : 0);
  }, [width]);

  const virtualizer = useWindowVirtualizer({
    count: layout.rows.length,
    estimateSize: (i) => layout.rows[i]?.size ?? 0,
    getItemKey: (i) => layout.rows[i]?.key ?? i,
    overscan: 6,
    scrollMargin: margin,
  });
  useLayoutEffect(() => virtualizer.measure(), [virtualizer, layout]);

  return (
    <>
      <MonthPill layout={layout} margin={margin} />
      <div ref={ref} className={styles.grid} style={{ height: layout.height }}>
        {virtualizer.getVirtualItems().map((item) => {
          const row = layout.rows[item.index];
          if (!row) return null;
          return (
            <div
              key={item.key}
              className={styles.row}
              style={{ height: row.size, transform: `translateY(${item.start - margin}px)` }}
            >
              <CellsRow row={row} layout={layout} {...handlers} />
            </div>
          );
        })}
      </div>
      <Scrubber layout={layout} margin={margin} />
    </>
  );
}

function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.round(el.getBoundingClientRect().width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

interface CellsRowProps extends TileHandlers {
  row: TimelineRow;
  layout: TimelineLayout;
}

/** One row of tiles. In the continuous grid a row can hold the end of one month and the start of the next. */
const CellsRow = memo(function CellsRow({ row, layout, ...handlers }: CellsRowProps) {
  const results = useQueries({ queries: row.segments.map((segment) => monthQuery(segment.month)) });
  return (
    <div
      className={styles.cells}
      style={{ gridTemplateColumns: `repeat(${layout.columns}, 1fr)`, gap: GAP, height: layout.cellSize }}
    >
      {row.segments.map((segment, i) => {
        const assets = results[i]?.data?.slice(segment.from, segment.from + segment.count);
        return assets
          ? assets.map((asset) => <Tile key={asset.id} asset={asset} {...handlers} />)
          : Array.from({ length: segment.count }, (_, k) => (
              <div key={`${segment.month}-${k}`} className={styles.placeholder} />
            ));
      })}
    </div>
  );
});

/**
 * A floating pill names the month (and its places) at the top of the screen once the grid is
 * scrolled. Sticky inside the page, so it follows the grid's left edge beside the sidebar too.
 */
function MonthPill({ layout, margin }: { layout: TimelineLayout; margin: number }) {
  const { i18n } = useTranslation();
  const [offset, setOffset] = useState<number | null>(null);
  useEffect(() => {
    const update = () => {
      const y = window.scrollY - margin;
      setOffset(y > 0 ? y : null);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [margin]);
  const month = offset === null ? undefined : monthAt(layout, offset);
  const { data } = useQuery({ ...monthQuery(month ?? ''), enabled: Boolean(month) });
  const places = data ? monthPlaces(data) : '';
  return (
    <div className={styles.pillAnchor} aria-hidden>
      {month && (
        <div className={styles.monthPill}>
          {monthLabel(month, i18n.language)}
          {places && <span className={styles.pillPlaces}>{places}</span>}
        </div>
      )}
    </div>
  );
}

const LONG_PRESS_MS = 450;

function Tile({ asset, isSelected, onTileClick, onTileLongPress }: { asset: TimelineAsset } & TileHandlers) {
  const { t, i18n } = useTranslation();
  const timer = useRef<number | undefined>(undefined);
  const longPressed = useRef(false);
  const place = placeOf(asset);
  const details = [dayLabel(asset.takenAt, i18n.language), place].filter(Boolean).join(', ');
  const hash = thumbhashUrl(asset.thumbhash);
  const selected = isSelected(asset.id);

  const cancel = () => window.clearTimeout(timer.current);
  const onPointerDown = (event: PointerEvent) => {
    longPressed.current = false;
    if (event.pointerType !== 'touch') return;
    timer.current = window.setTimeout(() => {
      longPressed.current = true;
      onTileLongPress(asset);
    }, LONG_PRESS_MS);
  };

  return (
    <Thumbnail
      src={immich.assetThumbnailUrl(asset.id)}
      alt={t(asset.kind === 'video' ? 'photos.altVideo' : 'photos.altPhoto', { details })}
      favorite={asset.isFavorite}
      data-asset-id={asset.id}
      className={styles.tile}
      style={hash ? { backgroundImage: `url(${hash})` } : undefined}
      onPointerDown={onPointerDown}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => {
        if (longPressed.current) e.preventDefault();
      }}
      onClick={(event) => {
        if (longPressed.current) {
          longPressed.current = false;
          return;
        }
        onTileClick(event, asset);
      }}
      {...(selected !== undefined ? { selected } : {})}
      {...(asset.durationMs !== null && asset.kind === 'video'
        ? { duration: formatDuration(asset.durationMs) }
        : {})}
    />
  );
}
