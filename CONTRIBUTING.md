# Contributing

1. Set up the environment: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) (one local Immich, seeded).
2. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the [ADRs](docs/adr/).
3. Before opening a pull request: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e`
   (first time: `pnpm exec playwright install chromium webkit`).
4. Add a changeset (`pnpm changeset`) for user-facing changes.

Conventions: conventional commits, TypeScript strict (no unjustified `any`), features in
`apps/web/src/features/<name>/` with their tests, Immich calls only through
`@obscura/immich-adapter`. Structuring decisions get an ADR.
