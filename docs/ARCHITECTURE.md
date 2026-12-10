# Architecture

Obscura is an alternative web client for Immich. It only talks to Immich through its API and
never modifies the server.

```
 Browser (owner) ── /api/*, /auth/* ──▶ ┌──────────── BFF (Hono) ────────────┐
                                        │ owner zone: session + x-api-key    │──▶ Immich :2283
 Browser (guest) ── /s/*, /guest-api ─▶ │ guest zone: share key only (M7)    │    /api/*
                                        │ static files: built React front    │
                                        └────────────────────────────────────┘
```

## Packages

| Path                      | Role                                                                        |
| ------------------------- | --------------------------------------------------------------------------- |
| `apps/web`                | React SPA (Vite). Organised by feature: `features/auth`, `features/albums`… |
| `apps/server`             | BFF: owner session, `/api/*` proxy, guest zone, static files                |
| `packages/immich-adapter` | The only code importing `@immich/sdk`; domain types and errors              |
| `packages/config`         | Shared tsconfig and ESLint                                                  |
| `packages/album-tree`     | (M4) Pure logic for nested albums                                           |
| `packages/ui`             | (M2) Design tokens and base components                                      |

## Flow of an owner request

1. The front calls `immich.listAlbums()` from the adapter, which fetches `/api/albums`.
2. The BFF checks the signed session cookie, drops browser credentials, adds `x-api-key` and
   forwards to `IMMICH_URL/api/albums`.
3. Immich answers; the BFF streams the response back unchanged.
4. TanStack Query caches it. A 401 sends the owner back to `/login`.

## Security model

- The API key is only in the BFF's environment. A test checks no response contains it.
- Owner session: argon2id password, HMAC-signed `HttpOnly` + `SameSite=Strict` cookie, login
  rate-limited per IP. See [ADR 6](adr/0006-owner-session.md).
- Only the guest zone is meant to be exposed to the internet (milestone 7); the owner zone is
  reached through Tailscale.

Decisions: [docs/adr](adr/).
