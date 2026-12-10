import { describe, expect, it } from 'vitest';
import { formatBytes, formatDuration, fullDateLabel, monthLabel, monthPlaces, wallDate } from './format';
import { GAP, HEADER_HEIGHT, buildLayout, columnsFor, monthAt } from './layout';
import { IDENTITY, clampPan, zoomAt } from './viewer/gestures';

describe('layout', () => {
  it('picks ~150px columns, between 3 and 10', () => {
    expect(columnsFor(320)).toBe(3);
    expect(columnsFor(1050)).toBe(7);
    expect(columnsFor(4000)).toBe(10);
  });

  it('lays out the whole library from the month counts alone', () => {
    const layout = buildLayout(
      [
        { month: '2024-04-01', count: 7 },
        { month: '2024-03-01', count: 3 },
      ],
      450,
    );
    expect(layout.columns).toBe(3);
    expect(layout.cellSize).toBeCloseTo((450 - 2 * GAP) / 3);
    const row = layout.cellSize + GAP;
    expect(layout.rows.map((r) => r.kind)).toEqual(['header', 'cells', 'cells', 'cells', 'header', 'cells']);
    expect(layout.monthStarts).toEqual([
      { month: '2024-04-01', start: 0 },
      { month: '2024-03-01', start: HEADER_HEIGHT + 3 * row },
    ]);
    expect(layout.height).toBeCloseTo(2 * HEADER_HEIGHT + 4 * row);
    expect(monthAt(layout, 0)).toBe('2024-04-01');
    expect(monthAt(layout, layout.height - 1)).toBe('2024-03-01');
    expect(monthAt(buildLayout([], 300), 10)).toBeUndefined();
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
