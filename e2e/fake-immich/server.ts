/**
 * A fake Immich v3.4 for the end-to-end tests: just the endpoints Obscura calls, over a small
 * in-memory library. The real BFF sits in front of it, so the tests also prove that the owner
 * API key is added by the BFF and never reaches the guest zone.
 *
 * Runs with plain Node (type stripping): no dependencies, no enums.
 */
import { createHash, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Readable } from 'node:stream';

export const API_KEY = 'e2e-owner-api-key';
const PORT = Number(process.env.FAKE_IMMICH_PORT ?? 2399);

interface Asset {
  id: string;
  takenAt: string; // local wall-clock time, no zone
  city: string | null;
  isImage: boolean;
  isFavorite: boolean;
  isTrashed: boolean;
  people: string[];
  caption: string;
  checksum: string;
  hue: number;
}

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LEA = uuid(900);

function asset(n: number, takenAt: string, extra: Partial<Asset> = {}): Asset {
  return {
    id: uuid(n),
    takenAt,
    city: null,
    isImage: true,
    isFavorite: false,
    isTrashed: false,
    people: [],
    caption: '',
    checksum: createHash('sha1').update(`seed-${n}`).digest('hex'),
    hue: (n * 47) % 360,
    ...extra,
  };
}

/** Five photos over two months, newest first. */
const seedAssets = (): Asset[] => [
  asset(1, '2024-04-12T10:42:00', { city: 'Kyoto', caption: 'temple', people: [LEA] }),
  asset(2, '2024-04-11T08:00:00', { city: 'Kyoto', caption: 'temple jardin' }),
  asset(3, '2024-04-03T09:00:00', { city: 'Tokyo', caption: 'ville nuit', people: [LEA, SAM] }),
  asset(4, '2024-03-20T18:00:00', { caption: 'chat' }),
  asset(5, '2024-03-02T12:00:00', { city: 'Paris', caption: 'neige' }),
];

interface Album {
  id: string;
  albumName: string;
  assetIds: string[];
  cover?: string;
}
const seedAlbums = (): Album[] => [
  { id: uuid(101), albumName: 'Voyages/Japon', assetIds: [uuid(1), uuid(2), uuid(3)] },
  { id: uuid(102), albumName: 'Famille', assetIds: [uuid(4), uuid(5)] },
];
const SAM = uuid(901);
/** The fake gazetteer: towns and their coordinates. */
const TOWNS: Record<string, [number, number]> = {
  Kyoto: [35.01, 135.77],
  Tokyo: [35.68, 139.69],
  Paris: [48.86, 2.35],
};

const seedPeople = () => [
  { id: LEA, name: 'Léa' },
  { id: SAM, name: '' },
];

interface Link {
  id: string;
  key: string;
  albumId: string;
  password: string | null;
  allowDownload: boolean;
  expiresAt: string | null;
  createdAt: string;
  tokens: Set<string>;
}
let assets = seedAssets();
let albums = seedAlbums();
let people = seedPeople();
let links: Link[] = [];
/** Edits per asset (rotation) and how many times each was changed: its thumbhash follows. */
let edits = new Map<string, unknown[]>();
let turns = new Map<string, number>();
/** Faces given to someone else, and faces taken off their photo. */
let faceOwners = new Map<string, string>();
let removedFaces = new Set<string>();
/** Two photos Immich took for the same picture. */
let duplicates = [{ id: 'dup-1', assetIds: [uuid(1), uuid(2)] }];
/** Back to the seed library: each test starts from the same state. */
function reset() {
  assets = seedAssets();
  albums = seedAlbums();
  people = seedPeople();
  links = [];
  edits = new Map();
  turns = new Map();
  faceOwners = new Map();
  removedFaces = new Set();
  duplicates = [{ id: 'dup-1', assetIds: [uuid(1), uuid(2)] }];
}
const THUMBHASHES = ['1QcSHQRnh493V4dIh4eXh1h4kJUI', '3PcNNYSFeXh/d3eld0iHZoZgVwh2'];
/** A map style with no tiles: MapLibre draws a plain background, nothing leaves the machine. */
const MAP_STYLE = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#111111' } }],
};

// ── helpers ──────────────────────────────────────────────────────────────────────────────────

const live = () => assets.filter((a) => !a.isTrashed);
const monthOf = (a: Asset) => `${a.takenAt.slice(0, 7)}-01`;

