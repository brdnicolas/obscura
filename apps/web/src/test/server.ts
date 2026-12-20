import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

export const PASSWORD = 'secret-password';

/** Mocks the BFF (and, through it, Immich) for component and route tests. */
const DEFAULT_ALBUMS = [album('a2', 'Voyages/Japon/Tokyo', 12, 'cover-2'), album('a1', 'Famille', 1, null)];

/** People Immich recognised in the fake library: Léa is named, the other face is not yet. */
export const LEA = '11111111-1111-4111-8111-111111111111';
export const SAM = '22222222-2222-4222-8222-222222222222';
const DEFAULT_PEOPLE = [
  { id: LEA, name: 'Léa', isFavorite: false, isHidden: false, thumbnailPath: '', updatedAt: '' },
  { id: SAM, name: '', isFavorite: false, isHidden: false, thumbnailPath: '', updatedAt: '' },
];

/** Two months of fake library, newest first: April 2024 (3 assets, one video) and March 2024 (2). */
export const LIBRARY = {
  '2024-04-01': [
    asset('p3', '2024-04-12T10:42:00', { city: 'Kyoto', isFavorite: true, people: [LEA], caption: 'temple' }),
    asset('v2', '2024-04-11T08:00:00', {
      city: 'Kyoto',
      isImage: false,
      duration: 12_000,
      caption: 'temple',
    }),
    asset('p1', '2024-04-03T09:00:00', { city: 'Tokyo', people: [LEA, SAM] }),
  ],
  '2024-03-01': [
    asset('m2', '2024-03-20T18:00:00', {}),
    asset('m1', '2024-03-02T12:00:00', { city: 'Paris', caption: 'neige' }),
  ],
} as const;

interface FakeAsset {
  id: string;
  takenAt: string;
  city?: string;
  isFavorite?: boolean;
  /** In the trash: only the trash's timeline lists it. */
  isTrashed?: boolean;
  isImage?: boolean;
  duration?: number;
  people?: string[];
  /** Words a natural-language search finds this asset with. */
  caption?: string;
}

/** The timeline's own filters: person, favourite, and the trash (only it lists trashed assets). */
function inTimeline(a: FakeAsset, params: URLSearchParams) {
  const person = params.get('personId');
  const favorite = params.get('isFavorite');
  if (person && !a.people?.includes(person)) return false;
  if (favorite !== null && (a.isFavorite ?? false) !== (favorite === 'true')) return false;
  return (a.isTrashed ?? false) === (params.get('isTrashed') === 'true');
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
    isTrashed: assets.map((a) => a.isTrashed ?? false),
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
  /** A shared link a guest can open at /s/<key>: its whole library is the shared album. */
  guestLink?: { key: string; password?: string; allowDownload?: boolean; title?: string };
  /** SHA-1s (hex) of files Immich already has: the upload check calls them duplicates. */
  existingChecksums?: string[];
  /** Simulates a session that expired on the BFF while the front still thinks it is valid. */
  sessionExpired?: boolean;
  people?: typeof DEFAULT_PEOPLE;
  /** Groups of duplicate asset ids Immich found (the first is its pick to keep). */
  duplicates?: { id: string; assets: string[] }[];
  /** Today's memories: year and asset ids. */
  memories?: { id: string; year: number; assets: string[]; seen?: boolean }[];
}

interface SearchBody {
  query?: string;
  filter?: {
    albumIds?: { any?: string[] };
    personIds?: { all?: string[] };
    city?: { eq?: string };
    type?: { eq?: string };
    isFavorite?: { eq?: boolean };
  };
  visibility?: unknown;
  order?: unknown;
}

function assetDto(a: FakeAsset) {
  return {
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
  };
}

/** Real thumbhashes: an asset's changes when it is turned, as Immich regenerates it. */
const THUMBHASHES = ['1QcSHQRnh493V4dIh4eXh1h4kJUI', '3PcNNYSFeXh/d3eld0iHZoZgVwh2'];

