import { describe, expect, it } from 'vitest';
import { earliest, minutesBetween, shiftLabel, toInputValue, withOffset } from './dates';

describe('dates', () => {
  it('fills a datetime field and sends the time with an offset', () => {
    expect(toInputValue('2024-04-12T10:42:00')).toBe('2024-04-12T10:42');
    expect(withOffset('2024-04-12T10:42', 120)).toBe('2024-04-12T10:42:00+02:00');
    expect(withOffset('2024-04-12T10:42:30', -210)).toBe('2024-04-12T10:42:00-03:30');
    expect(withOffset('2024-01-01T00:00', 0)).toBe('2024-01-01T00:00:00+00:00');
    // This device's offset by default: still the same wall-clock time.
    expect(withOffset('2024-07-01T12:00')).toMatch(/^2024-07-01T12:00:00[+-]\d\d:\d\d$/);
  });

  it('measures and names a shift', () => {
    expect(minutesBetween('2024-04-12T10:42:00', '2024-04-15T12:42')).toBe(3 * 1440 + 120);
    expect(minutesBetween('2024-04-12T10:42:00', '2024-04-12T09:57')).toBe(-45);
    expect(shiftLabel(3 * 1440 + 120, 'en').replace(/\s/g, ' ')).toBe('+3 days 2 hr');
    expect(shiftLabel(-45, 'en').replace(/\s/g, ' ')).toBe('−45 min');
    expect(shiftLabel(0, 'fr')).toBe('0');
    expect(shiftLabel(1441, 'fr').replace(/\s/g, ' ')).toBe('+1 j 1 min');
  });

  it('finds the earliest time', () => {
    expect(earliest(['2024-04-12T10:42:00', '2023-01-02T00:00:00', '2024-01-01T00:00:00'])).toBe(
      '2023-01-02T00:00:00',
    );
    expect(earliest([])).toBeUndefined();
  });
});
