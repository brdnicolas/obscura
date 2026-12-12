import { describe, expect, it } from 'vitest';
import { createImmichClient } from './client.js';
import { fakeFetch } from './test-utils.js';

const bucket = {
  id: ['p1', 'v1'],
  isImage: [true, false],
  ratio: [1.5, 0],
  thumbhash: ['abc=', null],
  fileCreatedAt: ['2024-04-12T10:42:00', '2024-04-11T08:00:00.000Z'],
  localOffsetHours: [0, 9],
  isFavorite: [true, false],
  duration: [null, 12_000],
  city: ['Kyoto', null],
  country: ['Japan', null],
  livePhotoVideoId: ['live', null],
  createdAt: ['', ''],
  isTrashed: [false, false],
  ownerId: ['o', 'o'],
  projectionType: [null, null],
  visibility: ['timeline', 'timeline'],
};

const assetDto = {
  id: 'p1',
  type: 'IMAGE',
  localDateTime: '2024-04-12T10:42:00.000Z',
  thumbhash: 'hash=',
  originalFileName: 'IMG_0001.jpg',
  originalMimeType: 'image/jpeg',
  width: 4000,
  height: 3000,
  isFavorite: true,
  duration: null,
  people: [{ id: 'pe1', name: 'Camille' }],
  exifInfo: {
    make: 'Sony',
    model: 'α7 IV',
    lensModel: 'FE 24-70mm',
    fNumber: 8,
    exposureTime: '1/500',
    iso: 100,
    focalLength: 35,
    fileSizeInByte: 4_200_000,
    city: 'Kyoto',
    state: 'Kyoto',
    country: 'Japan',
    latitude: 35,
    longitude: 135,
    timeZone: 'Asia/Tokyo',
    description: 'Temple',
  },
};

const client = (routes: Parameters<typeof fakeFetch>[0]) => {
  const fake = fakeFetch(routes);
  return { ...fake, immich: createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch }) };
};

describe('timeline', () => {
  it('lists months newest first with the timeline visibility', async () => {
    const { immich, calls } = client({
      'GET /api/timeline/buckets': { body: [{ timeBucket: '2024-04-01T00:00:00.000Z', count: 2 }] },
    });
    expect(await immich.listTimelineMonths({ isFavorite: true, albumId: 'a', personId: 'p' })).toEqual([
      { month: '2024-04-01', count: 2 },
    ]);
    const query = new URL(calls[0]!.url).searchParams;
    expect(Object.fromEntries(query)).toEqual({
      visibility: 'timeline',
      order: 'desc',
      isFavorite: 'true',
      albumId: 'a',
      personId: 'p',
    });
  });

  it('turns a bucket of parallel arrays into one object per asset', async () => {
    const { immich, calls } = client({ 'GET /api/timeline/bucket': { body: bucket } });
    const assets = await immich.getTimelineMonth('2024-04-01');
    expect(new URL(calls[0]!.url).searchParams.get('timeBucket')).toBe('2024-04-01');
    expect(assets).toEqual([
      {
        id: 'p1',
        kind: 'image',
        ratio: 1.5,
        thumbhash: 'abc=',
        takenAt: '2024-04-12T10:42:00',
        isFavorite: true,
        durationMs: null,
        city: 'Kyoto',
        country: 'Japan',
        isLivePhoto: true,
      },
      {
        id: 'v1',
        kind: 'video',
        ratio: 1,
        thumbhash: null,
        takenAt: '2024-04-11T17:00:00',
        isFavorite: false,
        durationMs: 12_000,
        city: null,
        country: null,
        isLivePhoto: false,
      },
    ]);
  });

  it('keeps an unparsable date as is', async () => {
    const { immich } = client({
      'GET /api/timeline/bucket': { body: { ...bucket, fileCreatedAt: ['garbage', '2024-04-11T08:00:00'] } },
    });
    const [first] = await immich.getTimelineMonth('2024-04-01');
    expect(first?.takenAt).toBe('garbage');
  });

  it('tolerates buckets without location arrays', async () => {
    const noPlace: Partial<typeof bucket> = { ...bucket };
    delete noPlace.city;
    delete noPlace.country;
    const { immich } = client({ 'GET /api/timeline/bucket': { body: noPlace } });
    const [first] = await immich.getTimelineMonth('2024-04-01');
    expect(first).toMatchObject({ city: null, country: null });
  });
});

