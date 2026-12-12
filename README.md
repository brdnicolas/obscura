# Obscura

A dark, minimal, Apple-style web client for a self-hosted [Immich](https://immich.app) server.
Obscura talks to Immich only through its API: the server is never forked or modified, and your
library stays where it is.

> Status: feature-complete for a first release (milestones 1 to 7 of [docs/PLAN.md](docs/PLAN.md)).
> No prebuilt image is published yet: build it from source (below).

## What it does

- **Photos**: one continuous grid of the whole library, square or uncropped tiles, a time scrubber
  that shows on hover (computer) or while scrolling (phone), multi-select with favourite and trash.
- **Viewer**: over the grid, with its own URL; keyboard, swipe, pinch and double-tap zoom, video
  streaming, an info card (date, place, camera, people), original download.
- **Albums as folders**: an album named `Voyages/Japon/Tokyo` shows as nested folders. A folder shows
  its own photos and those of its sub-albums. Create, rename (with a preview of every album renamed)
  and delete in place.
- **Memories**: a row above the timeline and their own page, played as stories.
- **Search**: a glass panel over the current screen (⌘K). Natural-language search through Immich's
  smart search, plus suggestions for every field Immich can search: people, places, albums, dates,
  cameras, tags, media types, text in photos, file names.
- **People**: recognised faces, each with their photos; name a face in place.
- **Import**: drop files anywhere or pick them; duplicate check before sending (SHA-1), progress,
  automatic retries, straight into the album you are in.
- **Sharing**: password-protected album links with an expiry and optional downloads. Guests get a
  read-only page that can only read that album.
- **Installable app (PWA)**: full screen on phones, opens offline with the photos already seen;
  signing out clears everything kept offline.
- French (default) and English interface.

## Compatibility

| Obscura | Immich |
| ------- | ------ |
| 0.x     | v3.4.2 |

Obscura is tested against one Immich version ([ADR 3](docs/adr/0003-pin-immich-version.md)). It
starts with another one, but logs a warning: upgrade Immich only once Obscura supports the new version.

## Install with Docker

**Windows with Docker Desktop**: one PowerShell command downloads, builds, asks for the Immich address,
an API key and a password, and starts Obscura on http://localhost:3500 (run it again to update):

```powershell
irm https://raw.githubusercontent.com/brdnicolas/obscura/main/scripts/install-windows.ps1 | iex
```

**Elsewhere**, step by step:

Obscura runs next to Immich, on the same Docker network, and reaches it as `http://immich-server:2283`.

1. **Build the image** from a clone of this repository:

   ```sh
   docker build -f docker/Dockerfile -t obscura .
   ```

2. **Create an API key** in Immich: Account settings › API keys. It stays on the server: the browser
   never sees it.

3. **Choose the owner password** and get its hash, plus a session secret:

   ```sh
   pnpm install && pnpm hash-password   # prints OWNER_PASSWORD_HASH (needs Node 26 and pnpm)
   openssl rand -base64 48              # SESSION_SECRET
   ```

4. **Add the service** from [docker/docker-compose.example.yml](docker/docker-compose.example.yml) to
   Immich's `docker-compose.yml`, and these lines to the `.env` next to it:

   ```sh
   OBSCURA_IMMICH_API_KEY=...
   OBSCURA_OWNER_PASSWORD_HASH=...
   OBSCURA_SESSION_SECRET=...
   OBSCURA_PUBLIC_URL=https://photos.example.com   # the address you open Obscura at
   ```

5. `docker compose up -d`, then open the address and sign in with the password from step 3.

### Configuration

| Variable              | Required | Meaning                                                                      |
| --------------------- | -------- | ---------------------------------------------------------------------------- |
| `IMMICH_URL`          | yes      | Immich as the container sees it, e.g. `http://immich-server:2283`            |
| `IMMICH_API_KEY`      | yes      | Owner API key; server side only                                              |
| `OWNER_PASSWORD_HASH` | yes      | argon2id hash from `pnpm hash-password` (base64)                             |
| `SESSION_SECRET`      | yes      | At least 32 random characters                                                |
| `PUBLIC_URL`          | yes      | Public address. Cookies are `Secure` for `https` and `localhost`             |
| `TRUST_PROXY`         | no       | `true` only behind a reverse proxy that sets `X-Forwarded-For` (rate limits) |
| `SESSION_TTL_DAYS`    | no       | Owner session length, default 30                                             |
| `PORT`, `STATIC_DIR`  | no       | Set by the image (3000, the built front); change only when running by hand   |

The image has a health check on `/healthz`.

### Exposing it safely

Everything goes through Obscura's server (the BFF): it holds the API key, checks the owner session,
and forwards to Immich. Only a guest link's own album is reachable without the owner password.

- **Recommended**: keep Obscura private (Tailscale, VPN, LAN) and expose only what guests need,
  through a reverse proxy or a tunnel (Cloudflare Tunnel, Tailscale Funnel): `/s/*`, `/guest-api/*`,
  and the front's static files (`/assets/*`, `/index.html`, `/manifest.webmanifest`, `/sw.js`,
  `/workbox-*.js`, icons). Share links use the address the owner creates them from, so create them
  from the public address.
- **Simpler**: expose all of Obscura over HTTPS. The owner zone stays behind the password (argon2id,
  `HttpOnly` + `SameSite=Strict` cookie, attempts limited per IP), and set `TRUST_PROXY=true` behind a
  proxy so the limit sees real addresses.

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#security-model) and
[ADR 12](docs/adr/0012-guest-zone.md).

### Install on a phone

Open Obscura in Safari (iPhone) › Share › Add to Home Screen, or in Chrome (Android) › Install app.

## Development

[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) sets up a local Immich with a sample library;
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the pieces fit;
[CONTRIBUTING.md](CONTRIBUTING.md) lists the checks before a pull request. Decisions are recorded in
[docs/adr](docs/adr/).

## License

[AGPL-3.0](LICENSE): `@immich/sdk` is itself AGPL-3.0. Obscura is not affiliated with Immich.
