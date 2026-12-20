import { describe, expect, it } from 'vitest';
import { boundsOf, placeLabel, toFeatures } from './geo';

const m = (
  id: string,
  lat: number,
  lon: number,
  city: string | null = null,
  country: string | null = null,
) => ({
  id,
  lat,
  lon,
  city,
  country,
});

describe('map helpers', () => {
  it('turns markers into points and frames them', () => {
    const markers = [
      m('a', 35, 135.7, 'Kyoto', 'Japan'),
      m('b', 48.8, 2.3, 'Paris', 'France'),
      m('c', 35.1, 135.8, 'Kyoto', 'Japan'),
    ];
    expect(toFeatures(markers).features[0]).toEqual({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [135.7, 35] },
      properties: { id: 'a' },
    });
    expect(boundsOf(markers)).toEqual([2.3, 35, 135.8, 48.8]);
    expect(boundsOf([])).toBeNull();
    expect(placeLabel(markers)).toBe('Kyoto, Japan');
    expect(placeLabel([m('x', 0, 0)])).toBeNull();
  });
});
