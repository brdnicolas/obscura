import { afterEach, describe, expect, it, vi } from 'vitest';
import { createImmichClient } from './client.js';
import { ImmichError } from './errors.js';
import { fakeFetch } from './test-utils.js';

const albumDto = {
  id: 'a1',
  albumName: 'Voyages/Japon/Tokyo',
  albumThumbnailAssetId: 'asset-1',
  albumUsers: [],
  assetCount: 12,
  createdAt: '2026-12-10T00:00:00.000Z',
  description: '',
  endDate: '2024-04-08T10:00:00.000Z',
  hasSharedLink: false,
  isActivityEnabled: true,
  shared: false,
  startDate: '2024-04-03T10:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
};

describe('createImmichClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the API key and maps albums to domain objects', async () => {
    const { fetch, calls } = fakeFetch({
      'GET /api/albums': {
        body: [
          albumDto,
          { ...albumDto, id: 'a2', startDate: undefined, endDate: undefined, albumThumbnailAssetId: null },
        ],
      },
    });
    const client = createImmichClient({ baseUrl: 'http://immich:2283/api/', apiKey: 'secret', fetch });

    const albums = await client.listAlbums();

    expect(calls[0]?.url).toBe('http://immich:2283/api/albums');
    expect(calls[0]?.headers.get('x-api-key')).toBe('secret');
    expect(albums[0]).toEqual({
      id: 'a1',
      name: 'Voyages/Japon/Tokyo',
      description: '',
      assetCount: 12,
      coverAssetId: 'asset-1',
      startDate: '2024-04-03T10:00:00.000Z',
      endDate: '2024-04-08T10:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
      isShared: false,
      hasSharedLink: false,
    });
    expect(albums[1]).toMatchObject({ id: 'a2', coverAssetId: null, startDate: null, endDate: null });
  });

  it('never sends an API key when none is configured (browser side)', async () => {
    const { fetch, calls } = fakeFetch({
      'GET /api/server/version': { body: { major: 3, minor: 4, patch: 2 } },
    });
    const client = createImmichClient({ baseUrl: 'http://localhost/api', fetch });

    await expect(client.getServerVersion()).resolves.toEqual({ major: 3, minor: 4, patch: 2 });
    expect(calls[0]?.headers.has('x-api-key')).toBe(false);
  });

  it('turns Immich HTTP errors into ImmichError', async () => {
    const { fetch } = fakeFetch({
      'GET /api/albums': { status: 401, body: { message: 'Invalid API key', statusCode: 401 } },
    });
    const client = createImmichClient({ baseUrl: 'http://immich/api', apiKey: 'bad', fetch });

    const error = await client.listAlbums().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ImmichError);
    expect(error).toMatchObject({ status: 401, message: 'Invalid API key', isUnauthorized: true });
  });

  it('falls back to the global fetch', async () => {
    const { fetch, calls } = fakeFetch({
      'GET /api/server/version': { body: { major: 3, minor: 4, patch: 2 } },
    });
    vi.stubGlobal('fetch', fetch);
    await createImmichClient({ baseUrl: 'http://localhost/api' }).getServerVersion();
    expect(calls).toHaveLength(1);
  });

  it('uses the status when Immich sends no message', async () => {
    const { fetch } = fakeFetch({ 'GET /api/albums': { status: 502, body: {} } });
    const client = createImmichClient({ baseUrl: 'http://immich/api', fetch });
    await expect(client.listAlbums()).rejects.toMatchObject({ status: 502, message: 'Immich responded 502' });
  });

  it('wraps network failures', async () => {
    const failing = (async () => {
      throw new TypeError('fetch failed');
    }) as typeof fetch;
    const client = createImmichClient({ baseUrl: 'http://immich/api', fetch: failing });

    await expect(client.getServerVersion()).rejects.toMatchObject({
      name: 'ImmichError',
      status: null,
      message: 'fetch failed',
    });
  });

  it('builds thumbnail URLs on the configured base', () => {
    const client = createImmichClient({ baseUrl: '/api' });
    expect(client.assetThumbnailUrl('a/b')).toBe('/api/assets/a%2Fb/thumbnail?size=thumbnail&edited=true');
    expect(client.assetThumbnailUrl('x', 'preview')).toBe('/api/assets/x/thumbnail?size=preview&edited=true');
  });
});
