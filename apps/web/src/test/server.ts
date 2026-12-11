import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

export const PASSWORD = 'secret-password';

/** Mocks the BFF (and, through it, Immich) for component and route tests. */
const DEFAULT_ALBUMS = [album('a2', 'Voyages/Japon/Tokyo', 12, 'cover-2'), album('a1', 'Famille', 1, null)];

/** Two months of fake library, newest first: April 2024 (3 assets, one video) and March 2024 (2). */
export const LIBRARY = {
  '2024-04-01': [
    asset('p3', '2024-04-12T10:42:00', { city: 'Kyoto', isFavorite: true }),
    asset('v2', '2024-04-11T08:00:00', { city: 'Kyoto', isImage: false, duration: 12_000 }),
    asset('p1', '2024-04-03T09:00:00', { city: 'Tokyo' }),
  ],
  '2024-03-01': [
    asset('m2', '2024-03-20T18:00:00', {}),
    asset('m1', '2024-03-02T12:00:00', { city: 'Paris' }),
  ],
} as const;

interface FakeAsset {
  id: string;
  takenAt: string;
  city?: string;
  isFavorite?: boolean;
  isImage?: boolean;
  duration?: number;
}

function asset(id: string, takenAt: string, extra: Omit<FakeAsset, 'id' | 'takenAt'>): FakeAsset {
  return { id, takenAt, ...extra };
}

function bucketDto(assets: readonly FakeAsset[]) {
  return {
    id: assets.map((a) => a.id),
    isImage: assets.map((a) => a.isImage ?? true),
    ratio: assets.map(() => 1.5),
    thumbhash: assets.map(() => null),
    fileCreatedAt: assets.map((a) => a.takenAt),
    localOffsetHours: assets.map(() => 0),
    isFavorite: assets.map((a) => a.isFavorite ?? false),
    duration: assets.map((a) => a.duration ?? null),
    city: assets.map((a) => a.city ?? null),
    country: assets.map((a) => (a.city ? 'Japan' : null)),
    livePhotoVideoId: assets.map(() => null),
    createdAt: assets.map((a) => a.takenAt),
    isTrashed: assets.map(() => false),
    ownerId: assets.map(() => 'owner'),
    projectionType: assets.map(() => null),
    visibility: assets.map(() => 'timeline'),
  };
}

interface BffOptions {
  authenticated?: boolean;
  albums?: unknown[];
  /** Assets per month; defaults to LIBRARY. */
  library?: Record<string, readonly FakeAsset[]>;
  /** Asset ids of each album (by album id), for album pages. */
  albumAssets?: Record<string, string[]>;
  /** Records mutation bodies: PUT/DELETE /api/assets, 'POST /albums', 'PATCH /albums/<id>'. */
  onMutation?: (method: string, body: unknown) => void;
  /** Simulates a session that expired on the BFF while the front still thinks it is valid. */
  sessionExpired?: boolean;
}

