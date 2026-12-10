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

### Seeding (coming next)
`pnpm dev:seed` will import ~100 royalty-free sample photos (several years, GPS, a few
videos) and create nested test albums (`Voyages/Japon/Tokyo`, `Voyages/Japon/Kyoto`,
`Famille`, `Famille/Noël 2025`).
