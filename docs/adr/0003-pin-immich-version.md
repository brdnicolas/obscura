# 3. Pin the Immich version

Date: 2026-12-10 · Status: accepted

## Context

Obscura relies only on Immich's API, which changes between releases.

## Decision

Development targets Immich **v3.4.2**: `IMMICH_VERSION=v3.4.2` in `dev/immich/.env.example`
(never `release`), `@immich/sdk@3.4.2`, version listed in the README. The BFF will warn at
startup if the connected server reports another version.

## Consequences

Upgrading Immich is an explicit change: bump the pin, the SDK, the README, rerun tests.
