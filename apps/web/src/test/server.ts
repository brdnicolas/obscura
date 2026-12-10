import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

export const PASSWORD = 'secret-password';

/** Mocks the BFF (and, through it, Immich) for component and route tests. */
const DEFAULT_ALBUMS = [album('a2', 'Voyages/Japon/Tokyo', 12, 'cover-2'), album('a1', 'Famille', 1, null)];

interface BffOptions {
  authenticated?: boolean;
  albums?: unknown[];
  /** Simulates a session that expired on the BFF while the front still thinks it is valid. */
  sessionExpired?: boolean;
}

export function bffHandlers({
  authenticated = false,
  albums = DEFAULT_ALBUMS,
  sessionExpired = false,
}: BffOptions = {}) {
  let session = authenticated;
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
    http.get('*/api/albums', () =>
      session && !sessionExpired
        ? HttpResponse.json(albums)
        : HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
    ),
  ];
}

function album(id: string, albumName: string, assetCount: number, albumThumbnailAssetId: string | null) {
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
