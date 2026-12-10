# Obscura — notes for Claude Code

Custom web front for Immich. Spec: `docs/cahier-des-charges.pdf` (written under the
working name "Noctura"; the project is **Obscura**, packages are `@obscura/*`).
Milestone plan and status: `docs/PLAN.md`.

## Working rules
- Work milestone by milestone; move on only when acceptance criteria are met.
- Every structuring architecture decision gets an ADR in `docs/adr/` (NNNN-title.md).
- Validate the `/design` page with the owner before building screens.
- Keep this file up to date: stack, commands, conventions, known pitfalls.

## Stack (planned, see spec)
pnpm workspaces + Turborepo, TypeScript strict. `apps/web` (React, Vite, TanStack
Router/Query/Virtual, Radix, Motion, i18next), `apps/server` (Hono BFF),
`packages/immich-adapter` (only place importing `@immich/sdk`), `packages/album-tree`,
`packages/ui`, `packages/config`.

## Commands
- `pnpm dev:immich` — start the local dev Immich (http://localhost:2283)
- `pnpm dev:immich:down` — stop it
- `pnpm dev:immich:reset` — wipe it back to a blank instance
- `pnpm dev:immich:logs` — follow the server logs
- `pnpm dev:seed` — import the sample library and test albums (idempotent)

## Pitfalls
- Immich is pinned to **v3.4.2** (`dev/immich/.env.example`, README). Check endpoints
  against that version's OpenAPI spec, not docs for `main`.
- The owner API key never reaches the browser: only the BFF owner zone holds it.
- Secrets live in `.env` (git-ignored). Never in code.
- Docker engine on this Mac: OrbStack.
- Seed: set dates/GPS with `PUT /assets` only after the metadataExtraction queue is idle,
  otherwise Immich's own extraction overwrites them. Albums no longer embed `assets` in
  v3: query assets via `/search/metadata` or `/timeline/bucket`.
- Node 26 runs `.ts` files directly (type stripping): no enums or parameter properties.