function albumDto(album: Album) {
  const inside = live().filter((a) => album.assetIds.includes(a.id));
  return {
    id: album.id,
    albumName: album.albumName,
    assetCount: inside.length,
    albumThumbnailAssetId: album.cover ?? inside[0]?.id ?? null,
    albumUsers: [],
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T00:00:00.000Z',
    description: '',
    hasSharedLink: links.some((l) => l.albumId === album.id),
    isActivityEnabled: true,
    shared: false,
  };
}

function assetDto(a: Asset) {
  return {
    id: a.id,
    type: a.isImage ? 'IMAGE' : 'VIDEO',
    localDateTime: `${a.takenAt}.000Z`,
    fileCreatedAt: `${a.takenAt}.000Z`,
    originalFileName: `${a.id.slice(-4)}.jpg`,
    originalMimeType: 'image/jpeg',
    width: 3000,
    height: 2000,
    thumbhash: turns.has(a.id) ? THUMBHASHES[(turns.get(a.id) ?? 0) % 2] : null,
    isFavorite: a.isFavorite,
    isTrashed: a.isTrashed,
    duration: null,
    livePhotoVideoId: null,
    people: people.filter((p) => a.people.includes(p.id)),
    exifInfo: {
      make: 'Sony',
      model: 'α7 IV',
      city: a.city,
      country: a.city ? (a.city === 'Paris' ? 'France' : 'Japan') : null,
      fileSizeInByte: 4_200_000,
    },
  };
}

function bucketDto(list: Asset[]) {
  return {
    id: list.map((a) => a.id),
    isImage: list.map((a) => a.isImage),
    ratio: list.map(() => 1.5),
    thumbhash: list.map(() => null),
    fileCreatedAt: list.map((a) => `${a.takenAt}.000Z`),
    localOffsetHours: list.map(() => 0),
    isFavorite: list.map((a) => a.isFavorite),
    duration: list.map(() => null),
    city: list.map((a) => a.city),
    country: list.map((a) => (a.city ? 'Japan' : null)),
    livePhotoVideoId: list.map(() => null),
    createdAt: list.map((a) => `${a.takenAt}.000Z`),
    isTrashed: list.map((a) => a.isTrashed),
    ownerId: list.map(() => 'owner'),
    projectionType: list.map(() => null),
    visibility: list.map(() => 'timeline'),
  };
}

function linkDto(link: Link) {
  const album = albums.find((a) => a.id === link.albumId);
  return {
    id: link.id,
    key: link.key,
    type: 'ALBUM',
    album: album ? albumDto(album) : null,
    assets: [],
    password: link.password,
    allowDownload: link.allowDownload,
    allowUpload: false,
    showMetadata: true,
    description: null,
    expiresAt: link.expiresAt,
    createdAt: link.createdAt,
    userId: 'owner',
  };
}

/** A coloured square, one hue per asset, so screenshots tell photos apart. */
function svg(hue: number, label = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200"><rect width="300" height="200" fill="hsl(${hue} 55% 45%)"/><text x="150" y="112" font-family="sans-serif" font-size="28" fill="white" text-anchor="middle">${label}</text></svg>`;
}

