# 4. Monorepo with pnpm workspaces and Turborepo

Date: 2026-12-10 · Status: accepted

## Context

Front, BFF and reusable packages share types and tooling, and ship as a single Docker image.

## Decision

One repository: `apps/web`, `apps/server`, `packages/*`, managed by pnpm workspaces. Turborepo
orders and caches `build`, `lint`, `typecheck` and `test`. Shared TypeScript (strict, with
`noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`) and ESLint settings live in
`@obscura/config`. TypeScript is pinned to 6.0 because typescript-eslint does not support 7 yet.

## Consequences

A change to the adapter is type-checked against both apps in one run. Library packages are
built to `dist/` before their consumers (`dependsOn: ["^build"]`).
