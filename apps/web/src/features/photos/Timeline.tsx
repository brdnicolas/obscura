import type { TimelineAsset, TimelineMonth } from '@obscura/immich-adapter';
import { Text, Thumbnail } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { type MouseEvent, type PointerEvent, memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { dayLabel, formatDuration, monthLabel, monthPlaces, placeOf } from './format';
import { GAP, type TimelineLayout, type TimelineRow, buildLayout } from './layout';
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

/** Virtualised month-by-month grid of the whole library, with a time scrubber on the side. */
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

  const counts = useMemo(() => new Map(months.map((m) => [m.month, m.count])), [months]);

  return (
    <>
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
              {row.kind === 'header' ? (
                <MonthHeader month={row.month} />
              ) : (
                <CellsRow row={row} layout={layout} count={counts.get(row.month) ?? 0} {...handlers} />
              )}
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

function MonthHeader({ month }: { month: string }) {
  const { i18n } = useTranslation();
  const { data } = useQuery(monthQuery(month));
  const places = data ? monthPlaces(data) : '';
  return (
    <header className={styles.header}>
      <Text variant="title2" as="h2">
        {monthLabel(month, i18n.language)}
      </Text>
      {places && (
        <Text variant="callout" tone="secondary" as="span" className={styles.places}>
          {places}
        </Text>
      )}
    </header>
  );
}

interface CellsRowProps extends TileHandlers {
  row: Extract<TimelineRow, { kind: 'cells' }>;
  layout: TimelineLayout;
  count: number;
}

const CellsRow = memo(function CellsRow({ row, layout, count, ...handlers }: CellsRowProps) {
  const { data } = useQuery(monthQuery(row.month));
  const from = row.row * layout.columns;
  const assets = data?.slice(from, from + layout.columns);
  const placeholders = Math.max(0, Math.min(layout.columns, count - from));
  return (
    <div
      className={styles.cells}
      style={{ gridTemplateColumns: `repeat(${layout.columns}, 1fr)`, gap: GAP, height: layout.cellSize }}
    >
      {assets
        ? assets.map((asset) => <Tile key={asset.id} asset={asset} {...handlers} />)
        : Array.from({ length: placeholders }, (_, i) => <div key={i} className={styles.placeholder} />)}
    </div>
  );
});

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
