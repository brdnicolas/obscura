import type { TimelineMonth } from '@obscura/immich-adapter';

/** Space between tiles, like Photos on macOS. */
export const GAP = 2;
export const HEADER_HEIGHT = 64;

export type TimelineRow =
  | { kind: 'header'; key: string; month: string; start: number; size: number }
  | { kind: 'cells'; key: string; month: string; row: number; start: number; size: number };

export interface TimelineLayout {
  columns: number;
  cellSize: number;
  rows: TimelineRow[];
  height: number;
  /** Top offset of each month header, in the order of `months`. */
  monthStarts: { month: string; start: number }[];
}

/** Columns for a given width: ~150px tiles on desktop, never fewer than 3 on a phone. */
export function columnsFor(width: number): number {
  return Math.min(10, Math.max(3, Math.round(width / 150)));
}

/**
 * Square grid: every row has the same height, so the whole timeline can be laid out from the
 * month counts alone, before any asset is fetched. Scrolling never jumps when a month loads.
 */
export function buildLayout(months: TimelineMonth[], width: number): TimelineLayout {
  const columns = columnsFor(width);
  const cellSize = Math.max(0, (width - GAP * (columns - 1)) / columns);
  const rowSize = cellSize + GAP;
  const rows: TimelineRow[] = [];
  const monthStarts: TimelineLayout['monthStarts'] = [];
  let y = 0;
  for (const { month, count } of months) {
    monthStarts.push({ month, start: y });
    rows.push({ kind: 'header', key: `h-${month}`, month, start: y, size: HEADER_HEIGHT });
    y += HEADER_HEIGHT;
    const rowCount = Math.ceil(count / columns);
    for (let row = 0; row < rowCount; row++) {
      rows.push({ kind: 'cells', key: `r-${month}-${row}`, month, row, start: y, size: rowSize });
      y += rowSize;
    }
  }
  return { columns, cellSize, rows, height: y, monthStarts };
}

/** The month shown at a given offset (the last header at or above it). */
export function monthAt(layout: TimelineLayout, offset: number): string | undefined {
  let found = layout.monthStarts[0]?.month;
  for (const { month, start } of layout.monthStarts) {
    if (start > offset) break;
    found = month;
  }
  return found;
}
