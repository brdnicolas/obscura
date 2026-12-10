# Development

## Prerequisites

- Node 26 (`.nvmrc`) and pnpm 10
- A Docker engine: [OrbStack](https://orbstack.dev) (`brew install --cask orbstack`) or Docker Desktop

## Local Immich instance

A blank Immich, dedicated to development, lives in `dev/immich/`. It uses the official
`docker-compose.yml` and `example.env` from the Immich **v3.4.2** release, with data kept
in `dev/immich/data/` (git-ignored).

```sh
pnpm dev:immich          # start; copies .env.example to .env on first run
```

1. Open http://localhost:2283 and create the admin account (choose your own password).
2. Account settings › API keys › create a key.
3. `cp .env.example .env` at the repo root and set `IMMICH_API_KEY`.

Reset to a blank instance:

```sh
pnpm dev:immich:reset    # docker compose down -v + removes dev/immich/data
```

### Sample library

```sh
pnpm dev:seed
```

Imports 100 sample assets through the Immich API (`scripts/seed/seed.ts`, plain Node, no
dependencies): 98 photos under the Unsplash License served by [Lorem Picsum](https://picsum.photos)
and 2 CC0 videos from MDN. Dates span 2019 to today, with GPS coordinates (Paris, Lyon,
Tokyo, Kyoto, Lisbon…) and a few favorites. Photos taken "today" 1, 3 and 5 years ago feed
Immich's memories. It creates the nested test albums `Voyages/Japon/Tokyo`,
`Voyages/Japon/Kyoto`, `Famille` and `Famille/Noël 2025`.

- Downloads are cached in `.cache/seed/` (git-ignored), with credits in `ATTRIBUTION.md`.
- It is idempotent: files already in Immich are matched by checksum, albums by name.
- Thumbnails and smart search keep processing in the background for a few minutes.

In one go, from a blank machine with OrbStack running:

```sh
pnpm dev:immich && pnpm dev:seed   # after creating the admin account and API key once
```

## Running Obscura

```sh
pnpm install
cp .env.example .env      # then fill IMMICH_API_KEY, OWNER_PASSWORD_HASH, SESSION_SECRET
pnpm hash-password        # prints OWNER_PASSWORD_HASH
pnpm dev                  # BFF on :3100 (watch) + Vite on http://localhost:5173
```

Vite proxies `/api`, `/auth` and `/guest-api` to the BFF, so the browser only ever talks to
one origin, as in production.

### The production image, locally

```sh
pnpm dev:obscura          # builds docker/Dockerfile and runs it next to the dev Immich on http://localhost:3300
```

## Quality

```sh
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm test:coverage        # immich-adapter must stay at 90%+
pnpm format               # Prettier; a pre-commit hook runs lint-staged
pnpm changeset            # describe a user-facing change
```
