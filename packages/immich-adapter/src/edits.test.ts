import { describe, expect, it } from 'vitest';
import { createImmichClient } from './client.js';
import { fakeFetch } from './test-utils.js';

const client = (routes: Parameters<typeof fakeFetch>[0]) => {
  const { fetch, calls } = fakeFetch(routes);
  return { immich: createImmichClient({ baseUrl: 'http://bff/api', fetch }), calls };
};

describe('rotation', () => {
  it('adds a quarter turn after the other edits', async () => {
    const crop = { action: 'crop', parameters: { x: 0, y: 0, width: 10, height: 10 } };
    const { immich, calls } = client({
      'GET /api/assets/a/edits': { body: { assetId: 'a', edits: [{ id: 'e1', ...crop }] } },
      'PUT /api/assets/a/edits': { body: { assetId: 'a', edits: [] } },
    });
    await immich.rotate('a', 90);
    expect(calls[1]).toMatchObject({
      method: 'PUT',
      body: { edits: [crop, { action: 'rotate', parameters: { angle: 90 } }] },
    });
  });

  it('turns the other way from an existing angle, and drops edits that come back to nothing', async () => {
    const { immich, calls } = client({
      'GET /api/assets/a/edits': {
        body: { assetId: 'a', edits: [{ id: 'r', action: 'rotate', parameters: { angle: 270 } }] },
      },
      'GET /api/assets/b/edits': {
        body: { assetId: 'b', edits: [{ id: 'r', action: 'rotate', parameters: { angle: 90 } }] },
      },
      'PUT /api/assets/a/edits': { body: { assetId: 'a', edits: [] } },
      'DELETE /api/assets/b/edits': { status: 204, body: null },
    });
    await immich.rotate('a', -90);
    expect(calls[1]?.body).toEqual({ edits: [{ action: 'rotate', parameters: { angle: 180 } }] });
    await immich.rotate('b', -90);
    expect(calls[3]?.method).toBe('DELETE');
  });

  it('asks for the edited image and changes the URL with the image', () => {
    const { immich } = client({});
    expect(immich.assetThumbnailUrl('a')).toBe(
      'http://bff/api/assets/a/thumbnail?size=thumbnail&edited=true',
    );
    expect(immich.assetThumbnailUrl('a', 'preview', 'h+/=')).toBe(
      'http://bff/api/assets/a/thumbnail?size=preview&edited=true&c=h%2B%2F%3D',
    );
  });
});

