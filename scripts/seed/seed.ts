/**
 * pnpm dev:seed — populate the local dev Immich with a reproducible sample library.
 *
 * - ~100 royalty-free photos (Unsplash License, served by Lorem Picsum) and 2 CC0 videos (MDN)
 * - dates spread over several years, GPS coordinates, a few favorites
 * - photos dated "today" 1, 3 and 5 years ago so Immich has memories to show
 * - nested test albums: Voyages/Japon/Tokyo, Voyages/Japon/Kyoto, Famille, Famille/Noël 2025
 *
 * Idempotent: files already in Immich are detected by checksum and reused, albums by name.
 * Downloads are cached in .cache/seed/ (git-ignored). Talks to Immich with plain fetch:
 * this dev script is outside the app, so it does not go through @obscura/immich-adapter.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = join(ROOT, '.cache/seed');
const EXPECTED_IMMICH = '3.4.2';
const PHOTO_COUNT = 98;
const PHOTO_WIDTH = 1600;

if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));
const IMMICH_URL = (process.env.IMMICH_URL ?? 'http://localhost:2283').replace(/\/$/, '');
const API_KEY = process.env.IMMICH_API_KEY ?? '';
if (!API_KEY) fail('IMMICH_API_KEY is missing: set it in .env (see docs/DEVELOPMENT.md).');

// ---------------------------------------------------------------------------- helpers

function fail(message: string): never {
  console.error(`✖ ${message}`);
  process.exit(1);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Deterministic PRNG so every run produces the same library. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261210);
const between = (min: number, max: number) => min + rand() * (max - min);
const pick = <T>(items: readonly T[]): T => items[Math.floor(rand() * items.length)]!;

async function pool<T, R>(items: T[], size: number, worker: (item: T, i: number) => Promise<R>) {
  const results: R[] = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i]!, i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, run));
  return results;
}

async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, headers: { 'x-api-key': API_KEY, Accept: 'application/json' } };
  if (body instanceof FormData) init.body = body;
  else if (body !== undefined) {
    init.body = JSON.stringify(body);
    (init.headers as Record<string, string>)['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${IMMICH_URL}/api${path}`, init);
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${await res.text()}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

async function download(url: string, file: string) {
  if (existsSync(file)) return;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
}

// ---------------------------------------------------------------------------- dataset

type Place = { name: string; lat: number; lon: number };
const PLACES = {
  paris: { name: 'Paris', lat: 48.8566, lon: 2.3522 },
  lyon: { name: 'Lyon', lat: 45.764, lon: 4.8357 },
  marseille: { name: 'Marseille', lat: 43.2965, lon: 5.3698 },
  saintMalo: { name: 'Saint-Malo', lat: 48.6493, lon: -2.0257 },
  annecy: { name: 'Annecy', lat: 45.8992, lon: 6.1294 },
  tokyo: { name: 'Tokyo', lat: 35.6762, lon: 139.6503 },
  kyoto: { name: 'Kyoto', lat: 35.0116, lon: 135.7681 },
  lisbon: { name: 'Lisboa', lat: 38.7223, lon: -9.1393 },
  barcelona: { name: 'Barcelona', lat: 41.3874, lon: 2.1686 },
  newYork: { name: 'New York', lat: 40.7128, lon: -74.006 },
} satisfies Record<string, Place>;
const ANYWHERE = Object.values(PLACES);
const FAMILY_PLACES = [PLACES.paris, PLACES.annecy, PLACES.saintMalo, PLACES.lyon];

const ALBUMS = {
  tokyo: 'Voyages/Japon/Tokyo',
  kyoto: 'Voyages/Japon/Kyoto',
  family: 'Famille',
  christmas: 'Famille/Noël 2025',
} as const;

type Media = { file: string; filename: string; mime: string };
type Item = Media & { date: Date; place: Place; album?: string; favorite?: boolean };

function at(from: Date, to: Date): Date {
  const d = new Date(between(from.getTime(), to.getTime()));
  d.setUTCHours(Math.floor(between(7, 19)), Math.floor(between(0, 60)), Math.floor(between(0, 60)), 0);
  return d;
}
const day = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

function buildPlan(photos: Media[], videos: Media[], today: Date): Item[] {
  const queue = [...photos];
  const take = (n: number) => queue.splice(0, n);
  const items: Item[] = [];
  const add = (media: Media[], when: () => Date, where: () => Place, album?: string) =>
    media.forEach((m) => items.push({ ...m, date: when(), place: where(), album }));

  add(
    take(12),
    () => at(day(2024, 4, 3), day(2024, 4, 8)),
    () => PLACES.tokyo,
    ALBUMS.tokyo,
  );
  add(
    take(10),
    () => at(day(2024, 4, 9), day(2024, 4, 13)),
    () => PLACES.kyoto,
    ALBUMS.kyoto,
  );
  add(
    take(8),
    () => at(day(2025, 12, 24), day(2025, 12, 25)),
    () => PLACES.lyon,
    ALBUMS.christmas,
  );
  add(
    take(12),
    () => at(day(2019, 1, 1), today),
    () => pick(FAMILY_PLACES),
    ALBUMS.family,
  );
  // "On this day" photos, 1, 3 and 5 years ago, so Immich generates memories.
  for (const yearsAgo of [1, 3, 5]) {
    const d = new Date(today);
    d.setUTCFullYear(d.getUTCFullYear() - yearsAgo);
    add(
      take(4),
      () => at(d, d),
      () => pick(ANYWHERE),
    );
  }
  add(
    queue.splice(0),
    () => at(day(2019, 1, 1), today),
    () => pick(ANYWHERE),
  );

  const [flower, friday] = videos;
  if (flower)
    items.push({
      ...flower,
      date: at(day(2024, 4, 10), day(2024, 4, 10)),
      place: PLACES.kyoto,
      album: ALBUMS.kyoto,
    });
  if (friday) items.push({ ...friday, date: at(day(2023, 6, 1), day(2023, 9, 1)), place: PLACES.paris });

  for (const i of [3, 17, 40, 61]) if (items[i]) items[i].favorite = true;
  // Small jitter so pins are not all on the same spot.
  for (const item of items)
    item.place = {
      ...item.place,
      lat: item.place.lat + between(-0.03, 0.03),
      lon: item.place.lon + between(-0.03, 0.03),
    };
  return items;
}

// ---------------------------------------------------------------------------- steps

type PicsumPhoto = { id: string; author: string; width: number; height: number; url: string };

async function fetchMedia(): Promise<{ photos: Media[]; videos: Media[] }> {
  const listFile = join(CACHE, 'picsum-list.json');
  if (!existsSync(listFile)) {
    const list = await (await fetch('https://picsum.photos/v2/list?page=1&limit=100')).json();
    await mkdir(CACHE, { recursive: true });
    await writeFile(listFile, JSON.stringify(list, null, 2));
  }
  const list = (JSON.parse(await readFile(listFile, 'utf8')) as PicsumPhoto[]).slice(0, PHOTO_COUNT);

  console.log(`↓ Downloading ${list.length} photos (cached in .cache/seed/)…`);
  const photos = await pool(list, 6, async (p) => {
    const height = Math.round((PHOTO_WIDTH * p.height) / p.width);
    const file = join(CACHE, 'photos', `picsum-${p.id}.jpg`);
    await download(`https://picsum.photos/id/${p.id}/${PHOTO_WIDTH}/${height}.jpg`, file);
    return { file, filename: `IMG_${p.id.padStart(4, '0')}.jpg`, mime: 'image/jpeg' };
  });
  await writeFile(
    join(CACHE, 'ATTRIBUTION.md'),
    '# Sample photos\n\nUnsplash License, via https://picsum.photos\n\n' +
      list.map((p) => `- picsum-${p.id}.jpg — ${p.author} — ${p.url}`).join('\n') +
      '\n\n# Sample videos\n\nCC0, from MDN interactive examples (flower.mp4, friday.mp4)\n',
  );

  const videos = await pool(['flower', 'friday'], 2, async (name) => {
    const file = join(CACHE, 'videos', `${name}.mp4`);
    await download(`https://interactive-examples.mdn.mozilla.net/media/cc0-videos/${name}.mp4`, file);
    return { file, filename: `VID_${name}.mp4`, mime: 'video/mp4' };
  });
  return { photos, videos };
}

async function upload(items: Item[]): Promise<string[]> {
  const buffers = await Promise.all(items.map((i) => readFile(i.file)));
  const checksums = buffers.map((b) => createHash('sha1').update(b).digest('hex'));
  const check = await api<{
    results: { id: string; action: string; assetId?: string; isTrashed?: boolean }[];
  }>('POST', '/assets/bulk-upload-check', {
    assets: checksums.map((checksum, i) => ({ id: String(i), checksum })),
  });
  const existing = new Map(
    check.results.filter((r) => r.action === 'reject' && r.assetId).map((r) => [Number(r.id), r]),
  );
  const trashed = [...existing.values()].filter((r) => r.isTrashed).map((r) => r.assetId!);
  if (trashed.length) await api('POST', '/trash/restore/assets', { ids: trashed });

  console.log(`↑ Uploading ${items.length - existing.size} new files (${existing.size} already in Immich)…`);
  let done = 0;
  return pool(items, 4, async (item, i) => {
    const known = existing.get(i);
    if (known?.assetId) return known.assetId;
    const form = new FormData();
    form.append('assetData', new Blob([buffers[i]!], { type: item.mime }), item.filename);
    form.append('filename', item.filename);
    form.append('fileCreatedAt', item.date.toISOString());
    form.append('fileModifiedAt', item.date.toISOString());
    if (item.favorite) form.append('isFavorite', 'true');
    const res = await api<{ id: string }>('POST', '/assets', form);
    process.stdout.write(`\r  ${++done} uploaded`);
    return res.id;
  }).finally(() => done && process.stdout.write('\n'));
}

/** Wait until Immich has processed uploads, so our metadata is not overwritten. */
async function waitForQueues(names: string[], timeoutMs = 5 * 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const pending = await Promise.all(
      names.map(async (n) => {
        const { statistics: s } = await api<{ statistics: Record<string, number> }>('GET', `/queues/${n}`);
        return (s.active ?? 0) + (s.waiting ?? 0) + (s.delayed ?? 0);
      }),
    );
    if (pending.every((p) => p === 0)) return;
    await sleep(1500);
  }
  console.warn('⚠ Immich queues still busy, continuing anyway.');
}

