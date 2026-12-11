/** Fake fetch recording requests and answering from a route table. Test-only. */
export type Route = { status?: number; body: unknown };

export function fakeFetch(routes: Record<string, Route>) {
  const calls: { url: string; method: string; headers: Headers; body: unknown }[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    const text = await request.text();
    calls.push({
      url: request.url,
      method: request.method,
      headers: request.headers,
      body: text ? (JSON.parse(text) as unknown) : undefined,
    });
    const { pathname } = new URL(request.url);
    const route = routes[`${request.method} ${pathname}`];
    if (!route) return new Response('not found', { status: 404 });
    if (route.status === 204) return new Response(null, { status: 204 });
    return Response.json(route.body, { status: route.status ?? 200 });
  }) as typeof fetch;
  return { fetch: impl, calls };
}

export const asset = (id: string, localDateTime: string, extra: Record<string, unknown> = {}) => ({
  id,
  type: 'IMAGE',
  localDateTime,
  thumbhash: null,
  width: 4000,
  height: 3000,
  isFavorite: false,
  duration: null,
  livePhotoVideoId: null,
  ...extra,
});

/** Answers search pages in order, recording each request body. */
export function searchFetch(pages: unknown[][]) {
  const bodies: Record<string, unknown>[] = [];
  const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    bodies.push((await request.json()) as Record<string, unknown>);
    const index = bodies.length - 1;
    const items = pages[index] ?? [];
    return Response.json({
      albums: { count: 0, items: [], facets: [], total: 0, nextPage: null },
      assets: {
        count: items.length,
        items,
        facets: [],
        total: 0,
        nextPage: null,
        nextCursor: index < pages.length - 1 ? `c${index + 1}` : null,
      },
    });
  }) as typeof globalThis.fetch;
  return { fetch, bodies };
}
