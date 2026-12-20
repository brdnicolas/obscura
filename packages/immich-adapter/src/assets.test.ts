import { describe, expect, it } from 'vitest';
import { createImmichClient } from './client.js';
import { fakeFetch } from './test-utils.js';

describe('asset changes', () => {
  it('sets one date for all, or shifts each by the same amount', async () => {
    const { fetch, calls } = fakeFetch({ 'PUT /api/assets': { status: 204, body: null } });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch });
    await immich.setDate([], { shiftMinutes: 60 });
    expect(calls).toHaveLength(0);
    await immich.setDate(['a', 'b'], { to: '2024-04-12T10:42:00+02:00' });
    await immich.setDate(['a', 'b'], { shiftMinutes: -90 });
    expect(calls.map((c) => c.body)).toEqual([
      { ids: ['a', 'b'], dateTimeOriginal: '2024-04-12T10:42:00+02:00' },
      { ids: ['a', 'b'], dateTimeRelative: -90 },
    ]);
  });

  it('takes assets out of an album', async () => {
    const { fetch, calls } = fakeFetch({ 'DELETE /api/albums/al1/assets': { body: [] } });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch });
    await immich.removeFromAlbum('al1', []);
    await immich.removeFromAlbum('al1', ['x']);
    expect(calls).toEqual([expect.objectContaining({ method: 'DELETE', body: { ids: ['x'] } })]);
  });

  it('downloads originals as the zips Immich plans', async () => {
    const asked: unknown[] = [];
    const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const body = JSON.parse(await request.text()) as { assetIds: string[] };
      asked.push(body);
      if (new URL(request.url).pathname === '/api/download/info')
        return Response.json({
          totalSize: 3,
          archives: [
            { assetIds: ['a', 'b'], size: 2 },
            { assetIds: ['c'], size: 1 },
          ],
        });
      return new Response(new Blob([body.assetIds.join()]), {
        headers: { 'content-type': 'application/octet-stream' },
      });
    }) as typeof globalThis.fetch;
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch });
    const zips: string[] = [];
    for await (const zip of immich.downloadZips(['a', 'b', 'c'])) zips.push(await zip.text());
    expect(zips).toEqual(['a,b', 'c']);
    expect(asked).toEqual([{ assetIds: ['a', 'b', 'c'] }, { assetIds: ['a', 'b'] }, { assetIds: ['c'] }]);
    expect((await immich.downloadZips([]).next()).done).toBe(true);
  });
});
