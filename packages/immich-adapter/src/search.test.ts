import { describe, expect, it } from 'vitest';
import { createImmichClient } from './client.js';
import { asset, fakeFetch, searchFetch } from './test-utils.js';

const P1 = '11111111-1111-4111-8111-111111111111';

describe('search', () => {
  it('runs a natural-language search with the v3.4 filter syntax and groups it by month', async () => {
    const { fetch, bodies } = searchFetch([
      [asset('a', '2024-05-02T10:00:00.000Z'), asset('b', '2025-01-03T10:00:00.000Z')],
    ]);
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch });
    const filter = {
      query: 'plage',
      personIds: [P1],
      city: 'Kyoto',
      kind: 'video' as const,
      isFavorite: true,
    };
    expect(await immich.listTimelineMonths(filter)).toEqual([
      { month: '2025-01-01', count: 1 },
      { month: '2024-05-01', count: 1 },
    ]);
    expect(bodies[0]).toEqual({
      query: 'plage',
      size: 100,
      withExif: true,
      filter: {
        visibility: { eq: 'timeline' },
        personIds: { all: [P1] },
        city: { eq: 'Kyoto' },
        type: { eq: 'VIDEO' },
        isFavorite: { eq: true },
      },
    });
    // As a list, the results keep Immich's relevance order.
    expect((await immich.findAssets(filter)).map((a) => a.id)).toEqual(['a', 'b']);
    // The month request reuses the same search.
    expect((await immich.getTimelineMonth('2024-05-01', filter)).map((a) => a.id)).toEqual(['a']);
    expect(bodies).toHaveLength(1);
  });

  it('drops cached searches after a change (favourite, trash, rename…)', async () => {
    const { fetch, bodies } = searchFetch([[asset('a', '2024-05-02T10:00:00.000Z')]]);
    const routed = (async (input: string | URL | Request, init?: RequestInit) =>
      new Request(input, init).method === 'PUT'
        ? new Response(null, { status: 204 })
        : fetch(input, init)) as typeof globalThis.fetch;
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: routed });
    await immich.listTimelineMonths({ city: 'Kyoto' });
    await immich.setFavorite(['a'], true);
    await immich.listTimelineMonths({ city: 'Kyoto' });
    expect(bodies).toHaveLength(2);
  });

  it('filters by person without text through metadata search, and searches again later', async () => {
    let clock = 0;
    const { fetch, bodies } = searchFetch([[asset('a', '2024-05-02T10:00:00.000Z')], []]);
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch, now: () => clock });
    await immich.listTimelineMonths({ personId: P1, kind: 'image' });
    expect(bodies[0]).toMatchObject({
      filter: { personIds: { all: [P1] }, type: { eq: 'IMAGE' } },
      orderBy: { direction: 'desc' },
    });
    const before = bodies.length;
    await immich.listTimelineMonths({ personId: P1, kind: 'image' });
    expect(bodies).toHaveLength(before); // cached
    clock = 60_000;
    await immich.listTimelineMonths({ personId: P1, kind: 'image' });
    expect(bodies.length).toBeGreaterThan(before);
  });

  it('forgets a failed search', async () => {
    let fail = true;
    const fetch = (async () =>
      fail
        ? Response.json({ message: 'boom' }, { status: 500 })
        : Response.json({ albums: {}, assets: { items: [], nextCursor: null } })) as typeof globalThis.fetch;
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch });
    await expect(immich.listTimelineMonths({ city: 'Paris' })).rejects.toThrow();
    fail = false;
    expect(await immich.listTimelineMonths({ city: 'Paris' })).toEqual([]);
  });
});

describe('places', () => {
  it('sends the search language when one is set', async () => {
    const { fetch, bodies } = searchFetch([[]]);
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch, language: () => 'fr' });
    await immich.findAssets({ query: 'ordinateur' });
    expect(bodies[0]).toMatchObject({ query: 'ordinateur', language: 'fr' });
  });

  it('turns every field into the v3.4 filter syntax', async () => {
    const { fetch, bodies } = searchFetch([[]]);
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch });
    await immich.findAssets({
      state: 'Savoie',
      country: 'France',
      make: 'Apple',
      model: 'iPhone 15 Pro',
      lensModel: '24mm',
      tagIds: ['t1'],
      takenAfter: '2024-06-01T00:00:00.000Z',
      takenBefore: '2024-07-01T00:00:00.000Z',
      isMotion: true,
      text: 'menu',
      fileName: 'IMG_12',
    });
    expect(bodies[0]!.filter).toMatchObject({
      state: { eq: 'Savoie' },
      country: { eq: 'France' },
      make: { eq: 'Apple' },
      model: { eq: 'iPhone 15 Pro' },
      lensModel: { eq: '24mm' },
      tagIds: { all: ['t1'] },
      takenAt: { gte: '2024-06-01T00:00:00.000Z', lt: '2024-07-01T00:00:00.000Z' },
      isMotion: { eq: true },
      ocr: { matches: 'menu' },
      originalFileName: { like: '%IMG_12%' },
    });
  });

  it('lists the values of a field and the tags', async () => {
    const fake = fakeFetch({
      'GET /api/search/suggestions': { body: ['Sony', 'Apple', '', 'Apple'] },
      'GET /api/tags': {
        body: [
          { id: 't2', name: 'Été', value: 'Voyage/Été', createdAt: '', updatedAt: '' },
          { id: 't1', name: 'Amis', value: 'Amis', createdAt: '', updatedAt: '' },
        ],
      },
    });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch });
    expect(await immich.listValues('make')).toEqual(['Apple', 'Sony']);
    expect(new URL(fake.calls[0]!.url).searchParams.get('type')).toBe('camera-make');
    expect(await immich.listTags()).toEqual([
      { id: 't1', name: 'Amis' },
      { id: 't2', name: 'Voyage/Été' },
    ]);
  });

  it('lists the library’s cities, sorted', async () => {
    const fake = fakeFetch({ 'GET /api/search/suggestions': { body: ['Saint-Malo', 'Kyoto', '', 'Évian'] } });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch });
    expect(await immich.listCities()).toEqual(['Évian', 'Kyoto', 'Saint-Malo']);
    expect(new URL(fake.calls[0]!.url).searchParams.get('type')).toBe('city');
  });
});

