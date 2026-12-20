import { describe, expect, it } from 'vitest';
import { ranked } from './places';

const at = (name: string) => ({ name, area: null, latitude: 0, longitude: 0 });

describe('ranked', () => {
  it('puts the exact town first, then names starting with it, keeping Immich order otherwise', () => {
    const found = ['Lyons', 'Chazelles-sur-Lyon', 'Lyon', 'Sainte-Foy-lès-Lyon', 'Lyons Falls'].map(at);
    expect(ranked(found, ' lyon ').map((p) => p.name)).toEqual([
      'Lyon',
      'Lyons',
      'Lyons Falls',
      'Chazelles-sur-Lyon',
      'Sainte-Foy-lès-Lyon',
    ]);
    expect(ranked([at('Évian'), at('Paris')], 'evian').map((p) => p.name)).toEqual(['Évian', 'Paris']);
  });
});
