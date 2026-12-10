import type { TimelineAsset } from '@obscura/immich-adapter';

/** `YYYY-MM-DDTHH:mm:ss` wall-clock time as a Date in the browser's zone, without shifting it. */
export function wallDate(value: string): Date {
  const [date = '', time = '00:00:00'] = value.split('T');
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  const [hh = 0, mm = 0, ss = 0] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, ss);
}

/** `2024-04-01` → `Avril 2024` (capitalised, as a heading). */
export function monthLabel(month: string, locale: string): string {
  const label = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(wallDate(month));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** `12 avril 2024` */
export function dayLabel(takenAt: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(
    wallDate(takenAt),
  );
}

/** `Vendredi 12 avril 2024 · 10:42` */
export function fullDateLabel(takenAt: string, locale: string): string {
  const date = wallDate(takenAt);
  const day = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(date);
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${time}`;
}

export function timeLabel(takenAt: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(wallDate(takenAt));
}

/** 12_000 → `0:12`, 3_725_000 → `1:02:05`. */
export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** 4_200_000 → `4,2 Mo` in French. */
export function formatBytes(bytes: number, locale: string): string {
  const units = ['B', 'kB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit++;
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: (['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const)[unit] ?? 'byte',
    unitDisplay: 'short',
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(value);
}

/** Place shown under a date: city, else country. */
export function placeOf(asset: Pick<TimelineAsset, 'city' | 'country'>): string | null {
  return asset.city ?? asset.country ?? null;
}

/** Up to two distinct places of a month, for its header: `Kyoto, Tokyo`. */
export function monthPlaces(assets: TimelineAsset[]): string {
  const places: string[] = [];
  for (const asset of assets) {
    const place = placeOf(asset);
    if (place && !places.includes(place)) places.push(place);
    if (places.length === 3) break;
  }
  return places.slice(0, 2).join(', ') + (places.length > 2 ? '…' : '');
}
