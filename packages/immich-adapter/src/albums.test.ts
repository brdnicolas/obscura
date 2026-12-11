import { describe, expect, it } from 'vitest';
import { createImmichClient } from './client.js';
import { fakeFetch } from './test-utils.js';

const album = {
  id: 'a1',
  albumName: 'Voyages/Asie',
  description: '',
  assetCount: 0,
  albumThumbnailAssetId: null,
  updatedAt: '2024-01-01T00:00:00.000Z',
  shared: false,
  hasSharedLink: false,
};

const asset = (id: string, localDateTime: string, extra: Record<string, unknown> = {}) => ({
  id,
  type: 'IMAGE',
  localDateTime,
  thumbhash: null,
  width: 4000,
  height: 3000,
  isFavorite: false,
  duration: null,
  livePhotoVideoId: null,
  ...extra,
});

/** Answers search pages in order, recording each request body. */
function searchFetch(pages: unknown[][]) {
  const bodies: Record<string, unknown>[] = [];
  const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    bodies.push((await request.json()) as Record<string, unknown>);
    const index = bodies.length - 1;
    const items = pages[index] ?? [];
    return Response.json({
      albums: { count: 0, items: [], facets: [], total: 0, nextPage: null },
      assets: {
        count: items.length,
        items,
        facets: [],
        total: 0,
        nextPage: null,
        nextCursor: index < pages.length - 1 ? `c${index + 1}` : null,
      },
    });
  }) as typeof globalThis.fetch;
  return { fetch, bodies };
}

describe('albums', () => {
  it('creates and renames albums by name', async () => {
    const fake = fakeFetch({
      'POST /api/albums': { status: 201, body: album },
      'PATCH /api/albums/a1': { body: { ...album, albumName: 'Asie' } },
      'DELETE /api/albums/a1': { status: 204, body: null },
    });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch });
    expect((await immich.createAlbum('Voyages/Asie')).name).toBe('Voyages/Asie');
    expect((await immich.renameAlbum('a1', 'Asie')).name).toBe('Asie');
    await immich.deleteAlbum('a1');
    expect(fake.calls.map((c) => c.body)).toEqual([
      { albumName: 'Voyages/Asie' },
      { albumName: 'Asie' },
      undefined,
    ]);
    expect(fake.calls[2]?.method).toBe('DELETE');
  });

  it('merges several albums through search, paging by cursor, grouped by local month', async () => {
    const { fetch, bodies } = searchFetch([
      [asset('p1', '2024-05-02T09:00:00.000Z'), asset('p2', '2024-04-30T23:30:00.000Z')],
      [
        asset('p3', '2024-05-20T10:00:00.000Z', {
          type: 'VIDEO',
          duration: 12_000,
          livePhotoVideoId: 'l',
          isFavorite: true,
          exifInfo: { orientation: '6', city: 'Kyoto', country: 'Japan' },
        }),
      ],
    ]);
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch });
    const months = await immich.listTimelineMonths({ albumIds: ['a1', 'a2'] });
    expect(months).toEqual([
      { month: '2024-05-01', count: 2 },
      { month: '2024-04-01', count: 1 },
    ]);
    expect(bodies[0]).toMatchObject({
      filter: { albumIds: { any: ['a1', 'a2'] }, visibility: { eq: 'timeline' } },
      orderBy: { direction: 'desc' },
      withExif: true,
    });
    // Immich 3.4 refuses the deprecated fields next to `filter`.
    expect(bodies[0]).not.toHaveProperty('visibility');
    expect(bodies[0]).not.toHaveProperty('order');
    expect(bodies[0]).not.toHaveProperty('cursor');
    expect(bodies[1]).toMatchObject({ cursor: 'c1' });
  });

  it('returns one month of the merged albums as grid tiles', async () => {
    const { fetch } = searchFetch([
      [
        asset('p1', '2024-05-02T09:00:00.000Z'),
        asset('v1', '2024-05-20T10:00:00.000Z', {
          type: 'VIDEO',
          duration: 12_000,
          width: null,
          height: null,
          livePhotoVideoId: 'l',
          exifInfo: { orientation: '6', exifImageWidth: 1920, exifImageHeight: 1080, city: 'Kyoto' },
        }),
      ],
    ]);
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch });
    const may = await immich.getTimelineMonth('2024-05-01', { albumIds: ['a1'] });
    expect(may.map((a) => a.id)).toEqual(['v1', 'p1']);
    expect(may[0]).toMatchObject({ kind: 'video', durationMs: 12_000, isLivePhoto: true, city: 'Kyoto' });
    expect(may[0]?.ratio).toBeCloseTo(1080 / 1920);
    expect(may[1]).toMatchObject({ kind: 'image', ratio: 4000 / 3000, takenAt: '2024-05-02T09:00:00' });
    const again = createImmichClient({
      baseUrl: 'http://bff/api',
      fetch: searchFetch([[asset('p2', '2024-04-30T23:30:00.000Z', { width: 0 })]]).fetch,
    });
    const april = await again.getTimelineMonth('2024-04-01', { albumIds: ['a1'] });
    expect(april[0]?.ratio).toBe(1);
  });

  it('asks nothing for an empty album list', async () => {
    const { fetch, bodies } = searchFetch([]);
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch });
    expect(await immich.listTimelineMonths({ albumIds: [] })).toEqual([]);
    expect(bodies).toEqual([]);
  });
});
