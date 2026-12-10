import type { Context } from 'hono';

/** Headers that must not cross the proxy, in either direction. */
const HOP_BY_HOP = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
];
/** Browser credentials stay at the BFF; Immich only ever sees the owner API key. */
const STRIPPED_REQUEST = [...HOP_BY_HOP, 'cookie', 'authorization', 'x-api-key', 'x-immich-share-key'];
const STRIPPED_RESPONSE = [...HOP_BY_HOP, 'set-cookie', 'content-encoding', 'content-length'];

export interface ProxyOptions {
  immichUrl: string;
  apiKey: string;
  fetch: typeof fetch;
}

/**
 * Forwards `/api/*` to Immich unchanged, adding the owner API key. Bodies are streamed both
 * ways, so uploads, thumbnails and video range requests work through a plain `/api/...` URL.
 */
export function ownerProxy({ immichUrl, apiKey, fetch }: ProxyOptions) {
  return async (c: Context): Promise<Response> => {
    const url = new URL(c.req.url);
    const headers = new Headers(c.req.raw.headers);
    for (const name of STRIPPED_REQUEST) headers.delete(name);
    headers.set('x-api-key', apiKey);
    // Node's fetch would transparently decompress; ask for identity to keep lengths exact.
    headers.set('accept-encoding', 'identity');

    const method = c.req.method;
    const hasBody = method !== 'GET' && method !== 'HEAD';
    const upstream = await fetch(`${immichUrl}${url.pathname}${url.search}`, {
      method,
      headers,
      redirect: 'manual',
      ...(hasBody ? { body: c.req.raw.body, duplex: 'half' } : {}),
    } as RequestInit);

    const responseHeaders = new Headers(upstream.headers);
    for (const name of STRIPPED_RESPONSE) responseHeaders.delete(name);
    const contentLength = upstream.headers.get('content-length');
    if (contentLength && !upstream.headers.has('content-encoding')) {
      responseHeaders.set('content-length', contentLength);
    }
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  };
}
