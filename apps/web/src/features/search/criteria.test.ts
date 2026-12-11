import { describe, expect, it } from 'vitest';
import {
  addCriterion,
  dateSuggestions,
  suggest,
  toFilter,
  toggleCriterion,
  type Criterion,
} from './criteria';

const today = new Date(2026, 11, 11);
const album = (id: string, name: string) => ({
  id,
  name,
  description: '',
  assetCount: 1,
  coverAssetId: null,
  startDate: null,
  endDate: null,
  updatedAt: '',
  isShared: false,
  hasSharedLink: false,
});

describe('search criteria', () => {
  it('builds the filter from tokens and words', () => {
    const criteria: Criterion[] = [
      { kind: 'person', id: 'p1', label: 'Léa' },
      { kind: 'person', id: 'p2', label: 'Sam' },
      { kind: 'place', field: 'country', value: 'Japon' },
      { kind: 'camera', field: 'model', value: 'iPhone 15 Pro' },
      { kind: 'album', ids: ['a1', 'a2'], label: 'Voyages' },
      { kind: 'tag', id: 't1', label: 'Amis' },
      { kind: 'date', after: 'A', before: 'B', label: '2019' },
      { kind: 'type', value: 'video' },
      { kind: 'type', value: 'favorite' },
      { kind: 'type', value: 'motion' },
      { kind: 'text', value: 'menu' },
      { kind: 'file', value: 'IMG' },
    ];
    expect(toFilter(criteria, '  temple ')).toEqual({
      personIds: ['p1', 'p2'],
      country: 'Japon',
      model: 'iPhone 15 Pro',
      albumIds: ['a1', 'a2'],
      tagIds: ['t1'],
      takenAfter: 'A',
      takenBefore: 'B',
      kind: 'video',
      isFavorite: true,
      isMotion: true,
      text: 'menu',
      fileName: 'IMG',
      query: 'temple',
    });
    expect(toFilter([], '')).toEqual({});
  });

  it('replaces a criterion holding the same slot, and toggles', () => {
    let list: Criterion[] = [{ kind: 'type', value: 'image' }];
    list = addCriterion(list, { kind: 'type', value: 'favorite' });
    list = addCriterion(list, { kind: 'type', value: 'video' });
    expect(list).toEqual([
      { kind: 'type', value: 'favorite' },
      { kind: 'type', value: 'video' },
    ]);
    list = addCriterion(list, { kind: 'place', field: 'city', value: 'Paris' });
    list = addCriterion(list, { kind: 'place', field: 'city', value: 'Annecy' });
    expect(list.filter((c) => c.kind === 'place')).toEqual([
      { kind: 'place', field: 'city', value: 'Annecy' },
    ]);
    list = toggleCriterion(list, { kind: 'type', value: 'favorite' });
    expect(list.some((c) => c.kind === 'type' && c.value === 'favorite')).toBe(false);
  });

  it('reads years and months', () => {
    expect(dateSuggestions('2019', 'fr', today)).toEqual([
      {
        kind: 'date',
        after: new Date(2019, 0, 1).toISOString(),
        before: new Date(2020, 0, 1).toISOString(),
        label: '2019',
      },
    ]);
    expect(dateSuggestions('2031', 'fr', today)).toEqual([]);
    expect(dateSuggestions('juin 2024', 'fr', today).map((c) => c.kind === 'date' && c.label)).toEqual([
      'Juin 2024',
    ]);
    // A month alone: its last three occurrences.
    expect(dateSuggestions('aout', 'fr', today).map((c) => c.kind === 'date' && c.label)).toEqual([
      'Août 2026',
      'Août 2025',
      'Août 2024',
    ]);
    expect(
      dateSuggestions('dec', 'en', new Date(2026, 5, 1)).map((c) => c.kind === 'date' && c.label),
    ).toEqual(['December 2025', 'December 2024', 'December 2023']);
    expect(dateSuggestions('ma', 'fr', today)).toEqual([]);
  });

  it('suggests every field, accent-insensitively, prefixes first', () => {
    const out = suggest(
      'to',
      {
        people: [
          { id: 'p1', name: 'Tom', isFavorite: false },
          { id: 'p2', name: '', isFavorite: false },
        ],
        albums: [album('a1', 'Voyages/Tokyo'), album('a2', 'Voyages/Tokyo/Shibuya')],
        tags: [{ id: 't1', name: 'Totoro' }],
        values: { city: ['Kyoto', 'Tokyo'], country: ['Togo'], make: ['Toyota'] },
      },
      'fr',
      today,
    );
    expect(out.map((s) => [s.group, JSON.stringify(s.criterion)])).toEqual([
      ['people', JSON.stringify({ kind: 'person', id: 'p1', label: 'Tom' })],
      ['places', JSON.stringify({ kind: 'place', field: 'city', value: 'Tokyo' })],
      ['places', JSON.stringify({ kind: 'place', field: 'country', value: 'Togo' })],
      ['places', JSON.stringify({ kind: 'place', field: 'city', value: 'Kyoto' })],
      ['albums', JSON.stringify({ kind: 'album', label: 'Voyages/Tokyo', ids: ['a1', 'a2'] })],
      ['albums', JSON.stringify({ kind: 'album', label: 'Voyages/Tokyo/Shibuya', ids: ['a2'] })],
      ['cameras', JSON.stringify({ kind: 'camera', field: 'make', value: 'Toyota' })],
      ['tags', JSON.stringify({ kind: 'tag', id: 't1', label: 'Totoro' })],
      ['inPhotos', JSON.stringify({ kind: 'text', value: 'to' })],
      ['inPhotos', JSON.stringify({ kind: 'file', value: 'to' })],
    ]);
    expect(suggest('vide', {}, 'fr', today)[0]).toEqual({
      group: 'types',
      criterion: { kind: 'type', value: 'video' },
    });
    expect(suggest('sao', { values: { city: ['São Paulo'] } }, 'fr', today)[0]!.criterion).toEqual({
      kind: 'place',
      field: 'city',
      value: 'São Paulo',
    });
    expect(suggest('t', {}, 'fr', today)).toEqual([]);
  });
});