export function bffHandlers({
  authenticated = false,
  albums = DEFAULT_ALBUMS,
  sessionExpired = false,
  library = LIBRARY,
  albumAssets = { a2: ['p3', 'p1'], a1: ['m1'] },
  onMutation,
}: BffOptions = {}) {
  const albumList = (albums as ReturnType<typeof album>[]).map((a) => ({ ...a }));
  let session = authenticated;
  const guard = (body: () => Response) =>
    session && !sessionExpired ? body() : HttpResponse.json({ message: 'Unauthorized' }, { status: 401 });
  const all = Object.values(library).flat();
  return [
    http.get('*/auth/session', () => HttpResponse.json({ authenticated: session })),
    http.post('*/auth/login', async ({ request }) => {
      const { password } = (await request.json()) as { password: string };
      if (password !== PASSWORD) return HttpResponse.json({ message: 'Invalid password' }, { status: 401 });
      session = true;
      return HttpResponse.json({ authenticated: true });
    }),
    http.post('*/auth/logout', () => {
      session = false;
      return HttpResponse.json({ authenticated: false });
    }),
    http.get('*/api/timeline/buckets', () =>
      guard(() =>
        HttpResponse.json(
          Object.entries(library).map(([month, assets]) => ({ timeBucket: month, count: assets.length })),
        ),
      ),
    ),
    http.get('*/api/timeline/bucket', ({ request }) =>
      guard(() => {
        const month = new URL(request.url).searchParams.get('timeBucket') ?? '';
        return HttpResponse.json(bucketDto(library[month] ?? []));
      }),
    ),
    http.get('*/api/assets/:id', ({ params }) =>
      guard(() => {
        const found = all.find((a) => a.id === params.id);
        if (!found) return HttpResponse.json({ message: 'Not found' }, { status: 404 });
        return HttpResponse.json({
          id: found.id,
          type: found.isImage === false ? 'VIDEO' : 'IMAGE',
          localDateTime: `${found.takenAt}.000Z`,
          originalFileName: `${found.id}.jpg`,
          originalMimeType: 'image/jpeg',
          width: 4000,
          height: 3000,
          isFavorite: found.isFavorite ?? false,
          duration: found.duration ?? null,
          thumbhash: null,
          people: [{ id: 'pe1', name: 'Camille' }],
          exifInfo: {
            make: 'Sony',
            model: 'α7 IV',
            city: found.city ?? null,
            country: 'Japan',
            fileSizeInByte: 4_200_000,
          },
        });
      }),
    ),
    http.put('*/api/assets', async ({ request }) => {
      onMutation?.('PUT', await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete('*/api/assets', async ({ request }) => {
      onMutation?.('DELETE', await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('*/api/albums', () => guard(() => HttpResponse.json(albumList))),
    http.post('*/api/albums', async ({ request }) => {
      const body = (await request.json()) as { albumName: string };
      onMutation?.('POST /albums', body);
      const created = album(`new-${albumList.length}`, body.albumName, 0, null);
      albumList.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch('*/api/albums/:id', async ({ request, params }) => {
      const body = (await request.json()) as { albumName: string };
      onMutation?.(`PATCH /albums/${String(params.id)}`, body);
      const found = albumList.find((a) => a.id === params.id);
      if (!found) return HttpResponse.json({ message: 'Not found' }, { status: 404 });
      found.albumName = body.albumName;
      return HttpResponse.json(found);
    }),
    http.delete('*/api/albums/:id', ({ params }) => {
      onMutation?.(`DELETE /albums/${String(params.id)}`, undefined);
      const index = albumList.findIndex((a) => a.id === params.id);
      if (index >= 0) albumList.splice(index, 1);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('*/api/search/metadata', async ({ request }) => {
      const body = (await request.json()) as {
        filter?: { albumIds?: { any?: string[] } };
        visibility?: unknown;
        order?: unknown;
      };
      // Like Immich 3.4: the deprecated top-level fields cannot be combined with `filter`.
      if (body.filter && (body.visibility !== undefined || body.order !== undefined))
        return HttpResponse.json({ message: 'Validation failed' }, { status: 400 });
      const ids = new Set((body.filter?.albumIds?.any ?? []).flatMap((id) => albumAssets[id] ?? []));
      const items = all
        .filter((a) => ids.has(a.id))
        .map((a) => ({
          id: a.id,
          type: a.isImage === false ? 'VIDEO' : 'IMAGE',
          localDateTime: `${a.takenAt}.000Z`,
          width: 3000,
          height: 2000,
          thumbhash: null,
          isFavorite: a.isFavorite ?? false,
          duration: a.duration ?? null,
          livePhotoVideoId: null,
          exifInfo: { city: a.city ?? null, country: a.city ? 'Japan' : null },
        }));
      return guard(() =>
        HttpResponse.json({
          albums: { count: 0, items: [], facets: [], total: 0, nextPage: null },
          assets: {
            count: items.length,
            items,
            facets: [],
            total: items.length,
            nextPage: null,
            nextCursor: null,
          },
        }),
      );
    }),
  ];
}

export function album(
  id: string,
  albumName: string,
  assetCount: number,
  albumThumbnailAssetId: string | null,
) {
  return {
    id,
    albumName,
    assetCount,
    albumThumbnailAssetId,
    albumUsers: [],
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    description: '',
    hasSharedLink: false,
    isActivityEnabled: true,
    shared: false,
  };
}

export const server = setupServer(...bffHandlers());
