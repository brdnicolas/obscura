# 8. React SPA with Vite and TanStack Router

Date: 2026-12-10 · Status: accepted

## Context

Next.js (or another SSR framework) was considered for familiarity. The app is private (owner
behind Tailscale, guests behind a password): no SEO, and the hard parts are client-side
(virtualised grid, viewer, offline PWA). The spec also requires a separate BFF holding the key.

## Decision

A Vite-built React SPA, served as static files by the BFF. TanStack Router with code-based
routes (typed, lazy-loaded per route), TanStack Query for server state, i18next with typed keys.
Styling uses CSS Modules and CSS custom properties for tokens (no Tailwind): one less build
dependency, and a light theme later only swaps variables.

## Consequences

One server process in production; no SSR. Link previews for shared albums, if wanted, can be
added by having the BFF inject `og:` tags into `/s/:key`.
