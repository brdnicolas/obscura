# Architecture

Obscura is an alternative web client for Immich. It only talks to Immich through its API and never
modifies the server. One container serves the front and a small server, the BFF (backend for
frontend), which is the only thing that talks to Immich.

```
                               ┌────────────────────── BFF (Hono) ───────────────────────┐
 Browser (owner) ── /auth/* ──▶│ owner session: argon2id password, signed cookie          │
                 ── /api/*  ──▶│ owner zone: checks the session, adds x-api-key ─────────│──▶ Immich :2283
                               │                                                          │    /api/*
 Browser (guest) ── /s/:key ──▶│ static files: the built React front (index.html, PWA)    │
                 ── /guest-api/:key/* ▶ guest zone: link key + its token, whitelist ──────│──▶ (scoped by Immich
                               └──────────────────────────────────────────────────────────┘     to the link)
```

## Packages

| Path                      | Role                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------- |
| `apps/web`                | React 19 SPA (Vite 8, TanStack Router and Query, i18next, CSS Modules), by feature |
| `apps/server`             | BFF (Hono on Node): owner session, `/api/*` proxy, guest zone, static files        |
| `packages/immich-adapter` | The only code importing `@immich/sdk`: domain types, mapping, errors, search cache |
| `packages/album-tree`     | Pure logic for nested albums: names to folders, rename plans                       |
| `packages/ui`             | Design system: tokens (single source of truth), components on Radix, Lucide icons  |
| `packages/config`         | Shared tsconfig and ESLint                                                         |
| `e2e`                     | Playwright tests: the real BFF and build in front of a fake Immich                 |

`apps/web/src/features/` holds one folder per feature, each with its components, queries and tests:
`photos` (timeline, viewer, `PhotoLibrary` reused by albums, people and guests), `albums`,
`memories`, `search`, `people`, `upload`, `guest`, `auth`, and `design` (the design-system docs
site at `/design`). `src/app/` holds the router, the shell (sidebar, phone bottom bar, page menu)
and the query client.

## Flow of an owner request

1. A component asks TanStack Query for data; the query calls the adapter, e.g.
   `immich.listAlbums()`, which fetches `/api/albums` on the same origin.
2. The BFF checks the signed session cookie, drops browser credentials (cookies, any `x-api-key`),
   adds the owner API key and forwards to `IMMICH_URL/api/albums`. Bodies stream both ways, so
   uploads, thumbnails and video range requests go through the same proxy.
3. Immich answers; the BFF streams the response back without the hop-by-hop headers.
4. TanStack Query caches it (30 s fresh by default). A 401 sends the owner back to `/login`.

The adapter maps Immich DTOs to domain types (`TimelineAsset`, `Album`, `Person`…), so the front never
depends on the SDK. Immich v3.4 specifics live there too: the `filter` syntax of `/search/metadata`,
UTC bucket times turned into local wall-clock dates, and a 30 s cache of search results dropped on any
change made through the adapter.

## Main pieces of the front

- **Timeline** (`photos/`): `layout.ts` lays out one continuous grid from month counts only (pure,
  tested); `Timeline.tsx` virtualises it on the window and loads a month's assets when it nears the
  screen. The viewer opens over the grid with `?asset=<id>`, so the back button closes it.
- **Albums** (`albums/`, `album-tree`): a folder is a prefix of album names (ADR 10). Its photos are a
  search on all the album ids under it. A rename is planned first (`planRename`), shown, then sent as
  one `PATCH /albums/:id` per album.
- **Search** (`search/`): an overlay with its own state, no route. Typed text goes to smart search
  (CLIP), kept in Immich's order; picked suggestions become tokens mapped to a `TimelineFilter`.
- **Upload** (`upload/`): a framework-free queue (`queue.ts`): SHA-1, `/assets/bulk-upload-check`,
  XHR `POST /assets` with progress, then add to the current album (ADR 11).
- **Guests** (`guest/`): `/s/:key` swaps the adapter's base URL to `/guest-api/:key` and uses its own
  query client; `PhotoLibrary` and the viewer take `guest` to drop owner actions.
- **PWA** (`lib/pwa.ts`, ADR 13): precached shell, runtime caches for thumbnails, months and albums;
  signing out clears them. Guest pages and originals are never cached.

## Security model

- **The API key** is only in the BFF's environment. Unit tests and the end-to-end suite check that
  no response to the browser contains it.
- **Owner session** ([ADR 6](adr/0006-owner-session.md)): one password, argon2id; an HMAC-signed
  `HttpOnly`, `SameSite=Strict` cookie (`Secure` over https); sign-in attempts limited per IP.
- **Guest zone** ([ADR 12](adr/0012-guest-zone.md)): `/guest-api/:key/*` forwards only the link key
  and the token its password opened, never the API key, and only a whitelist of reads (timeline,
  one asset, its thumbnail and video; the original only if the link allows downloads). Immich scopes
  each read to the link's album. The token sits in an `HttpOnly` cookie scoped to the link's path;
  password attempts are limited per IP, separately from the owner's.
- **Shared links** are always created read-only (`allowUpload: false`; Immich's default is `true`),
  and Immich's answer, which includes the link password, is never forwarded to a guest.
- **Headers**: Hono's secure headers on every response; same-origin resource policy.
- **Exposure**: the owner zone is meant to stay private (Tailscale, LAN); see the README for what
  to expose to guests.

## Tests

- Unit and component tests (Vitest, Testing Library, MSW) in every package; the adapter keeps 90%+
  coverage, `tokens.css` contrast is checked against WCAG AA.
- Front tests render the full router (`renderApp(url)`) against a mock BFF (`src/test/server.ts`).
- End-to-end (`e2e/`, Playwright): desktop Chrome and iPhone WebKit against the real BFF and build,
  with a fake Immich (`e2e/fake-immich/server.ts`) that also refuses guest requests carrying the owner
  key. CI runs lint, types, tests, build, the e2e suite and the Docker build on every push.

Decisions: [docs/adr](adr/).