export function bffHandlers({
  authenticated = false,
  albums = DEFAULT_ALBUMS,
  sessionExpired = false,
  library = LIBRARY,
  albumAssets = { a2: ['p3', 'p1'], a1: ['m1'] },
  onMutation,
  existingChecksums = [],
  guestLink,
  people = DEFAULT_PEOPLE,
  memories = [{ id: 'mem1', year: 2021, assets: ['p3', 'p1'] }],
  duplicates: duplicateGroups = [],
}: BffOptions = {}) {
  const peopleList = people.map((p) => ({ ...p }));
  let duplicates = duplicateGroups.map((g) => ({ ...g }));
  const edits = new Map<string, unknown[]>();
  const turns = new Map<string, number>();
  const faceOwners = new Map<string, string>();
  const removedFaces = new Set<string>();
  const albumList = (albums as ReturnType<typeof album>[]).map((a) => ({ ...a }));
  let session = authenticated;
  const guard = (body: () => Response) =>
    session && !sessionExpired ? body() : HttpResponse.json({ message: 'Unauthorized' }, { status: 401 });
  const all = Object.values(library).flat();
  const sharedLinks: {
    id: string;
    key: string;
    album: { id: string };
    password: string;
    allowDownload: boolean;
    expiresAt: string | null;
    createdAt: string;
  }[] = [];

  /** Metadata and smart search, like Immich 3.4: the v3.2 `filter` syntax, a word match for text. */
  function search(body: SearchBody) {
    // The deprecated top-level fields cannot be combined with `filter`.
    if (body.filter && (body.visibility !== undefined || body.order !== undefined))
      return HttpResponse.json({ message: 'Validation failed' }, { status: 400 });
    const f = body.filter ?? {};
    const inAlbums = f.albumIds?.any && new Set(f.albumIds.any.flatMap((id) => albumAssets[id] ?? []));
    const items = all
      .filter((a) => !inAlbums || inAlbums.has(a.id))
      .filter((a) => (f.personIds?.all ?? []).every((id) => a.people?.includes(id)))
      .filter((a) => !f.city?.eq || a.city === f.city.eq)
      .filter((a) => !f.type?.eq || (f.type.eq === 'VIDEO') === (a.isImage === false))
      .filter((a) => f.isFavorite?.eq === undefined || (a.isFavorite ?? false) === f.isFavorite.eq)
      .filter((a) => !body.query || (a.caption ?? '').includes(body.query.toLowerCase()))
      .map(assetDto);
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
  }
  // The guest zone: like the BFF, only a few reads, scoped to the link, behind its password.
  let guestOpen = guestLink ? !guestLink.password : false;
  const guestInfo = () => ({
    title: guestLink?.title ?? 'Japon',
    description: null,
    albumId: 'shared-album',
    assetCount: all.length,
    allowDownload: guestLink?.allowDownload ?? false,
    showMetadata: true,
    expiresAt: null,
  });
  const guestGuard = (params: Record<string, unknown>, answer: () => Response) => {
    if (!guestLink || params.key !== guestLink.key)
      return HttpResponse.json({ message: 'Not found' }, { status: 404 });
    if (!guestOpen) return HttpResponse.json({ message: 'Password required' }, { status: 401 });
    return answer();
  };
  const guest = guestLink
    ? [
        http.get('*/guest-api/:key/link', ({ params }) =>
          guestGuard(params, () => HttpResponse.json(guestInfo())),
        ),
        http.post('*/guest-api/:key/login', async ({ params, request }) => {
          if (params.key !== guestLink.key)
            return HttpResponse.json({ message: 'Not found' }, { status: 404 });
          const { password } = (await request.json()) as { password: string };
          if (password !== guestLink.password)
            return HttpResponse.json({ message: 'Invalid password' }, { status: 401 });
          guestOpen = true;
          onMutation?.('POST guest login', undefined);
          return HttpResponse.json(guestInfo());
        }),
        http.get('*/guest-api/:key/timeline/buckets', ({ params, request }) =>
          guestGuard(params, () => {
            onMutation?.('GET guest buckets', Object.fromEntries(new URL(request.url).searchParams));
            return HttpResponse.json(
              Object.entries(library).map(([month, assets]) => ({ timeBucket: month, count: assets.length })),
            );
          }),
        ),
        http.get('*/guest-api/:key/timeline/bucket', ({ params, request }) =>
          guestGuard(params, () =>
            HttpResponse.json(
              bucketDto(library[new URL(request.url).searchParams.get('timeBucket') ?? ''] ?? []),
            ),
          ),
        ),
        http.get('*/guest-api/:key/assets/:id', ({ params }) =>
          guestGuard(params, () => {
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
              isFavorite: false,
              thumbhash: null,
              people: [],
              exifInfo: {},
            });
          }),
        ),
      ]
    : [];
  return [
    ...guest,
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
    http.get('*/api/timeline/buckets', ({ request }) =>
      guard(() => {
        const params = new URL(request.url).searchParams;
        return HttpResponse.json(
          Object.entries(library)
            .map(([month, assets]) => ({
              timeBucket: month,
              count: assets.filter((a) => inTimeline(a, params)).length,
            }))
            .filter((b) => b.count > 0),
        );
      }),
    ),
    http.get('*/api/timeline/bucket', ({ request }) =>
      guard(() => {
        const params = new URL(request.url).searchParams;
        const assets = (library[params.get('timeBucket') ?? ''] ?? []).filter((a) => inTimeline(a, params));
        return HttpResponse.json(bucketDto(assets));
      }),
    ),
    http.get('*/api/server/config', () =>
      guard(() => HttpResponse.json({ trashDays: 30, mapDarkStyleUrl: 'https://tiles.example/dark.json' })),
    ),
    http.get('*/api/assets/:id/edits', ({ params }) =>
      guard(() => HttpResponse.json({ assetId: params.id, edits: edits.get(String(params.id)) ?? [] })),
    ),
    http.put('*/api/assets/:id/edits', async ({ params, request }) => {
      const body = (await request.json()) as { edits: unknown[] };
      onMutation?.(`PUT /assets/${String(params.id)}/edits`, body);
      edits.set(String(params.id), body.edits);
      turns.set(String(params.id), (turns.get(String(params.id)) ?? 0) + 1);
      return HttpResponse.json({ assetId: params.id, edits: body.edits });
    }),
    http.delete('*/api/assets/:id/edits', ({ params }) => {
      onMutation?.(`DELETE /assets/${String(params.id)}/edits`, undefined);
      edits.delete(String(params.id));
      turns.set(String(params.id), (turns.get(String(params.id)) ?? 0) + 1);
      return new HttpResponse(null, { status: 204 });
    }),
    // Faces: one per person on the photo, side by side.
    http.get('*/api/faces', ({ request }) =>
      guard(() => {
        const id = new URL(request.url).searchParams.get('id');
        const found = all.find((a) => a.id === id);
        const faces = (found?.people ?? [])
          .map((personId, i) => ({ personId, i, faceId: `face-${id}-${personId}` }))
          .filter(({ faceId }) => !removedFaces.has(faceId))
          .map(({ personId, i, faceId }) => {
            const owner = faceOwners.get(faceId) ?? personId;
            const person = peopleList.find((p) => p.id === owner);
            return {
              id: faceId,
              imageWidth: 4000,
              imageHeight: 3000,
              boundingBoxX1: 400 + i * 1200,
              boundingBoxY1: 600,
              boundingBoxX2: 1200 + i * 1200,
              boundingBoxY2: 1600,
              sourceType: 'machine-learning',
              person: person ? { ...person, birthDate: null } : null,
            };
          });
        return HttpResponse.json(faces);
      }),
    ),
    http.post('*/api/faces', async ({ request }) => {
      onMutation?.('POST /faces', await request.json());
      return new HttpResponse(null, { status: 201 });
    }),
    http.post('*/api/people', async ({ request }) => {
      const body = (await request.json()) as { name: string };
      onMutation?.('POST /people', body);
      const created = {
        id: `new-person-${peopleList.length}`,
        name: body.name,
        isFavorite: false,
        isHidden: false,
        thumbnailPath: '',
        updatedAt: '',
      };
      peopleList.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put('*/api/faces/:personId', async ({ params, request }) => {
      const body = (await request.json()) as { id: string };
      onMutation?.(`PUT /faces/${String(params.personId)}`, body);
      faceOwners.set(body.id, String(params.personId));
      return HttpResponse.json(peopleList.find((p) => p.id === params.personId));
    }),
    http.delete('*/api/faces/:id', async ({ params, request }) => {
      onMutation?.(`DELETE /faces/${String(params.id)}`, await request.json());
      removedFaces.add(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('*/api/map/markers', () =>
      guard(() =>
        HttpResponse.json(
          all
            .filter((a) => a.city && !a.isTrashed)
            .map((a, i) => ({
              id: a.id,
              lat: 35 + i * 0.01,
              lon: 135.7 + i * 0.01,
              city: a.city,
              country: 'Japan',
              state: null,
            })),
        ),
      ),
    ),
    http.get('*/api/duplicates', () =>
      guard(() =>
        HttpResponse.json(
          duplicates.map((group) => ({
            duplicateId: group.id,
            suggestedKeepAssetIds: group.assets.slice(0, 1),
            assets: group.assets.flatMap((id) => {
              const found = all.find((a) => a.id === id);
              return found
                ? [
                    {
                      ...assetDto(found),
                      originalFileName: `${id}.jpg`,
                      originalMimeType: 'image/jpeg',
                      people: [],
                    },
                  ]
                : [];
            }),
          })),
        ),
      ),
    ),
    http.post('*/api/duplicates/resolve', async ({ request }) => {
      const body = (await request.json()) as { groups: { duplicateId: string }[] };
      onMutation?.('POST /duplicates/resolve', body);
      duplicates = duplicates.filter((g) => !body.groups.some((r) => r.duplicateId === g.id));
      return HttpResponse.json(body.groups.map((g) => ({ id: g.duplicateId, success: true })));
    }),
    http.delete('*/api/duplicates/:id', ({ params }) => {
      onMutation?.(`DELETE /duplicates/${String(params.id)}`, undefined);
      duplicates = duplicates.filter((g) => g.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('*/api/trash/restore/assets', async ({ request }) => {
      onMutation?.('POST /trash/restore/assets', await request.json());
      return HttpResponse.json({ count: 1 });
    }),
    http.post('*/api/trash/restore', () => {
      onMutation?.('POST /trash/restore', undefined);
      return HttpResponse.json({ count: 1 });
    }),
    http.post('*/api/trash/empty', () => {
      onMutation?.('POST /trash/empty', undefined);
      return HttpResponse.json({ count: 1 });
    }),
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
          thumbhash: turns.has(found.id) ? THUMBHASHES[(turns.get(found.id) ?? 0) % 2] : null,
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
    http.get('*/api/search/places', ({ request }) => {
      const name = new URL(request.url).searchParams.get('name') ?? '';
      const towns = [
        {
          name: 'Lyon',
          admin1name: 'Auvergne-Rhône-Alpes',
          admin2name: 'Rhône',
          latitude: 45.76,
          longitude: 4.83,
        },
        { name: 'Lisbonne', admin1name: 'Lisbonne', latitude: 38.72, longitude: -9.14 },
      ];
      return HttpResponse.json(towns.filter((t) => t.name.toLowerCase().startsWith(name.toLowerCase())));
    }),
    http.put('*/api/assets', async ({ request }) => {
      onMutation?.('PUT', await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete('*/api/assets', async ({ request }) => {
      onMutation?.('DELETE', await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('*/api/assets/bulk-upload-check', async ({ request }) => {
      const body = (await request.json()) as { assets: { id: string; checksum: string }[] };
      return guard(() =>
        HttpResponse.json({
          results: body.assets.map((a) =>
            existingChecksums.includes(a.checksum)
              ? {
                  id: a.id,
                  action: 'reject',
                  reason: 'duplicate',
                  assetId: `existing-${a.checksum.slice(0, 6)}`,
                }
              : { id: a.id, action: 'accept' },
          ),
        }),
      );
    }),
    http.post('*/api/assets', async ({ request }) => {
      // Read as text: jsdom's File and Node's FormData parser do not get along.
      const raw = await request.text();
      const filename = /name="filename"\r\n\r\n([^\r]*)/.exec(raw)?.[1] ?? '';
      onMutation?.('POST /assets', { filename, hasData: raw.includes('name="assetData"') });
      return guard(() => HttpResponse.json({ id: `new-${filename}`, status: 'created' }, { status: 201 }));
    }),
    http.put('*/api/albums/:id/assets', async ({ params, request }) => {
      const body = await request.json();
      onMutation?.(`PUT /albums/${String(params.id)}/assets`, body);
      return guard(() => HttpResponse.json([]));
    }),
    http.delete('*/api/albums/:id/assets', async ({ params, request }) => {
      onMutation?.(`DELETE /albums/${String(params.id)}/assets`, await request.json());
      return guard(() => HttpResponse.json([]));
    }),
    http.post('*/api/download/info', async ({ request }) => {
      const { assetIds } = (await request.json()) as { assetIds: string[] };
      onMutation?.('POST /download/info', { assetIds });
      return guard(() =>
        HttpResponse.json({ totalSize: assetIds.length, archives: [{ assetIds, size: 1 }] }),
      );
    }),
    http.post('*/api/download/archive', async ({ request }) => {
      onMutation?.('POST /download/archive', await request.json());
      return guard(
        () => new HttpResponse(new Blob(['zip']), { headers: { 'content-type': 'application/zip' } }),
      );
    }),
    http.get('*/api/shared-links', ({ request }) => {
      const albumId = new URL(request.url).searchParams.get('albumId');
      return guard(() => HttpResponse.json(sharedLinks.filter((l) => l.album.id === albumId)));
    }),
    http.post('*/api/shared-links', async ({ request }) => {
      const body = (await request.json()) as {
        albumId: string;
        password: string;
        allowDownload: boolean;
        expiresAt?: string;
      };
      onMutation?.('POST /shared-links', body);
      const link = {
        id: `link-${sharedLinks.length + 1}`,
        key: `Key_${sharedLinks.length + 1}_abcdefghijkl`,
        album: { id: body.albumId },
        password: body.password,
        allowDownload: body.allowDownload,
        expiresAt: body.expiresAt ?? null,
        createdAt: new Date(2026, 0, sharedLinks.length + 1).toISOString(),
      };
      sharedLinks.push(link);
      return guard(() => HttpResponse.json(link, { status: 201 }));
    }),
    http.delete('*/api/shared-links/:id', ({ params }) => {
      onMutation?.(`DELETE /shared-links/${String(params.id)}`, undefined);
      sharedLinks.splice(
        sharedLinks.findIndex((l) => l.id === params.id),
        1,
      );
      return guard(() => new HttpResponse(null, { status: 204 }));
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
      const body = (await request.json()) as { albumName?: string; albumThumbnailAssetId?: string };
      onMutation?.(`PATCH /albums/${String(params.id)}`, body);
      const found = albumList.find((a) => a.id === params.id);
      if (!found) return HttpResponse.json({ message: 'Not found' }, { status: 404 });
      if (body.albumName !== undefined) found.albumName = body.albumName;
      if (body.albumThumbnailAssetId !== undefined) found.albumThumbnailAssetId = body.albumThumbnailAssetId;
      return HttpResponse.json(found);
    }),
    http.delete('*/api/albums/:id', ({ params }) => {
      onMutation?.(`DELETE /albums/${String(params.id)}`, undefined);
      const index = albumList.findIndex((a) => a.id === params.id);
      if (index >= 0) albumList.splice(index, 1);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('*/api/search/metadata', async ({ request }) => search((await request.json()) as SearchBody)),
    http.post('*/api/search/smart', async ({ request }) => search((await request.json()) as SearchBody)),
    // Only cities are known in the fake library: other fields (country, camera…) have no values.
    http.get('*/api/search/suggestions', ({ request }) =>
      guard(() =>
        HttpResponse.json(
          new URL(request.url).searchParams.get('type') === 'city'
            ? [...new Set(all.flatMap((a) => (a.city ? [a.city] : [])))]
            : [],
        ),
      ),
    ),
    http.get('*/api/tags', () => guard(() => HttpResponse.json([]))),
    http.get('*/api/people', () =>
      guard(() =>
        HttpResponse.json({ people: peopleList, total: peopleList.length, hidden: 0, hasNextPage: false }),
      ),
    ),
    http.post('*/api/people/merge', async ({ request }) => {
      const body = (await request.json()) as { ids: string[] };
      onMutation?.('POST /people/merge', body);
      for (const id of body.ids.slice(1)) {
        const i = peopleList.findIndex((p) => p.id === id);
        if (i >= 0) peopleList.splice(i, 1);
      }
      return HttpResponse.json(body.ids.slice(1).map((id) => ({ id, success: true })));
    }),
    http.put('*/api/people', async ({ request }) => {
      const body = (await request.json()) as { people: { id: string; isHidden?: boolean }[] };
      onMutation?.('PUT /people', body);
      for (const { id, isHidden } of body.people) {
        const i = peopleList.findIndex((p) => p.id === id);
        if (isHidden && i >= 0) peopleList.splice(i, 1);
      }
      return HttpResponse.json(body.people.map(({ id }) => ({ id, success: true })));
    }),
    http.put('*/api/people/:id', async ({ params, request }) => {
      const body = (await request.json()) as { name?: string };
      onMutation?.(`PUT /people/${String(params.id)}`, body);
      const person = peopleList.find((p) => p.id === params.id);
      if (person && body.name !== undefined) person.name = body.name;
      return guard(() => HttpResponse.json(person));
    }),
    http.get('*/api/memories', ({ request }) =>
      guard(() => {
        // Like Immich: `for` must be a calendar date, a full timestamp is refused.
        const day = new URL(request.url).searchParams.get('for');
        if (day !== null && !/^\d{4}-\d{2}-\d{2}$/.test(day))
          return HttpResponse.json({ message: 'Validation failed' }, { status: 400 });
        return HttpResponse.json(
          memories.map((m) => ({
            id: m.id,
            type: 'on_this_day',
            data: { year: m.year },
            assets: m.assets.flatMap((id) => all.filter((a) => a.id === id)).map(assetDto),
            seenAt: m.seen ? '2026-12-11T08:00:00.000Z' : null,
            isSaved: false,
            memoryAt: '2026-12-11T00:00:00.000Z',
            createdAt: '',
            updatedAt: '',
            ownerId: 'owner',
          })),
        );
      }),
    ),
    http.put('*/api/memories/:id', async ({ params, request }) => {
      onMutation?.(`PUT /memories/${String(params.id)}`, await request.json());
      return guard(() => HttpResponse.json({}));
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
