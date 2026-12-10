import type { Config } from './config.js';

export const API_KEY = 'owner-api-key-that-must-never-leak';
export const PASSWORD = 'correct horse battery staple';

export const testConfig = (overrides: Partial<Config> = {}): Config => ({
  immichUrl: 'http://immich.test',
  immichApiKey: API_KEY,
  ownerPasswordHash: '$argon2id$unused',
  sessionSecret: 'x'.repeat(40),
  publicUrl: 'http://localhost:5173',
  port: 3000,
  staticDir: undefined,
  trustProxy: false,
  sessionTtlSeconds: 3600,
  secureCookies: true,
  ...overrides,
});

export const verifyPassword = async (password: string) => password === PASSWORD;

/** Fake Immich: records what reaches it and answers like the real API would. */
export function fakeImmich() {
  const received: Request[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    received.push(request);
    const { pathname } = new URL(request.url);
    if (request.headers.get('x-api-key') !== API_KEY)
      return Response.json({ message: 'Invalid API key' }, { status: 401 });
    if (pathname === '/api/albums') return Response.json([{ id: 'a1', albumName: 'Famille' }]);
    if (pathname === '/api/assets' && request.method === 'POST') {
      return Response.json({ id: 'new', size: (await request.arrayBuffer()).byteLength }, { status: 201 });
    }
    if (pathname.endsWith('/video/playback')) {
      const range = request.headers.get('range');
      if (!range) return new Response(new Uint8Array(10), { headers: { 'content-type': 'video/mp4' } });
      return new Response(new Uint8Array([5, 6]), {
        status: 206,
        headers: {
          'content-type': 'video/mp4',
          'content-length': '2',
          'content-range': 'bytes 0-1/10',
          'accept-ranges': 'bytes',
        },
      });
    }
    if (pathname.endsWith('/thumbnail')) {
      return new Response(new Uint8Array([1, 2, 3]), {
        headers: {
          'content-type': 'image/jpeg',
          'content-length': '3',
          'set-cookie': 'immich=1',
          connection: 'keep-alive',
        },
      });
    }
    return Response.json({ message: 'Not found' }, { status: 404 });
  };
  return { fetch: fetchImpl, received };
}
