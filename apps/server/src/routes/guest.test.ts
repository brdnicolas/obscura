import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { API_KEY, testConfig, verifyPassword } from '../test-utils.js';

const KEY = 'Lnk_abcdefghijklmnop';
const ASSET = '11111111-1111-4111-8111-111111111111';
const TOKEN = 'immich-guest-token';
const LINK = {
  id: 'l1',
  key: KEY,
  password: 'secret-pw',
  userId: 'owner-id',
  allowDownload: false,
  showMetadata: true,
  expiresAt: null,
  description: null,
  album: { id: 'al1', albumName: 'Voyages/Japon', assetCount: 3, owner: { email: 'owner@example.com' } },
  assets: [],
};

/** Fake Immich for the guest side: the link answers only with its token. */
function fakeImmich({ allowDownload = false } = {}) {
  const received: Request[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    received.push(request);
    const url = new URL(request.url);
    const authed = request.headers.get('cookie') === `immich_shared_link_token=${TOKEN}`;
    if (url.searchParams.get('key') !== KEY)
      return Response.json({ message: 'Invalid share key' }, { status: 401 });
    if (url.pathname === '/api/shared-links/login') {
      const body = (await request.json()) as { password: string };
      if (body.password !== 'secret-pw')
        return Response.json({ message: 'Invalid password' }, { status: 401 });
      return Response.json(LINK, {
        status: 201,
        headers: {
          'set-cookie': `immich_shared_link_token=${TOKEN}; Max-Age=86400; Path=/; HttpOnly; SameSite=Lax`,
        },
      });
    }
    if (!authed) return Response.json({ message: 'Password required' }, { status: 401 });
    if (url.pathname === '/api/shared-links/me') return Response.json({ ...LINK, allowDownload });
    if (url.pathname === '/api/timeline/buckets')
      return Response.json([{ timeBucket: '2024-05-01', count: 3 }]);
    if (url.pathname.endsWith('/thumbnail'))
      return new Response(new Uint8Array([1, 2]), {
        headers: { 'content-type': 'image/webp', 'set-cookie': 'x=1', 'x-immich-cid': 'abc' },
      });
    if (url.pathname.endsWith('/original')) return new Response('original-bytes');
    return Response.json({ message: 'Not found' }, { status: 404 });
  };
  return { fetch: fetchImpl, received };
}

