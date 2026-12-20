import type { MapMarker } from '@obscura/immich-adapter';

/** Markers as GeoJSON points, for MapLibre's clustering. */
export function toFeatures(markers: MapMarker[]) {
  return {
    type: 'FeatureCollection' as const,
    features: markers.map((m) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [m.lon, m.lat] },
      properties: { id: m.id },
    })),
  };
}

/** The box around every marker ([west, south, east, north]), or null when there is none. */
export function boundsOf(markers: MapMarker[]): [number, number, number, number] | null {
  if (markers.length === 0) return null;
  let [west, south, east, north] = [180, 90, -180, -90];
  for (const m of markers) {
    west = Math.min(west, m.lon);
    east = Math.max(east, m.lon);
    south = Math.min(south, m.lat);
    north = Math.max(north, m.lat);
  }
  return [west, south, east, north];
}

/** "Kyoto, Japon" when the photos share a place, else the most common city. */
export function placeLabel(markers: MapMarker[]): string | null {
  const counts = new Map<string, number>();
  for (const m of markers) {
    const place = [m.city, m.country].filter(Boolean).join(', ');
    if (place) counts.set(place, (counts.get(place) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
