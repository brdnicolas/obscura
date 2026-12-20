/** Wall-clock times are written `2024-04-12T10:42:00`: the time on the photo, with no zone. */

/** The value of an `<input type="datetime-local">`: `2024-04-12T10:42`. */
export function toInputValue(wall: string): string {
  return wall.slice(0, 16);
}

/**
 * A wall-clock time chosen here, as ISO 8601 with an offset (Immich wants one). Without
 * `offsetMinutes`, this device's offset on that day, so summer time is right.
 */
export function withOffset(wall: string, offsetMinutes?: number): string {
  const minute = toInputValue(wall);
  const offset = offsetMinutes ?? -new Date(minute).getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const abs = Math.abs(offset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${minute}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Minutes from one wall-clock time to another, read as written (no zone, no summer time). */
export function minutesBetween(from: string, to: string): number {
  const at = (wall: string) => Date.parse(`${toInputValue(wall)}:00Z`);
  return Math.round((at(to) - at(from)) / 60_000);
}

/** A shift as people say it: "+3 j 2 h", "−45 min" (French), "+1 day 5 hr" (English). */
export function shiftLabel(minutes: number, locale: string): string {
  if (minutes === 0) return '0';
  const abs = Math.abs(minutes);
  const parts = (
    [
      ['day', Math.floor(abs / 1440)],
      ['hour', Math.floor((abs % 1440) / 60)],
      ['minute', abs % 60],
    ] as const
  )
    .filter(([, value]) => value > 0)
    .map(([unit, value]) =>
      new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short' }).format(value),
    );
  return `${minutes < 0 ? '−' : '+'}${parts.join(' ')}`;
}

/** The earliest of some wall-clock times (they sort as text). */
export function earliest(walls: string[]): string | undefined {
  return [...walls].sort()[0];
}
