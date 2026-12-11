import { describe, expect, it } from 'vitest';
import { createImmichClient } from './client.js';
import { fakeFetch } from './test-utils.js';

const dto = (id: string, createdAt: string, extra = {}) => ({
  id,
  key: `key-${id}`,
  album: { id: 'al1' },
  password: 'secret',
  allowDownload: false,
  expiresAt: null,
  createdAt,
  ...extra,
});

describe('shared links', () => {
  it('lists an album’s links newest first, without reading passwords back', async () => {
    const fake = fakeFetch({
      'GET /api/shared-links': {
        body: [
          dto('a', '2026-01-01T00:00:00Z'),
          dto('b', '2026-02-01T00:00:00Z', { password: null, album: null }),
        ],
      },
    });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch });
    const links = await immich.listSharedLinks('al1');
    expect(links).toEqual([
      {
        id: 'b',
        key: 'key-b',
        albumId: null,
        hasPassword: false,
        allowDownload: false,
        expiresAt: null,
        createdAt: '2026-02-01T00:00:00Z',
      },
      {
        id: 'a',
        key: 'key-a',
        albumId: 'al1',
        hasPassword: true,
        allowDownload: false,
        expiresAt: null,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ]);
    expect(JSON.stringify(links)).not.toContain('secret');
    expect(new URL(fake.calls[0]!.url).searchParams.get('albumId')).toBe('al1');
  });

  it('creates read-only album links and revokes them', async () => {
    const fake = fakeFetch({
      'POST /api/shared-links': { body: dto('n', '2026-03-01T00:00:00Z', { allowDownload: true }) },
      'DELETE /api/shared-links/n': { body: null, status: 204 },
    });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch });
    const link = await immich.createSharedLink({
      albumId: 'al1',
      password: 'pw',
      allowDownload: true,
      expiresAt: '2026-04-01T00:00:00.000Z',
    });
    expect(link.key).toBe('key-n');
    expect(fake.calls[0]!.body).toEqual({
      type: 'ALBUM',
      albumId: 'al1',
      password: 'pw',
      allowDownload: true,
      allowUpload: false,
      showMetadata: false,
      expiresAt: '2026-04-01T00:00:00.000Z',
    });
    await immich.createSharedLink({ albumId: 'al1', password: 'pw', allowDownload: false, expiresAt: null });
    expect(fake.calls[1]!.body).not.toHaveProperty('expiresAt');
    await immich.removeSharedLink('n');
    expect(fake.calls[2]!.method).toBe('DELETE');
  });
});
