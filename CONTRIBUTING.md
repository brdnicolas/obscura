# Contributing

Thanks for helping. Obscura is a small project: open an issue first for anything larger than a fix,
so we can agree on the approach before you spend time on it.

## Getting started

1. Set up the environment: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) (a local Immich with a sample
   library, then `pnpm dev`).
2. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the [ADRs](docs/adr/).

## Before opening a pull request

```sh
pnpm format && pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm e2e
```

(First time: `pnpm exec playwright install chromium webkit`.) CI runs the same checks plus the
Docker build. Add a changeset (`pnpm changeset`) for user-facing changes.

## Conventions

- **Commits**: [Conventional Commits](https://www.conventionalcommits.org) (`feat(albums): …`,
  `fix(viewer): …`).
- **TypeScript** strict, no unjustified `any`. Node runs `.ts` directly: no enums or parameter
  properties in code Node executes.
- **Features** live in `apps/web/src/features/<name>/` with their components, queries and tests.
- **Immich** is called only through `@obscura/immich-adapter` (ESLint enforces it). Check endpoints
  against the OpenAPI spec of the pinned Immich version (v3.4.2), not the docs for `main`. A new
  endpoint also goes into the e2e fake (`e2e/fake-immich/server.ts`).
- **Design**: colours, radii and spacing come from `packages/ui` tokens, never raw values; spacing
  stays on the 4px scale. A new ui component gets a page in `/design`. Loading states are skeletons,
  not spinners.
- **Text**: every string goes through i18next, in `fr.json` and `en.json`.
- **Decisions**: a structuring choice (a library, a boundary, a security trade-off) gets an ADR in
  `docs/adr/` (`NNNN-title.md`).

## Security

Never put a real API key, password or password hash in code, tests or issues: secrets live in `.env`,
which is git-ignored. Test-only values for the fakes (like the e2e password) are fine.

Report a vulnerability privately to the maintainer rather than in a public issue.

## License

By contributing, you agree that your contributions are licensed under the [AGPL-3.0](LICENSE).
