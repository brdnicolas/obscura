import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import type { RateLimiter } from '../auth/rate-limit.js';
import { clientIp } from '../client-ip.js';

/** Immich shared-link keys are URL-safe base64. Anything else never reaches Immich. */
const KEY = /^[A-Za-z0-9_-]{8,128}$/;
const ASSET_ID = '[0-9a-fA-F-]{36}';
const loginBody = z.object({ password: z.string().min(1).max(1024) });
/** Name of Immich's own cookie, the token a password opens. */
const IMMICH_TOKEN = 'immich_shared_link_token';
/** Our cookie for that token, scoped to one link's path so a guest can hold several links. */
const GUEST_COOKIE = 'obscura_guest';

/** The only Immich reads a guest may make; each one is scoped to the link by Immich itself. */
const WHITELIST: RegExp[] = [
  /^\/timeline\/buckets$/,
  /^\/timeline\/bucket$/,
  new RegExp(`^/assets/${ASSET_ID}$`),
  new RegExp(`^/assets/${ASSET_ID}/thumbnail$`),
  new RegExp(`^/assets/${ASSET_ID}/video/playback$`),
];
const ORIGINAL = new RegExp(`^/assets/${ASSET_ID}/original$`);
/** Query parameters a guest may set; `key` is always ours, the rest is dropped. */
const ALLOWED_QUERY = new Set([
  'albumId',
  'timeBucket',
  'visibility',
  'order',
  'size',
  'withCoordinates',
  // Thumbnails: the rotated or cropped version, and a cache key that changes with the image.
  'edited',
  'c',
]);
const PASSTHROUGH_RESPONSE = [
  'content-type',
  'content-length',
  'content-range',
  'accept-ranges',
  'cache-control',
  'etag',
  'last-modified',
  'content-disposition',
];

export interface GuestDeps {
  immichUrl: string;
  fetch: typeof fetch;
  limiter: RateLimiter;
  trustProxy: boolean;
  secureCookies: boolean;
}

/** What a guest learns about the link: never its password, its owner or its asset list. */
interface LinkInfo {
  title: string;
  description: string | null;
  albumId: string | null;
  assetCount: number;
  allowDownload: boolean;
  showMetadata: boolean;
  expiresAt: string | null;
}

function toInfo(body: unknown): LinkInfo {
  const link = (body ?? {}) as {
    album?: { id?: string; albumName?: string; assetCount?: number };
    assets?: unknown[];
    description?: string | null;
    allowDownload?: boolean;
    showMetadata?: boolean;
    expiresAt?: string | null;
  };
  // Nested albums are named "Voyages/Japon": a guest sees the last part only.
  const title = link.album?.albumName?.split('/').filter(Boolean).at(-1) ?? '';
  return {
    title,
    description: link.description ?? null,
    albumId: link.album?.id ?? null,
    assetCount: link.album?.assetCount ?? link.assets?.length ?? 0,
    allowDownload: link.allowDownload === true,
    showMetadata: link.showMetadata === true,
    expiresAt: link.expiresAt ?? null,
  };
}

/**
 * Guest zone: `/guest-api/:key/*`. Forwards to Immich only the link key and the token the password
 * opened, never the owner API key, and only for a short whitelist of reads. Everything else is 404.
 */
export function guestRoutes({ immichUrl, fetch, limiter, trustProxy, secureCookies }: GuestDeps) {
  const cookiePath = (key: string) => `/guest-api/${key}`;

  function immich(c: Context, key: string, path: string, init: RequestInit = {}, query?: URLSearchParams) {
    const params = new URLSearchParams(query);
    params.set('key', key);
    const headers = new Headers(init.headers);
    const token = getCookie(c, GUEST_COOKIE);
    if (token) headers.set('cookie', `${IMMICH_TOKEN}=${token}`);
    const range = c.req.header('range');
    if (range) headers.set('range', range);
    headers.set('accept-encoding', 'identity');
    return fetch(`${immichUrl}/api${path}?${params}`, { ...init, headers, redirect: 'manual' });
  }

  /**
   * Immich answers 401 both for a link that needs its password and for a key that does not exist
   * (revoked, expired, mistyped); only the message tells them apart. Unknown keys become 404.
   */
  async function link(c: Context, key: string) {
    const res = await immich(c, key, '/shared-links/me');
    if (res.ok) return toInfo(await res.json());
    const { message } = (await res.json().catch(() => ({}))) as { message?: unknown };
    return { status: res.status === 401 && message === 'Password required' ? 401 : 404 };
  }

  const app = new Hono();

  app.use('/:key/*', async (c, next) => {
    if (!KEY.test(c.req.param('key'))) return c.json({ message: 'Not found' }, 404);
    await next();
  });

  app.post('/:key/login', async (c) => {
    const key = c.req.param('key');
    const ip = clientIp(c, trustProxy);
    const limit = limiter.hit(ip);
    if (!limit.allowed) {
      c.header('Retry-After', String(limit.retryAfter));
      return c.json({ message: 'Too many attempts' }, 429);
    }
    const body = loginBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ message: 'Invalid request' }, 400);
    const res = await immich(c, key, '/shared-links/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: body.data.password }),
    });
    if (!res.ok) {
      const { message } = (await res.json().catch(() => ({}))) as { message?: unknown };
      if (message === 'Invalid share key' || res.status === 404) return c.json({ message: 'Not found' }, 404);
      return c.json({ message: 'Invalid password' }, 401);
    }
    const token = /immich_shared_link_token=([^;]+)/.exec(res.headers.get('set-cookie') ?? '')?.[1];
    if (!token) return c.json({ message: 'Unexpected answer' }, 502);
    limiter.reset(ip);
    setCookie(c, GUEST_COOKIE, token, {
      path: cookiePath(key),
      httpOnly: true,
      secure: secureCookies,
      sameSite: 'Strict',
      maxAge: 86_400,
    });
    return c.json(toInfo(await res.json()));
  });

  app.post('/:key/logout', (c) => {
    deleteCookie(c, GUEST_COOKIE, { path: cookiePath(c.req.param('key')) });
    return c.json({ ok: true });
  });

  /** Link info: 401 when the password is still needed, 404 when the link does not exist. */
  app.get('/:key/link', async (c) => {
    const info = await link(c, c.req.param('key'));
    if ('status' in info)
      return c.json(
        { message: info.status === 401 ? 'Password required' : 'Not found' },
        info.status === 401 ? 401 : 404,
      );
    return c.json(info);
  });

  app.get('/:key/*', async (c) => {
    const key = c.req.param('key');
    const path = new URL(c.req.url).pathname.slice(cookiePath(key).length);
    const original = ORIGINAL.test(path);
    if (!original && !WHITELIST.some((re) => re.test(path))) return c.json({ message: 'Not found' }, 404);
    if (original) {
      const info = await link(c, key);
      if ('status' in info || !info.allowDownload) return c.json({ message: 'Not found' }, 404);
    }
    const query = new URLSearchParams();
    for (const [name, value] of new URL(c.req.url).searchParams)
      if (ALLOWED_QUERY.has(name)) query.append(name, value);
    const upstream = await immich(c, key, path, {}, query);
    const headers = new Headers();
    for (const name of PASSTHROUGH_RESPONSE) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  });

  app.all('*', (c) => c.json({ message: 'Not found' }, 404));
  return app;
}
