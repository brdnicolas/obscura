import { describe, expect, it } from 'vitest';
import { createImmichClient, readUploadResponse, uploadForm } from './client.js';
import { fakeFetch } from './test-utils.js';

describe('uploads', () => {
  it('asks which files Immich already has', async () => {
    const fake = fakeFetch({
      'POST /api/assets/bulk-upload-check': {
        body: {
          results: [
            { id: 'a', action: 'accept' },
            { id: 'b', action: 'reject', reason: 'duplicate', assetId: 'x1', isTrashed: true },
            { id: 'c', action: 'reject', reason: 'unsupported-format' },
          ],
        },
      },
    });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch });
    expect(await immich.checkUploads([])).toEqual([]);
    expect(fake.calls).toHaveLength(0);
    expect(
      await immich.checkUploads([
        { id: 'a', checksum: '1' },
        { id: 'b', checksum: '2' },
        { id: 'c', checksum: '3' },
      ]),
    ).toEqual([
      { id: 'a', status: 'new' },
      { id: 'b', status: 'duplicate', assetId: 'x1', inTrash: true },
      { id: 'c', status: 'unsupported' },
    ]);
    expect(fake.calls[0]!.body).toEqual({
      assets: [
        { id: 'a', checksum: '1' },
        { id: 'b', checksum: '2' },
        { id: 'c', checksum: '3' },
      ],
    });
  });

  it('adds assets to an album, skipping an empty list', async () => {
    const fake = fakeFetch({ 'PUT /api/albums/al1/assets': { body: [{ id: 'x', success: true }] } });
    const immich = createImmichClient({ baseUrl: 'http://bff/api', fetch: fake.fetch });
    await immich.addToAlbum('al1', []);
    expect(fake.calls).toHaveLength(0);
    await immich.addToAlbum('al1', ['x', 'y']);
    expect(fake.calls[0]!.body).toEqual({ ids: ['x', 'y'] });
    expect(immich.uploadUrl()).toBe('http://bff/api/assets');
    immich.uploaded();
  });

  it('builds the multipart body and reads the answer', () => {
    const file = new File(['abc'], 'IMG_1.jpg', {
      type: 'image/jpeg',
      lastModified: Date.UTC(2024, 4, 2, 10),
    });
    const form = uploadForm(file);
    expect(form.get('fileCreatedAt')).toBe('2024-05-02T10:00:00.000Z');
    expect(form.get('fileModifiedAt')).toBe('2024-05-02T10:00:00.000Z');
    expect(form.get('filename')).toBe('IMG_1.jpg');
    expect((form.get('assetData') as File).name).toBe('IMG_1.jpg');
    const blob = uploadForm(new Blob(['x']));
    expect(blob.get('filename')).toBeNull();
    expect((blob.get('assetData') as File).name).toBe('upload');
    expect(readUploadResponse({ id: 'n1', status: 'created' })).toEqual({ assetId: 'n1', duplicate: false });
    expect(readUploadResponse({ id: 'n2', status: 'duplicate' })).toEqual({ assetId: 'n2', duplicate: true });
    expect(() => readUploadResponse(null)).toThrow('Unexpected upload response');
  });
});