describe('assets', () => {
  it('maps the info panel details', async () => {
    const { immich } = client({ 'GET /api/assets/p1': { body: assetDto } });
    expect(await immich.getAsset('p1')).toEqual({
      id: 'p1',
      kind: 'image',
      takenAt: '2024-04-12T10:42:00',
      timeZone: 'Asia/Tokyo',
      thumbhash: 'hash=',
      fileName: 'IMG_0001.jpg',
      mimeType: 'image/jpeg',
      fileSize: 4_200_000,
      width: 4000,
      height: 3000,
      isFavorite: true,
      durationMs: null,
      description: 'Temple',
      camera: 'Sony α7 IV',
      lens: 'FE 24-70mm',
      fNumber: 8,
      exposureTime: '1/500',
      iso: 100,
      focalLength: 35,
      city: 'Kyoto',
      state: 'Kyoto',
      country: 'Japan',
      latitude: 35,
      longitude: 135,
      people: [{ id: 'pe1', name: 'Camille' }],
    });
  });

  it('fills missing EXIF with nulls', async () => {
    const bare = {
      ...assetDto,
      type: 'VIDEO',
      duration: 5000,
      width: null,
      height: null,
      originalMimeType: undefined,
      people: undefined,
      exifInfo: undefined,
    };
    const { immich } = client({ 'GET /api/assets/v1': { body: { ...bare, id: 'v1' } } });
    expect(await immich.getAsset('v1')).toMatchObject({
      kind: 'video',
      durationMs: 5000,
      camera: null,
      width: null,
      mimeType: null,
      description: '',
      people: [],
      timeZone: null,
    });
  });

  it('marks favourites and trashes without a hard delete', async () => {
    const { immich, calls } = client({
      'PUT /api/assets': { status: 204, body: null },
      'DELETE /api/assets': { status: 204, body: null },
    });
    await immich.setFavorite(['p1', 'p2'], true);
    await immich.trashAssets(['p1']);
    expect(calls.map((c) => [c.method, c.body])).toEqual([
      ['PUT', { ids: ['p1', 'p2'], isFavorite: true }],
      ['DELETE', { ids: ['p1'], force: false }],
    ]);
  });

  it('reads the trash, restores, deletes for good and empties it', async () => {
    const { immich, calls } = client({
      'GET /api/timeline/buckets': { body: [{ timeBucket: '2024-04-01', count: 2 }] },
      'POST /api/trash/restore/assets': { body: { count: 1 } },
      'POST /api/trash/restore': { body: { count: 3 } },
      'DELETE /api/assets': { status: 204, body: null },
      'POST /api/trash/empty': { body: { count: 2 } },
      'GET /api/server/config': { body: { trashDays: 30 } },
    });
    expect(await immich.listTimelineMonths({ isTrashed: true })).toEqual([{ month: '2024-04-01', count: 2 }]);
    expect(new URL(calls[0]!.url).searchParams.get('isTrashed')).toBe('true');
    await immich.restoreAssets(['p1']);
    expect(await immich.restoreTrash()).toBe(3);
    await immich.deleteAssetsForever(['p2']);
    expect(await immich.emptyTrash()).toBe(2);
    expect(await immich.getTrashDays()).toBe(30);
    expect(calls.slice(1).map((c) => [c.method, new URL(c.url).pathname, c.body])).toEqual([
      ['POST', '/api/trash/restore/assets', { ids: ['p1'] }],
      ['POST', '/api/trash/restore', undefined],
      ['DELETE', '/api/assets', { ids: ['p2'], force: true }],
      ['POST', '/api/trash/empty', undefined],
      ['GET', '/api/server/config', undefined],
    ]);
  });

  it('builds media URLs on the client base URL', () => {
    const immich = createImmichClient({ baseUrl: '/api' });
    expect(immich.assetOriginalUrl('a/b')).toBe('/api/assets/a%2Fb/original');
    expect(immich.assetVideoUrl('v1')).toBe('/api/assets/v1/video/playback');
    expect(immich.personThumbnailUrl('pe1')).toBe('/api/people/pe1/thumbnail');
  });
});
