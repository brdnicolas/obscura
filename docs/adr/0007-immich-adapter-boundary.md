# 7. @immich/sdk only behind @obscura/immich-adapter

Date: 2026-12-10 · Status: accepted

## Context

The SDK is generated from Immich's OpenAPI spec and changes with every release. Its global
`defaults` object is also shared mutable state.

## Decision

Only `packages/immich-adapter` imports `@immich/sdk` (enforced by ESLint `no-restricted-imports`).
It exposes `createImmichClient({ baseUrl, apiKey?, fetch? })`, which passes options on each call
instead of mutating SDK globals, maps DTOs to domain types (`Album`, `ServerVersion`…) and turns
failures into `ImmichError`. The browser uses it with `baseUrl: '/api'` and no key.

## Consequences

An Immich upgrade is contained in one package with its own tests (90% coverage minimum).
New endpoints are added to the adapter first.
