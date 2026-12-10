/** Fake fetch recording requests and answering from a route table. Test-only. */
export type Route = { status?: number; body: unknown };

export function fakeFetch(routes: Record<string, Route>) {
  const calls: { url: string; headers: Headers }[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    calls.push({ url: request.url, headers: request.headers });
    const { pathname } = new URL(request.url);
    const route = routes[`${request.method} ${pathname}`];
    if (!route) return new Response('not found', { status: 404 });
    return Response.json(route.body, { status: route.status ?? 200 });
  }) as typeof fetch;
  return { fetch: impl, calls };
}