async function applyMetadata(items: Item[], ids: string[]) {
  console.log('✎ Setting dates and locations…');
  await pool(items, 6, (item, i) =>
    api('PUT', '/assets', {
      ids: [ids[i]],
      dateTimeOriginal: item.date.toISOString(),
      latitude: Number(item.place.lat.toFixed(5)),
      longitude: Number(item.place.lon.toFixed(5)),
    }),
  );
}

async function createAlbums(items: Item[], ids: string[]) {
  const albums = await api<{ id: string; albumName: string }[]>('GET', '/albums');
  for (const name of Object.values(ALBUMS)) {
    const assetIds = ids.filter((_, i) => items[i]!.album === name);
    const found = albums.find((a) => a.albumName === name);
    if (found) await api('PUT', `/albums/${found.id}/assets`, { ids: assetIds });
    else await api('POST', '/albums', { albumName: name, assetIds });
    console.log(`▣ ${found ? 'Updated' : 'Created'} album "${name}" (${assetIds.length})`);
  }
}

// ---------------------------------------------------------------------------- main

async function main() {
  const v = await api<{ major: number; minor: number; patch: number }>('GET', '/server/version').catch(() =>
    fail(`Cannot reach Immich at ${IMMICH_URL}. Run \`pnpm dev:immich\` first.`),
  );
  const version = `${v.major}.${v.minor}.${v.patch}`;
  if (version !== EXPECTED_IMMICH)
    console.warn(`⚠ Immich ${version} detected, Obscura targets ${EXPECTED_IMMICH}.`);
  await api('GET', '/users/me').catch(() => fail('Immich rejected IMMICH_API_KEY.'));

  const { photos, videos } = await fetchMedia();
  const items = buildPlan(photos, videos, new Date());
  const ids = await upload(items);

  console.log('… Waiting for Immich to extract metadata');
  await waitForQueues(['metadataExtraction', 'sidecar']);
  await applyMetadata(items, ids);
  await waitForQueues(['metadataExtraction', 'sidecar']);
  await createAlbums(items, ids);

  await api('POST', '/jobs', { name: 'memory-create' }).catch((e: Error) =>
    console.warn(`⚠ Could not trigger memory generation (${e.message}). Immich runs it nightly.`),
  );
  console.log(`✔ Seeded ${items.length} assets into ${IMMICH_URL}`);
  console.log('  Thumbnails and smart search keep processing in the background for a few minutes.');
}

main().catch((e: unknown) => fail(e instanceof Error ? e.message : String(e)));
