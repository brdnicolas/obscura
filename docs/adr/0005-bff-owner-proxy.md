# 5. A BFF that proxies the owner zone to Immich

Date: 2026-12-10 · Status: accepted

## Context

The owner API key grants full access to the library. It must never reach a browser, yet the
front needs most of the Immich API, including thumbnails, video streams and uploads.

## Decision

A Hono server on Node sits between the browser and Immich:

- `/api/*` requires an owner session, then is forwarded to `IMMICH_URL/api/*` with `x-api-key`.
  Bodies are streamed both ways; responses are returned unchanged except for hop-by-hop
  headers, `set-cookie` and encoding headers. Browser `cookie`, `authorization` and
  `x-api-key` headers are dropped before forwarding.
- `/auth/*` handles the owner session; `/guest-api/*` is reserved for the guest zone (404 for now).
- In production the same server serves the built front with an SPA fallback.

The proxy is generic rather than one route per endpoint: the BFF stays small and the Immich
API remains the contract, typed on the client by `@obscura/immich-adapter`.

## Consequences

`<img src="/api/assets/:id/thumbnail">` just works. A test asserts that no response ever
contains the API key. The owner zone exposes the whole Immich API to a logged-in owner, which
is acceptable: that owner already has full rights in Immich.