function send(res: ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}) {
  if (body === undefined) {
    res.writeHead(status, headers).end();
    return;
  }
  if (Buffer.isBuffer(body)) {
    res.writeHead(status, headers).end(body);
    return;
  }
  const isText = typeof body === 'string';
  res
    .writeHead(status, { 'content-type': isText ? 'image/svg+xml' : 'application/json', ...headers })
    .end(isText ? body : JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

interface SearchFilter {
  albumIds?: { any?: string[] };
  personIds?: { all?: string[] };
  city?: { eq?: string };
  type?: { eq?: string };
  isFavorite?: { eq?: boolean };
}

function search(body: Record<string, unknown>) {
  const f = (body.filter ?? {}) as SearchFilter;
  const inAlbums = f.albumIds?.any
    ? new Set(albums.filter((a) => f.albumIds?.any?.includes(a.id)).flatMap((a) => a.assetIds))
    : null;
  const query = typeof body.query === 'string' ? body.query.toLowerCase() : '';
  const items = live()
    .filter((a) => !inAlbums || inAlbums.has(a.id))
    .filter((a) => (f.personIds?.all ?? []).every((id) => a.people.includes(id)))
    .filter((a) => !f.city?.eq || a.city === f.city.eq)
    .filter((a) => !f.type?.eq || (f.type.eq === 'VIDEO') === !a.isImage)
    .filter((a) => f.isFavorite?.eq === undefined || a.isFavorite === f.isFavorite.eq)
    // Like CLIP, smart search always answers: matches first, then the rest.
    .sort((a, b) => Number(b.caption.includes(query)) - Number(a.caption.includes(query)))
    .filter((a) => !query || body.mode !== 'metadata' || a.caption.includes(query))
    .map(assetDto);
  return {
    albums: { count: 0, items: [], facets: [], total: 0, nextPage: null },
    assets: { count: items.length, items, facets: [], total: items.length, nextPage: null, nextCursor: null },
  };
}

// ── guest zone (shared links) ─────────────────────────────────────────────────────────────────

function cookieToken(req: IncomingMessage) {
  return /immich_shared_link_token=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
}

/** Returns the link the request may read, or answers like Immich and returns null. */
function guestLink(req: IncomingMessage, res: ServerResponse, key: string): Link | null {
  const link = links.find((l) => l.key === key);
  if (!link) {
    send(res, 401, { message: 'Invalid share key' });
    return null;
  }
  const token = cookieToken(req);
  if (link.password && !(token && link.tokens.has(token))) {
    send(res, 401, { message: 'Password required' });
    return null;
  }
  return link;
}

async function handleGuest(req: IncomingMessage, res: ServerResponse, url: URL, key: string) {
  const path = url.pathname.replace(/^\/api/, '');
  if (path === '/shared-links/login' && req.method === 'POST') {
    const link = links.find((l) => l.key === key);
    if (!link) return send(res, 401, { message: 'Invalid share key' });
    const { password } = await readJson(req);
    if (password !== link.password) return send(res, 401, { message: 'Invalid password' });
    const token = randomUUID();
    link.tokens.add(token);
    return send(res, 201, linkDto(link), {
      'set-cookie': `immich_shared_link_token=${token}; Path=/; HttpOnly`,
    });
  }
  const link = guestLink(req, res, key);
  if (!link) return;
  const album = albums.find((a) => a.id === link.albumId);
  const shared = live().filter((a) => album?.assetIds.includes(a.id));
  if (path === '/shared-links/me') return send(res, 200, linkDto(link));
  if (path === '/timeline/buckets') {
    const counts = new Map<string, number>();
    for (const a of shared) counts.set(monthOf(a), (counts.get(monthOf(a)) ?? 0) + 1);
    return send(
      res,
      200,
      [...counts].map(([timeBucket, count]) => ({ timeBucket, count })),
    );
  }
  if (path === '/timeline/bucket')
    return send(res, 200, bucketDto(shared.filter((a) => monthOf(a) === url.searchParams.get('timeBucket'))));
  const m = /^\/assets\/([^/]+)(\/thumbnail|\/original)?$/.exec(path);
  const found = m && shared.find((a) => a.id === m[1]);
  // Immich scopes every read to the link: an asset outside the album is invisible.
  if (!found) return send(res, 400, { message: 'Not found or no asset.read access' });
  if (!m[2]) return send(res, 200, assetDto(found));
  return send(res, 200, svg(found.hue));
}

// ── owner zone ──────────────────────────────────────────────────────────────────────────────

async function handleOwner(req: IncomingMessage, res: ServerResponse, url: URL) {
  const path = url.pathname.replace(/^\/api/, '');
  const method = req.method ?? 'GET';
  const route = `${method} ${path}`;
  const q = url.searchParams;

  if (route === 'GET /server/version') return send(res, 200, { major: 3, minor: 4, patch: 2 });

  /** The timeline's filters: person, favourite, and the trash (which alone lists trashed assets). */
  const inTimeline = (a: Asset) => {
    const person = q.get('personId');
    const favorite = q.get('isFavorite');
    if (person && !a.people.includes(person)) return false;
    if (favorite !== null && a.isFavorite !== (favorite === 'true')) return false;
    return a.isTrashed === (q.get('isTrashed') === 'true');
  };

  if (route === 'GET /server/config')
    return send(res, 200, { trashDays: 30, mapDarkStyleUrl: `http://127.0.0.1:${PORT}/map-style.json` });

  const editsPath = /^\/assets\/([^/]+)\/edits$/.exec(path);
  if (editsPath) {
    const id = editsPath[1] ?? '';
    if (method === 'GET') return send(res, 200, { assetId: id, edits: edits.get(id) ?? [] });
    if (method === 'PUT') {
      const body = (await readJson(req)) as { edits: unknown[] };
      edits.set(id, body.edits);
    } else edits.delete(id);
    turns.set(id, (turns.get(id) ?? 0) + 1);
    return method === 'PUT' ? send(res, 200, { assetId: id, edits: edits.get(id) }) : send(res, 204);
  }

  // Faces: one per person on the photo, side by side.
  if (route === 'GET /faces') {
    const found = assets.find((a) => a.id === q.get('id'));
    return send(
      res,
      200,
      (found?.people ?? [])
        .map((personId, i) => ({ personId, i, id: `${found?.id ?? ''}:${personId}` }))
        .filter(({ id }) => !removedFaces.has(id))
        .map(({ personId, i, id }) => ({
          id,
          imageWidth: 3000,
          imageHeight: 2000,
          boundingBoxX1: 300 + i * 900,
          boundingBoxY1: 400,
          boundingBoxX2: 900 + i * 900,
          boundingBoxY2: 1100,
          sourceType: 'machine-learning',
          person: people.find((p) => p.id === (faceOwners.get(id) ?? personId)) ?? null,
        })),
    );
  }
  if (route === 'POST /faces') {
    const body = (await readJson(req)) as { assetId: string; personId: string };
    const found = assets.find((a) => a.id === body.assetId);
    if (!found) return send(res, 400, { message: 'Not found or no asset.update access' });
    if (!found.people.includes(body.personId)) found.people.push(body.personId);
    return send(res, 201);
  }
  const facePath = /^\/faces\/([^/]+)$/.exec(path);
  if (facePath && method === 'PUT') {
    const body = (await readJson(req)) as { id: string };
    faceOwners.set(body.id, decodeURIComponent(facePath[1] ?? ''));
    return send(
      res,
      200,
      people.find((p) => p.id === facePath[1]),
    );
  }
  if (facePath && method === 'DELETE') {
    removedFaces.add(decodeURIComponent(facePath[1] ?? ''));
    return send(res, 204);
  }

  if (route === 'GET /map/markers') {
    const where = TOWNS;
    return send(
      res,
      200,
      live().flatMap((a, i) => {
        const at = a.city ? where[a.city] : undefined;
        if (!at || !a.city) return [];
        return [
          {
            id: a.id,
            lat: at[0] + i * 0.001,
            lon: at[1],
            city: a.city,
            country: a.city === 'Paris' ? 'France' : 'Japan',
            state: null,
          },
        ];
      }),
    );
  }

  if (route === 'GET /duplicates')
    return send(
      res,
      200,
      duplicates.map((g) => ({
        duplicateId: g.id,
        suggestedKeepAssetIds: g.assetIds.slice(0, 1),
        assets: live()
          .filter((a) => g.assetIds.includes(a.id))
          .map(assetDto),
      })),
    );
  if (route === 'POST /duplicates/resolve') {
    const body = (await readJson(req)) as {
      groups: { duplicateId: string; keepAssetIds: string[]; trashAssetIds: string[] }[];
    };
    for (const group of body.groups) {
      for (const a of assets) if (group.trashAssetIds.includes(a.id)) a.isTrashed = true;
      duplicates = duplicates.filter((g) => g.id !== group.duplicateId);
    }
    return send(
      res,
      200,
      body.groups.map((g) => ({ id: g.duplicateId, success: true })),
    );
  }
  const duplicatePath = /^\/duplicates\/([^/]+)$/.exec(path);
  if (duplicatePath && method === 'DELETE') {
    duplicates = duplicates.filter((g) => g.id !== duplicatePath[1]);
    return send(res, 204);
  }

  if (route === 'GET /timeline/buckets') {
    const counts = new Map<string, number>();
    for (const a of assets.filter(inTimeline)) counts.set(monthOf(a), (counts.get(monthOf(a)) ?? 0) + 1);
    return send(
      res,
      200,
      [...counts]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([timeBucket, count]) => ({ timeBucket, count })),
    );
  }
  if (route === 'GET /timeline/bucket') {
    const list = assets
      .filter((a) => monthOf(a) === q.get('timeBucket'))
      .filter(inTimeline)
      .sort((a, b) => b.takenAt.localeCompare(a.takenAt));
    return send(res, 200, bucketDto(list));
  }

  const assetPath = /^\/assets\/([^/]+)(\/thumbnail|\/original|\/video\/playback)?$/.exec(path);
  if (method === 'GET' && assetPath) {
    const found = assets.find((a) => a.id === assetPath[1]);
    if (!found) return send(res, 404, { message: 'Not found' });
    if (!assetPath[2]) return send(res, 200, assetDto(found));
    return send(res, 200, svg(found.hue), { 'cache-control': 'private, max-age=86400' });
  }
  if (route === 'PUT /assets') {
    const body = (await readJson(req)) as {
      ids: string[];
      isFavorite?: boolean;
      dateTimeOriginal?: string;
      dateTimeRelative?: number;
      latitude?: number;
      longitude?: number;
    };
    if (body.dateTimeOriginal !== undefined && body.dateTimeRelative !== undefined)
      return send(res, 400, { message: 'fake: dateTimeOriginal and dateTimeRelative together' });
    for (const a of assets.filter((x) => body.ids.includes(x.id))) {
      if (body.isFavorite !== undefined) a.isFavorite = body.isFavorite;
      // Immich names the town from the coordinates (reverse geocoding).
      if (body.latitude !== undefined && body.longitude !== undefined)
        a.city =
          Object.entries(TOWNS).find(
            ([, [lat, lon]]) => lat === body.latitude && lon === body.longitude,
          )?.[0] ?? null;
      // Immich keeps the wall-clock time written with its offset.
      if (body.dateTimeOriginal) a.takenAt = body.dateTimeOriginal.slice(0, 19);
      if (body.dateTimeRelative)
        a.takenAt = new Date(Date.parse(`${a.takenAt}Z`) + body.dateTimeRelative * 60_000)
          .toISOString()
          .slice(0, 19);
    }
    return send(res, 204);
  }
  if (route === 'GET /search/places') {
    const name = (url.searchParams.get('name') ?? '').toLowerCase();
    if (!name) return send(res, 400, { message: 'name should not be empty' });
    return send(
      res,
      200,
      Object.entries(TOWNS)
        .filter(([town]) => town.toLowerCase().startsWith(name))
        .map(([town, [latitude, longitude]]) => ({
          name: town,
          admin1name: town === 'Paris' ? 'Île-de-France' : 'Kantō',
          latitude,
          longitude,
        })),
    );
  }
  if (route === 'POST /download/info') {
    const body = (await readJson(req)) as { assetIds: string[] };
    return send(res, 200, {
      totalSize: body.assetIds.length,
      archives: [{ assetIds: body.assetIds, size: 1 }],
    });
  }
  if (route === 'POST /download/archive') {
    const body = (await readJson(req)) as { assetIds: string[] };
    return send(res, 200, Buffer.from(`zip:${body.assetIds.join(',')}`), {
      'content-type': 'application/zip',
    });
  }
  if (route === 'DELETE /assets') {
    const body = (await readJson(req)) as { ids: string[]; force?: boolean };
    if (body.force) {
      // Deleting for good only ever happens from the trash.
      if (assets.some((a) => body.ids.includes(a.id) && !a.isTrashed))
        return send(res, 500, { message: 'fake: force-deleting an asset outside the trash' });
      assets = assets.filter((a) => !body.ids.includes(a.id));
    } else for (const a of assets) if (body.ids.includes(a.id)) a.isTrashed = true;
    return send(res, 204);
  }
  if (route === 'POST /trash/restore/assets') {
    const body = (await readJson(req)) as { ids: string[] };
    for (const a of assets) if (body.ids.includes(a.id)) a.isTrashed = false;
    return send(res, 200, { count: body.ids.length });
  }
  if (route === 'POST /trash/restore' || route === 'POST /trash/empty') {
    const trashed = assets.filter((a) => a.isTrashed);
    if (route === 'POST /trash/restore') for (const a of trashed) a.isTrashed = false;
    else assets = assets.filter((a) => !a.isTrashed);
    return send(res, 200, { count: trashed.length });
  }
  if (route === 'POST /assets/bulk-upload-check') {
    const body = (await readJson(req)) as { assets: { id: string; checksum: string }[] };
    return send(res, 200, {
      results: body.assets.map((item) => {
        const dup = assets.find((a) => a.checksum === item.checksum);
        return dup
          ? { id: item.id, action: 'reject', reason: 'duplicate', assetId: dup.id, isTrashed: dup.isTrashed }
          : { id: item.id, action: 'accept' };
      }),
    });
  }
  if (route === 'POST /assets') {
    const request = new Request(`http://fake${url.pathname}`, {
      method: 'POST',
      headers: req.headers as Record<string, string>,
      body: Readable.toWeb(req) as ReadableStream,
      duplex: 'half',
    } as RequestInit);
    const form = await request.formData();
    const file = form.get('assetData');
    if (!(file instanceof Blob)) return send(res, 400, { message: 'assetData is required' });
    const bytes = Buffer.from(await file.arrayBuffer());
    const checksum = createHash('sha1').update(bytes).digest('hex');
    const dup = assets.find((a) => a.checksum === checksum);
    if (dup) return send(res, 200, { id: dup.id, status: 'duplicate' });
    const n = 500 + assets.length;
    const created = asset(n, '2024-04-20T12:00:00', {
      checksum,
      caption: String(form.get('filename') ?? ''),
    });
    assets.unshift(created);
    return send(res, 201, { id: created.id, status: 'created' });
  }

  if (route === 'GET /albums') return send(res, 200, albums.map(albumDto));
  if (route === 'POST /albums') {
    const body = (await readJson(req)) as { albumName: string; assetIds?: string[] };
    const created = { id: randomUUID(), albumName: body.albumName, assetIds: body.assetIds ?? [] };
    albums.push(created);
    return send(res, 201, albumDto(created));
  }
  const albumPath = /^\/albums\/([^/]+)(\/assets)?$/.exec(path);
  if (albumPath) {
    const album = albums.find((a) => a.id === albumPath[1]);
    if (!album) return send(res, 404, { message: 'Not found' });
    if (method === 'PATCH' && !albumPath[2]) {
      const body = (await readJson(req)) as { albumName?: string; albumThumbnailAssetId?: string };
      if (body.albumName) album.albumName = body.albumName;
      if (body.albumThumbnailAssetId) album.cover = body.albumThumbnailAssetId;
      return send(res, 200, albumDto(album));
    }
    if (method === 'DELETE' && !albumPath[2]) {
      albums.splice(albums.indexOf(album), 1);
      return send(res, 204);
    }
    if (method === 'DELETE' && albumPath[2]) {
      const body = (await readJson(req)) as { ids: string[] };
      const answer = body.ids.map((id) => ({ id, success: album.assetIds.includes(id) }));
      album.assetIds = album.assetIds.filter((id) => !body.ids.includes(id));
      return send(res, 200, answer);
    }
    if (method === 'PUT' && albumPath[2]) {
      const body = (await readJson(req)) as { ids: string[] };
      const answer = body.ids.map((id) => ({ id, success: !album.assetIds.includes(id) }));
      for (const id of body.ids) if (!album.assetIds.includes(id)) album.assetIds.push(id);
      return send(res, 200, answer);
    }
  }

  if (route === 'GET /shared-links')
    return send(
      res,
      200,
      links.filter((l) => !q.get('albumId') || l.albumId === q.get('albumId')).map(linkDto),
    );
  if (route === 'POST /shared-links') {
    const body = (await readJson(req)) as {
      albumId: string;
      password?: string;
      allowDownload?: boolean;
      allowUpload?: boolean;
      expiresAt?: string;
    };
    // Immich's default is allowUpload: true; Obscura must always turn it off.
    if (body.allowUpload !== false) return send(res, 400, { message: 'e2e: allowUpload must be false' });
    const link: Link = {
      id: randomUUID(),
      key: `e2eKey_${links.length + 1}_${randomUUID().replaceAll('-', '').slice(0, 16)}`,
      albumId: body.albumId,
      password: body.password ?? null,
      allowDownload: body.allowDownload ?? true,
      expiresAt: body.expiresAt ?? null,
      createdAt: new Date().toISOString(),
      tokens: new Set(),
    };
    links.push(link);
    return send(res, 201, linkDto(link));
  }
  const linkPath = /^\/shared-links\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && linkPath) {
    const index = links.findIndex((l) => l.id === linkPath[1]);
    if (index >= 0) links.splice(index, 1);
    return send(res, 200);
  }

  if (route === 'POST /search/metadata')
    return send(res, 200, search({ ...(await readJson(req)), mode: 'metadata' }));
  if (route === 'POST /search/smart') return send(res, 200, search(await readJson(req)));
  if (route === 'GET /search/suggestions') {
    const type = q.get('type');
    const values =
      type === 'city'
        ? live().flatMap((a) => (a.city ? [a.city] : []))
        : type === 'country'
          ? ['Japan', 'France']
          : [];
    return send(res, 200, [...new Set(values)]);
  }
  if (route === 'GET /tags') return send(res, 200, []);
  if (route === 'POST /people') {
    const body = (await readJson(req)) as { name: string };
    const created = { id: randomUUID(), name: body.name };
    people.push(created);
    return send(res, 201, created);
  }
  if (route === 'GET /people')
    return send(res, 200, {
      people: people.map((p) => ({
        ...p,
        isFavorite: false,
        isHidden: false,
        thumbnailPath: '',
        updatedAt: '',
      })),
      total: people.length,
      hidden: 0,
      hasNextPage: false,
    });
  if (route === 'POST /people/merge') {
    // Ordered: the first person keeps the faces of the others.
    const [into, ...others] = ((await readJson(req)) as { ids: string[] }).ids;
    if (!into) return send(res, 400, { message: 'Validation failed' });
    for (const a of assets)
      if (a.people.some((id) => others.includes(id)))
        a.people = [...new Set(a.people.map((id) => (others.includes(id) ? into : id)))];
    people = people.filter((p) => !others.includes(p.id));
    return send(
      res,
      200,
      others.map((id) => ({ id, success: true })),
    );
  }
  if (route === 'PUT /people') {
    const body = (await readJson(req)) as { people: { id: string; isHidden?: boolean }[] };
    const hidden = body.people.filter((p) => p.isHidden).map((p) => p.id);
    people = people.filter((p) => !hidden.includes(p.id));
    return send(
      res,
      200,
      body.people.map(({ id }) => ({ id, success: true })),
    );
  }
  const personPath = /^\/people\/([^/]+)(\/thumbnail)?$/.exec(path);
  if (personPath) {
    const person = people.find((p) => p.id === personPath[1]);
    if (!person) return send(res, 404, { message: 'Not found' });
    if (personPath[2]) return send(res, 200, svg(200, person.name.slice(0, 1) || '?'));
    if (method === 'PUT') {
      const body = (await readJson(req)) as { name?: string };
      if (body.name !== undefined) person.name = body.name;
      return send(res, 200, person);
    }
  }
  if (route === 'GET /memories') {
    const day = q.get('for');
    if (day !== null && !/^\d{4}-\d{2}-\d{2}$/.test(day))
      return send(res, 400, { message: 'Validation failed' });
    return send(res, 200, [
      {
        id: uuid(800),
        type: 'on_this_day',
        data: { year: 2024 },
        assets: live().slice(0, 2).map(assetDto),
        seenAt: null,
        isSaved: false,
        memoryAt: `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`,
        createdAt: '',
        updatedAt: '',
        ownerId: 'owner',
      },
    ]);
  }
  if (/^PUT \/memories\//.test(route)) return send(res, 200, {});

  console.warn(`[fake-immich] not implemented: ${route}`);
  return send(res, 404, { message: `fake-immich: ${route} not implemented` });
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const key = url.searchParams.get('key');
  const apiKey = req.headers['x-api-key'];
  const run = async () => {
    if (url.pathname === '/__reset' && req.method === 'POST') {
      reset();
      return send(res, 204);
    }
    // Fetched by the browser itself (MapLibre), like Immich's tile server.
    if (url.pathname === '/map-style.json')
      return send(res, 200, MAP_STYLE, { 'access-control-allow-origin': '*' });
    if (key) {
      // The guest zone must never carry the owner key (ADR 0012): fail loudly if it does.
      if (apiKey) return send(res, 500, { message: 'e2e: owner API key sent with a shared-link key' });
      return handleGuest(req, res, url, key);
    }
    if (apiKey !== API_KEY) return send(res, 401, { message: 'Invalid API key' });
    return handleOwner(req, res, url);
  };
  run().catch((error: unknown) => {
    console.error('[fake-immich]', error);
    if (!res.headersSent) send(res, 500, { message: String(error) });
  });
}).listen(PORT, '127.0.0.1', () => console.log(`fake Immich on http://127.0.0.1:${PORT}`));