describe('people', () => {
  it('lists, renames and pictures people', async () => {
    const person = { id: P1, name: '', isFavorite: false, isHidden: false, thumbnailPath: '', updatedAt: '' };
    const fake = fakeFetch({
      'GET /api/people': { body: { people: [person], total: 1, hidden: 0, hasNextPage: false } },
      [`PUT /api/people/${P1}`]: { body: { ...person, name: 'Léa' } },
    });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch });
    expect(await immich.listPeople()).toEqual([{ id: P1, name: '', isFavorite: false }]);
    expect(await immich.renamePerson(P1, 'Léa')).toEqual({ id: P1, name: 'Léa', isFavorite: false });
    expect(fake.calls[1]?.body).toEqual({ name: 'Léa' });
    expect(immich.personThumbnailUrl(P1)).toBe(`http://bff/api/people/${P1}/thumbnail`);
  });
});

describe('people actions', () => {
  const other = '22222222-2222-4222-8222-222222222222';

  it('merges people into one and hides several at once', async () => {
    const fake = fakeFetch({
      'POST /api/people/merge': { body: [{ id: other, success: true }] },
      'PUT /api/people': {
        body: [
          { id: P1, success: true },
          { id: other, success: true },
        ],
      },
    });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch });
    await immich.mergePeople(P1, [other]);
    await immich.hidePeople([P1, other]);
    expect(fake.calls.map((c) => [c.method, new URL(c.url).pathname, c.body])).toEqual([
      ['POST', '/api/people/merge', { ids: [P1, other] }],
      [
        'PUT',
        '/api/people',
        {
          people: [
            { id: P1, isHidden: true },
            { id: other, isHidden: true },
          ],
        },
      ],
    ]);
  });

  it('fails when Immich refuses some of them (it still answers 200)', async () => {
    const fake = fakeFetch({
      'PUT /api/people': {
        body: [
          { id: P1, success: true },
          { id: other, success: false, error: 'unknown' },
        ],
      },
    });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch });
    await expect(immich.hidePeople([P1, other])).rejects.toThrow('1 of 2');
  });
});

describe('memories', () => {
  it('lists today’s memories oldest first, skipping empty ones, and marks one seen', async () => {
    const memory = (
      id: string,
      year: number | undefined,
      assets: unknown[],
      seenAt: string | null = null,
    ) => ({
      id,
      type: 'on_this_day',
      data: year === undefined ? {} : { year },
      assets,
      seenAt,
      isSaved: false,
      memoryAt: '',
      createdAt: '',
      updatedAt: '',
      ownerId: 'o',
    });
    const fake = fakeFetch({
      'GET /api/memories': {
        body: [
          memory('m2', 2023, [asset('b', '2023-12-11T09:00:00.000Z')], '2026-12-11T08:00:00.000Z'),
          memory('m1', 2019, [asset('a', '2019-12-11T09:00:00.000Z')]),
          memory('m3', 2021, []),
          memory('m4', undefined, [asset('c', '2020-12-11T09:00:00.000Z')]),
        ],
      },
      'PUT /api/memories/m1': { body: memory('m1', 2019, []) },
    });
    const immich = createImmichClient({
      baseUrl: 'http://bff/api',
      fetch: fake.fetch,
      now: () => new Date(2026, 11, 11, 23, 30).getTime(),
    });
    const memories = await immich.listMemories();
    expect(memories.map((m) => [m.id, m.year, m.seen, m.assets.map((a) => a.id)])).toEqual([
      ['m1', 2019, false, ['a']],
      ['m2', 2023, true, ['b']],
    ]);
    expect(new URL(fake.calls[0]!.url).searchParams.get('for')).toBe('2026-12-11');
    await immich.markMemorySeen('m1');
    expect(fake.calls[1]?.body).toEqual({ seenAt: new Date(2026, 11, 11, 23, 30).toISOString() });
  });
});
