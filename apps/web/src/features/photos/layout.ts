import type { TimelineMonth } from '@obscura/immich-adapter';

/** Space between tiles, like Photos on macOS. */
export const GAP = 2;
/** Below this grid width (phones) the grid has a fixed number of columns. */
export const PHONE_BELOW = 600;
export const PHONE_COLUMNS = 4;

/** A run of consecutive assets of one month inside a row. */
export interface RowSegment {
  month: string;
  /** Index of the first asset within its month. */
  from: number;
  count: number;
}

/** One row of tiles; it can hold the end of one month and the start of the next. */
export interface TimelineRow {
  key: string;
  segments: RowSegment[];
  start: number;
  size: number;
}

export interface TimelineLayout {
  columns: number;
  cellSize: number;
  rows: TimelineRow[];
  height: number;
  /** Top offset of each month (the row holding its first asset), newest first. */
  monthStarts: { month: string; start: number }[];
}

/** Columns for a given width: ~150px tiles on desktop, never fewer than 3. */
export function columnsFor(width: number): number {
  return Math.min(10, Math.max(3, Math.round(width / 150)));
}

/**
 * One continuous square grid, like Photos: months flow into each other without headers and a
 * floating pill names the month on screen. Every row has the same height, so the whole timeline
 * is laid out from the month counts alone, before any asset is fetched: scrolling never jumps.
 */
export function buildLayout(months: TimelineMonth[], width: number): TimelineLayout {
  const columns = width > 0 && width < PHONE_BELOW ? PHONE_COLUMNS : columnsFor(width);
  const cellSize = Math.max(0, (width - GAP * (columns - 1)) / columns);
  const rowSize = cellSize + GAP;
  const rows: TimelineRow[] = [];
  const monthStarts: TimelineLayout['monthStarts'] = [];
  let y = 0;
  let current: RowSegment[] = [];
  let filled = 0;
  const flush = () => {
    const first = current[0];
    if (!first) return;
    rows.push({ key: `r-${first.month}-${first.from}`, segments: current, start: y, size: rowSize });
    y += rowSize;
    current = [];
    filled = 0;
  };
  for (const { month, count } of months) {
    if (count === 0) continue;
    monthStarts.push({ month, start: y });
    let from = 0;
    while (from < count) {
      const take = Math.min(columns - filled, count - from);
      current.push({ month, from, count: take });
      from += take;
      filled += take;
      if (filled === columns) flush();
    }
  }
  flush();
  return { columns, cellSize, rows, height: y, monthStarts };
}

/** The month shown at a given offset (the last month starting at or above it). */
export function monthAt(layout: TimelineLayout, offset: number): string | undefined {
  let found = layout.monthStarts[0]?.month;
  for (const { month, start } of layout.monthStarts) {
    if (start > offset) break;
    found = month;
  }
  return found;
}

/**
 * Year landmarks as fractions of the timeline height. The timeline runs newest first, so a year
 * begins (1 January) at the bottom of its block: where the next, older year starts.
 */
export function yearMarks(layout: TimelineLayout): { year: string; at: number }[] {
  if (!layout.height) return [];
  const marks: { year: string; at: number }[] = [];
  const starts = layout.monthStarts;
  starts.forEach(({ month }, i) => {
    const year = month.slice(0, 4);
    const next = starts[i + 1];
    if (next?.month.startsWith(year)) return; // not the year's oldest month
    marks.push({ year, at: (next ? next.start : layout.height) / layout.height });
  });
  return marks;
}