describe('faces, covers, map and duplicates', () => {
  it('adds a face drawn by hand, in pixels of the photo, for a new person', async () => {
    const { immich, calls } = client({
      'POST /api/people': { body: { id: 'p9', name: 'Inès' } },
      'POST /api/faces': { status: 201, body: null },
    });
    expect(await immich.createPerson('Inès')).toEqual({ id: 'p9', name: 'Inès' });
    await immich.addFace(
      'a1',
      'p9',
      { left: 0.1, top: 0.25, right: 0.3, bottom: 0.5 },
      { width: 4000, height: 3000 },
    );
    expect(calls[0]?.body).toEqual({ name: 'Inès' });
    expect(calls[1]?.body).toEqual({
      assetId: 'a1',
      personId: 'p9',
      imageWidth: 4000,
      imageHeight: 3000,
      x: 400,
      y: 750,
      width: 800,
      height: 750,
    });
  });

  it('lists the faces of a photo as fractions of the image, and reassigns or removes one', async () => {
    const { immich, calls } = client({
      'GET /api/faces': {
        body: [
          {
            id: 'f1',
            boundingBoxX1: 100,
            boundingBoxY1: 50,
            boundingBoxX2: 300,
            boundingBoxY2: 250,
            imageWidth: 1000,
            imageHeight: 500,
            person: { id: 'p1', name: 'Léa' },
          },
          {
            id: 'f2',
            boundingBoxX1: 0,
            boundingBoxY1: 0,
            boundingBoxX2: 0,
            boundingBoxY2: 0,
            imageWidth: 0,
            imageHeight: 0,
            person: null,
          },
        ],
      },
      'PUT /api/faces/p2': { body: { id: 'p2', name: '' } },
      'DELETE /api/faces/f1': { status: 204, body: null },
    });
    expect(await immich.listFaces('a')).toEqual([
      { id: 'f1', person: { id: 'p1', name: 'Léa' }, box: { left: 0.1, top: 0.1, right: 0.3, bottom: 0.5 } },
      { id: 'f2', person: null, box: { left: 0, top: 0, right: 0, bottom: 0 } },
    ]);
    expect(calls[0]?.url).toBe('http://bff/api/faces?id=a');
    await immich.assignFace('f2', 'p2');
    expect(calls[1]).toMatchObject({ method: 'PUT', body: { id: 'f2' } });
    await immich.removeFace('f1');
    expect(calls[2]).toMatchObject({ method: 'DELETE', body: { force: false } });
  });

  it('sets an album cover', async () => {
    const { immich, calls } = client({ 'PATCH /api/albums/al1': { body: { id: 'al1' } } });
    await immich.setAlbumCover('al1', 'a');
    expect(calls[0]?.body).toEqual({ albumThumbnailAssetId: 'a' });
  });

  it('lists map markers and the map style', async () => {
    const { immich, calls } = client({
      'GET /api/map/markers': {
        body: [{ id: 'a', lat: 1, lon: 2, city: 'Kyoto', country: 'Japan', state: null }],
      },
      'GET /api/server/config': { body: { mapDarkStyleUrl: 'https://tiles/dark.json' } },
    });
    expect(await immich.listMapMarkers()).toEqual([
      { id: 'a', lat: 1, lon: 2, city: 'Kyoto', country: 'Japan' },
    ]);
    expect(calls[0]?.url).toContain('isArchived=false');
    expect(await immich.getMapStyle()).toBe('https://tiles/dark.json');
  });

  it('lists duplicates, keeps some and trashes the rest, or dismisses a group', async () => {
    const dto = (id: string) => ({
      id,
      type: 'IMAGE',
      localDateTime: '2024-01-01T00:00:00.000Z',
      originalFileName: `${id}.jpg`,
      thumbhash: null,
      isFavorite: false,
    });
    const { immich, calls } = client({
      'GET /api/duplicates': {
        body: [{ duplicateId: 'd1', assets: [dto('a'), dto('b')], suggestedKeepAssetIds: ['a'] }],
      },
      'POST /api/duplicates/resolve': { body: [] },
      'DELETE /api/duplicates/d1': { status: 204, body: null },
    });
    const [group] = await immich.listDuplicates();
    expect(group?.id).toBe('d1');
    expect(group?.assets.map((a) => a.fileName)).toEqual(['a.jpg', 'b.jpg']);
    expect(group?.suggestedKeep).toEqual(['a']);
    await immich.resolveDuplicate('d1', ['a'], ['b']);
    expect(calls[1]?.body).toEqual({
      groups: [{ duplicateId: 'd1', keepAssetIds: ['a'], trashAssetIds: ['b'] }],
    });
    await immich.resolveDuplicates([
      { id: 'd1', keep: ['a'], trash: ['b'] },
      { id: 'd2', keep: ['c'], trash: ['d', 'e'] },
    ]);
    expect(calls[2]?.body).toEqual({
      groups: [
        { duplicateId: 'd1', keepAssetIds: ['a'], trashAssetIds: ['b'] },
        { duplicateId: 'd2', keepAssetIds: ['c'], trashAssetIds: ['d', 'e'] },
      ],
    });
    await immich.dismissDuplicate('d1');
    expect(calls[3]?.method).toBe('DELETE');
  });
});

describe('locations', () => {
  it('finds towns by name and places photos there', async () => {
    const { immich, calls } = client({
      'GET /api/search/places': {
        body: [
          {
            name: 'Lyon',
            admin1name: 'Auvergne-Rhône-Alpes',
            admin2name: 'Rhône',
            latitude: 45.76,
            longitude: 4.83,
          },
          {
            name: 'Paris',
            admin1name: 'Île-de-France',
            admin2name: 'Paris',
            latitude: 48.85,
            longitude: 2.35,
          },
          { name: 'Nowhere', latitude: 1, longitude: 2 },
        ],
      },
      'PUT /api/assets': { status: 204, body: null },
    });
    expect(await immich.searchPlaces('  ')).toEqual([]);
    const places = await immich.searchPlaces(' Ly ');
    expect(new URL(calls[0]?.url ?? '').searchParams.get('name')).toBe('Ly');
    expect(places).toEqual([
      { name: 'Lyon', area: 'Auvergne-Rhône-Alpes, Rhône', latitude: 45.76, longitude: 4.83 },
      { name: 'Paris', area: 'Île-de-France', latitude: 48.85, longitude: 2.35 },
      { name: 'Nowhere', area: null, latitude: 1, longitude: 2 },
    ]);
    await immich.setLocation([], { latitude: 1, longitude: 2 });
    await immich.setLocation(['a', 'b'], { latitude: 45.76, longitude: 4.83 });
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({
      method: 'PUT',
      body: { ids: ['a', 'b'], latitude: 45.76, longitude: 4.83 },
    });
  });
});
