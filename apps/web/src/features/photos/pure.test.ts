import { describe, expect, it } from 'vitest';
import { formatBytes, formatDuration, fullDateLabel, monthLabel, monthPlaces, wallDate } from './format';
import { GAP, buildLayout, columnsFor, monthAt, yearMarks } from './layout';
import { IDENTITY, clampPan, zoomAt } from './viewer/gestures';

describe('layout', () => {
  it('picks ~150px columns, between 3 and 10', () => {
    expect(columnsFor(320)).toBe(3);
    expect(columnsFor(1050)).toBe(7);
    expect(columnsFor(4000)).toBe(10);
  });

  it('lays out the whole library from the month counts alone, months flowing into each other', () => {
    const layout = buildLayout(
      [
        { month: '2024-04-01', count: 7 },
        { month: '2024-03-01', count: 3 },
      ],
      610,
    );
    expect(layout.columns).toBe(4);
    expect(layout.cellSize).toBeCloseTo((610 - 3 * GAP) / 4);
    const row = layout.cellSize + GAP;
    expect(layout.rows.map((r) => r.segments)).toEqual([
      [{ month: '2024-04-01', from: 0, count: 4 }],
      [
        { month: '2024-04-01', from: 4, count: 3 },
        { month: '2024-03-01', from: 0, count: 1 },
      ],
      [{ month: '2024-03-01', from: 1, count: 2 }],
    ]);
    expect(layout.monthStarts).toEqual([
      { month: '2024-04-01', start: 0 },
      { month: '2024-03-01', start: row },
    ]);
    expect(layout.height).toBeCloseTo(3 * row);
    expect(monthAt(layout, 0)).toBe('2024-04-01');
    expect(monthAt(layout, layout.height - 1)).toBe('2024-03-01');
    // The second row starts with the end of April, so April is the month on screen there.
    expect(monthAt(layout, row + 1)).toBe('2024-04-01');
    expect(monthAt(buildLayout([], 300), 10)).toBeUndefined();
  });

  it('flows months into one grid of 4 columns on a phone', () => {
    const layout = buildLayout(
      [
        { month: '2024-04-01', count: 1 },
        { month: '2024-03-01', count: 6 },
      ],
      360,
    );
    expect(layout.columns).toBe(4);
    const [first, second] = layout.rows;
    expect(first?.segments).toEqual([
      { month: '2024-04-01', from: 0, count: 1 },
      { month: '2024-03-01', from: 0, count: 3 },
    ]);
    expect(second?.segments).toEqual([{ month: '2024-03-01', from: 3, count: 3 }]);
    expect(layout.monthStarts.map((m) => m.start)).toEqual([0, 0]);
  });

  it('puts each year at its 1 January, the bottom of its block', () => {
    const layout = buildLayout(
      [
        { month: '2025-02-01', count: 3 },
        { month: '2024-12-01', count: 3 },
        { month: '2024-01-01', count: 3 },
      ],
      450,
    );
    const [, dec] = layout.monthStarts;
    expect(yearMarks(layout)).toEqual([
      { year: '2025', at: (dec?.start ?? 0) / layout.height },
      { year: '2024', at: 1 },
    ]);
  });
});

describe('format', () => {
  it('reads wall-clock times without shifting them', () => {
    const date = wallDate('2024-04-12T23:42:05');
    expect([date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds()]).toEqual([12, 23, 42, 5]);
  });

  it('formats months, dates, durations and sizes', () => {
    expect(monthLabel('2024-04-01', 'fr')).toBe('Avril 2024');
    expect(fullDateLabel('2024-04-12T10:42:00', 'fr')).toBe('Vendredi 12 avril 2024 · 10:42');
    expect(formatDuration(12_000)).toBe('0:12');
    expect(formatDuration(3_725_000)).toBe('1:02:05');
    expect(formatBytes(4_200_000, 'en')).toBe('4.2 MB');
    expect(formatBytes(512, 'en')).toBe('512 byte');
  });

  it('summarises up to two places for a month header', () => {
    const at = (city: string | null, country: string | null = null) => ({ city, country }) as never;
    expect(monthPlaces([at('Kyoto'), at('Kyoto'), at(null, 'Japan')])).toBe('Kyoto, Japan');
    expect(monthPlaces([at('A'), at('B'), at('C')])).toBe('A, B…');
    expect(monthPlaces([at(null)])).toBe('');
  });
});

describe('gestures', () => {
  it('zooms around the finger and resets at 1×', () => {
    expect(zoomAt(IDENTITY, 2, { x: 100, y: 0 })).toEqual({ scale: 2, x: -100, y: 0 });
    expect(zoomAt({ scale: 2, x: 50, y: 0 }, 1, { x: 0, y: 0 })).toBe(IDENTITY);
  });

  it('never pans past the edges of the zoomed media', () => {
    const stage = { width: 400, height: 300 };
    expect(clampPan({ scale: 2, x: 999, y: -999 }, stage)).toEqual({ scale: 2, x: 200, y: -150 });
    expect(clampPan({ scale: 1, x: 10, y: 10 }, stage)).toBe(IDENTITY);
  });
});
