import { mkdtemp, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { SESSION_COOKIE } from './auth/session.js';
import { API_KEY, PASSWORD, fakeImmich, testConfig, verifyPassword } from './test-utils.js';

function setup(overrides = {}) {
  const immich = fakeImmich();
  const app = createApp({ config: testConfig(overrides), verifyPassword, fetch: immich.fetch });
  const login = async (password = PASSWORD) =>
    app.request('/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password }),
    });
  const sessionCookie = async () => {
    const res = await login();
    return res.headers.get('set-cookie')!.split(';')[0]!;
  };
  return { app, immich, login, sessionCookie };
}

/** Everything a browser could see from a response. */
async function exposed(res: Response): Promise<string> {
  return JSON.stringify([...res.headers]) + (await res.text());
}

describe('auth', () => {
  it('rejects a wrong password', async () => {
    const res = await setup().login('nope');
    expect(res.status).toBe(401);
    expect(res.headers.get('set-cookie')).toBeNull();
  });

  it('opens an httpOnly, Secure, SameSite=Strict session', async () => {
    const res = await setup().login();
    expect(res.status).toBe(200);
    const cookie = res.headers.get('set-cookie')!;
    expect(cookie).toMatch(new RegExp(`^${SESSION_COOKIE}=`));
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).toMatch(/SameSite=Strict/);
  });

  it('reports the session state', async () => {
    const { app, sessionCookie } = setup();
    expect(await (await app.request('/auth/session')).json()).toEqual({ authenticated: false });
    const cookie = await sessionCookie();
    expect(await (await app.request('/auth/session', { headers: { cookie } })).json()).toEqual({
      authenticated: true,
    });
  });

  it('rejects malformed bodies', async () => {
    const { app } = setup();
    const res = await app.request('/auth/login', { method: 'POST', body: 'not json' });
    expect(res.status).toBe(400);
  });

  it('rejects tampered and expired cookies', async () => {
    const { app } = setup({ sessionTtlSeconds: -1 });
    const expired = await setup({ sessionTtlSeconds: -10 }).sessionCookie();
    const tampered = `${SESSION_COOKIE}=9999999999999.forged`;
    for (const cookie of [expired, tampered]) {
      expect((await app.request('/api/albums', { headers: { cookie } })).status).toBe(401);
    }
  });

  it('logs out by clearing the cookie', async () => {
    const { app } = setup();
    const res = await app.request('/auth/logout', { method: 'POST' });
    expect(res.headers.get('set-cookie')).toMatch(/Max-Age=0/);
  });

  it('rate-limits password attempts per IP', async () => {
    const { login } = setup();
    for (let i = 0; i < 10; i++) expect((await login('nope')).status).toBe(401);
    const blocked = await login();
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });
});

describe('owner proxy', () => {
  it('requires a session', async () => {
    const { app, immich } = setup();
    expect((await app.request('/api/albums')).status).toBe(401);
    expect(immich.received).toHaveLength(0);
  });

  it('forwards to Immich with the API key, without browser credentials', async () => {
    const { app, immich, sessionCookie } = setup();
    const cookie = await sessionCookie();
    const res = await app.request('/api/albums?shared=true', {
      headers: { cookie, 'x-api-key': 'spoofed', authorization: 'Bearer x' },
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([{ id: 'a1', albumName: 'Famille' }]);
    const upstream = immich.received[0]!;
    expect(upstream.url).toBe('http://immich.test/api/albums?shared=true');
    expect(upstream.headers.get('x-api-key')).toBe(API_KEY);
    expect(upstream.headers.has('cookie')).toBe(false);
    expect(upstream.headers.has('authorization')).toBe(false);
  });

  it('streams request bodies (uploads)', async () => {
    const { app, sessionCookie } = setup();
    const cookie = await sessionCookie();
    const res = await app.request('/api/assets', {
      method: 'POST',
      headers: { cookie },
      body: new Uint8Array(1024),
    });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: 'new', size: 1024 });
  });

  it('passes binary responses through and strips upstream cookies and hop-by-hop headers', async () => {
    const { app, sessionCookie } = setup();
    const cookie = await sessionCookie();
    const res = await app.request('/api/assets/x/thumbnail?size=thumbnail', { headers: { cookie } });
    expect(res.headers.get('content-type')).toBe('image/jpeg');
    expect(res.headers.get('content-length')).toBe('3');
    expect(res.headers.has('set-cookie')).toBe(false);
    expect(res.headers.has('connection')).toBe(false);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('forwards range requests so videos can seek', async () => {
    const { app, sessionCookie } = setup();
    const cookie = await sessionCookie();
    const res = await app.request('/api/assets/v1/video/playback', {
      headers: { cookie, range: 'bytes=0-1' },
    });
    expect(res.status).toBe(206);
    expect(res.headers.get('content-range')).toBe('bytes 0-1/10');
    expect(res.headers.get('accept-ranges')).toBe('bytes');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([5, 6]));
  });

  it('never exposes the API key to the browser', async () => {
    const { app, login, sessionCookie } = setup();
    const cookie = await sessionCookie();
    const responses = [
      await login(),
      await login('wrong'),
      await app.request('/auth/session', { headers: { cookie } }),
      await app.request('/api/albums', { headers: { cookie } }),
      await app.request('/api/unknown', { headers: { cookie } }),
      await app.request('/api/albums'),
      await app.request('/guest-api/anything'),
      await app.request('/healthz'),
    ];
    for (const res of responses) expect(await exposed(res)).not.toContain(API_KEY);
  });
});

describe('guest zone and static files', () => {
  it('answers 404 on guest paths that are not a link key', async () => {
    expect((await setup().app.request('/guest-api/shared-links/me')).status).toBe(404);
  });

  it('serves the built front with an SPA fallback', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'obscura-static-'));
    await mkdir(join(dir, 'assets'));
    await writeFile(join(dir, 'index.html'), '<!doctype html><title>Obscura</title>');
    await writeFile(join(dir, 'assets', 'app.js'), 'console.log(1)');
    const { app } = setup({ staticDir: dir });

    expect(await (await app.request('/assets/app.js')).text()).toBe('console.log(1)');
    expect(await (await app.request('/albums/123')).text()).toContain('<title>Obscura</title>');
    expect((await app.request('/api/albums')).status).toBe(401);
  });

  it('caches hashed files forever and re-checks the shell and service worker', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'obscura-static-'));
    await mkdir(join(dir, 'assets'));
    await writeFile(join(dir, 'index.html'), '<!doctype html><title>Obscura</title>');
    await writeFile(join(dir, 'sw.js'), 'self.x = 1');
    await writeFile(join(dir, 'manifest.webmanifest'), '{}');
    await writeFile(join(dir, 'assets', 'app-1a2b.js'), 'console.log(1)');
    const { app } = setup({ staticDir: dir });
    const cache = async (path: string) => (await app.request(path)).headers.get('cache-control');
    expect(await cache('/assets/app-1a2b.js')).toBe('public, max-age=31536000, immutable');
    expect(await cache('/sw.js')).toBe('no-cache');
    expect(await cache('/manifest.webmanifest')).toBe('no-cache');
    expect(await cache('/')).toBe('no-cache');
    expect(await cache('/albums')).toBe('no-cache');
  });

  it('answers 404 elsewhere when no front is bundled', async () => {
    expect((await setup().app.request('/nothing')).status).toBe(404);
  });
});
