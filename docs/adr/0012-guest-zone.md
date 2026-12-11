# 12. Guest zone: Immich shared links behind a whitelist

Date: 2026-12-11 · Status: accepted

## Context

Guests open an album from a link, with a password, and must see nothing else. The owner API key
must never serve a guest request. Immich v3.4.2 has album shared links: `POST /shared-links/login`
checks the password and sets an `immich_shared_link_token` cookie (24 h); reads that take `?key=`
are then limited by Immich itself to the link's content.

## Decision

- Guests use `/s/:key` (the SPA, no session) and `/guest-api/:key/*` on the BFF, mounted apart
  from the owner proxy. That zone never reads the API key: it forwards only `key` and the token.
- The token is kept in our own `obscura_guest` cookie: HttpOnly, Secure, SameSite=Strict, scoped
  to `Path=/guest-api/<key>` so a guest can hold several links. No state on the BFF.
- Whitelist of reads (GET only): time buckets, one bucket, asset info, thumbnail, video playback,
  and the original only when the link allows downloads (checked by the BFF too). Only known query
  parameters pass. Everything else answers 404 without reaching Immich.
- `/guest-api/:key/link` returns a curated view (title = last segment of the album name, count,
  download flag, expiry). Immich's response carries the link password and the owner: never passed on.
- Immich answers 401 for both "password required" and "invalid share key"; the BFF tells them apart
  by message so a revoked link reads "Lien introuvable" instead of a password prompt.
- Password attempts are rate-limited per IP with their own budget (separate from the owner login).
- Links are created read-only: `allowUpload: false` (Immich's default is true), `showMetadata: false`.
- A link shares one Immich album, so "Partager" exists only on folders that are an album; the
  dialog says sub-albums are not included.
- The front reuses the grid and viewer in a guest mode (no selection, favourite, trash, import,
  search, account; no favourite badges). `lib/immich.ts` exports a live binding that the guest page
  points at `/guest-api/<key>`, with its own QueryClient so no owner data can leak into its cache.

## Consequences

- Checked against the dev Immich: a guest sees exactly the album's 12 photos; other albums
  (sub-albums included), foreign thumbnails, people, search and originals are refused.
- The guest URL uses the page's origin. Exposing only `/s/*` and `/guest-api/*` to the internet
  is still an open point (Cloudflare Tunnel, Tailscale Funnel or the NAS reverse proxy).