function setup(options: { allowDownload?: boolean } = {}) {
  const immich = fakeImmich(options);
  const app = createApp({ config: testConfig(), verifyPassword, fetch: immich.fetch });
  const login = (password = 'secret-pw') =>
    app.request(`/guest-api/${KEY}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password }),
    });
  const cookie = async () => (await login()).headers.get('set-cookie')!.split(';')[0]!;
  return { app, immich, login, cookie };
}

describe('guest zone', () => {
  it('asks for the password, then opens a cookie scoped to the link', async () => {
    const { app, login } = setup();
    expect((await app.request(`/guest-api/${KEY}/link`)).status).toBe(401);
    expect((await login('wrong')).status).toBe(401);
    const res = await login();
    expect(res.status).toBe(200);
    const setCookie = res.headers.get('set-cookie')!;
    expect(setCookie).toContain(`obscura_guest=${TOKEN}`);
    expect(setCookie).toContain(`Path=/guest-api/${KEY}`);
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/Secure/);
    expect(setCookie).toMatch(/SameSite=Strict/);
  });

  it('tells the guest only the title, never the password, owner or full album name', async () => {
    const { app, cookie } = setup();
    const res = await app.request(`/guest-api/${KEY}/link`, { headers: { cookie: await cookie() } });
    const body = await res.json();
    expect(body).toEqual({
      title: 'Japon',
      description: null,
      albumId: 'al1',
      assetCount: 3,
      allowDownload: false,
      showMetadata: true,
      expiresAt: null,
    });
    expect(JSON.stringify(body)).not.toMatch(/secret-pw|owner|Voyages/);
  });

  it('forwards whitelisted reads with the key and token, never the API key', async () => {
    const { app, immich, cookie } = setup();
    const c = await cookie();
    const buckets = await app.request(
      `/guest-api/${KEY}/timeline/buckets?visibility=timeline&userId=x&key=other`,
      {
        headers: {
          cookie: `${c}; obscura_session=owner`,
          'x-api-key': 'forged',
          authorization: 'Bearer forged',
        },
      },
    );
    expect(await buckets.json()).toEqual([{ timeBucket: '2024-05-01', count: 3 }]);
    const sent = immich.received.at(-1)!;
    const url = new URL(sent.url);
    expect(url.pathname).toBe('/api/timeline/buckets');
    expect(url.searchParams.get('key')).toBe(KEY);
    expect(url.searchParams.get('userId')).toBeNull();
    expect(url.searchParams.get('visibility')).toBe('timeline');
    expect(sent.headers.get('cookie')).toBe(`immich_shared_link_token=${TOKEN}`);
    expect(sent.headers.get('x-api-key')).toBeNull();
    expect(sent.headers.get('authorization')).toBeNull();
    for (const request of immich.received)
      expect(JSON.stringify([...request.headers])).not.toContain(API_KEY);

    const thumb = await app.request(`/guest-api/${KEY}/assets/${ASSET}/thumbnail?size=preview`, {
      headers: { cookie: c },
    });
    expect(thumb.headers.get('content-type')).toBe('image/webp');
    expect(thumb.headers.get('set-cookie')).toBeNull();
    expect(thumb.headers.get('x-immich-cid')).toBeNull();
    expect(new URL(immich.received.at(-1)!.url).searchParams.get('size')).toBe('preview');
  });

  it('answers 404 for everything off the whitelist, without asking Immich', async () => {
    const { app, immich, cookie } = setup();
    const c = await cookie();
    const before = immich.received.length;
    for (const path of [
      '/people',
      '/albums',
      '/search/metadata',
      `/assets/${ASSET}/../../people`,
      '/timeline/buckets/../../users/me',
      '/shared-links',
      '/server/config',
    ]) {
      expect((await app.request(`/guest-api/${KEY}${path}`, { headers: { cookie: c } })).status).toBe(404);
    }
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
      expect(
        (await app.request(`/guest-api/${KEY}/timeline/buckets`, { method, headers: { cookie: c } })).status,
      ).toBe(404);
    }
    expect((await app.request('/guest-api/bad key!/link')).status).toBe(404);
    expect((await app.request('/guest-api/short/link')).status).toBe(404);
    expect(immich.received.length).toBe(before);
  });

  it('serves originals only when the link allows downloads', async () => {
    const closed = setup();
    expect(
      (
        await closed.app.request(`/guest-api/${KEY}/assets/${ASSET}/original`, {
          headers: { cookie: await closed.cookie() },
        })
      ).status,
    ).toBe(404);
    const open = setup({ allowDownload: true });
    const res = await open.app.request(`/guest-api/${KEY}/assets/${ASSET}/original`, {
      headers: { cookie: await open.cookie() },
    });
    expect(await res.text()).toBe('original-bytes');
  });

  it('rate-limits password attempts per IP, apart from the owner login', async () => {
    const { app, login } = setup();
    for (let i = 0; i < 10; i++) expect((await login('wrong')).status).toBe(401);
    expect((await login()).status).toBe(429);
    const owner = await app.request('/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'nope' }),
    });
    expect(owner.status).toBe(401);
  });

  it('answers 404 for a revoked or unknown link, not a password prompt', async () => {
    const { app } = setup();
    const other = 'Revoked_link_key_123';
    expect((await app.request(`/guest-api/${other}/link`)).status).toBe(404);
    const login = await app.request(`/guest-api/${other}/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'secret-pw' }),
    });
    expect(login.status).toBe(404);
  });

  it('rejects malformed logins and logs out', async () => {
    const { app } = setup();
    expect((await app.request(`/guest-api/${KEY}/login`, { method: 'POST', body: 'nope' })).status).toBe(400);
    const out = await app.request(`/guest-api/${KEY}/logout`, { method: 'POST' });
    expect(out.headers.get('set-cookie')).toMatch(/obscura_guest=;.*Max-Age=0/);
  });
});
