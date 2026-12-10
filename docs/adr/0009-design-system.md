# 9. Design system in @obscura/ui: CSS tokens, Radix, liquid glass

Date: 2026-12-10 · Status: proposed (pending owner validation of /design)

## Context

The spec asks for a dark, soft, Apple-like interface where photos are the star, tokens defined
once, a light theme possible later, accessible components and a sparing "liquid glass" effect.

## Decision

- **Tokens** are CSS custom properties in `packages/ui/src/tokens/tokens.css`: surfaces (elevation
  by tint, no borders), three text levels, one accent, pastel tones for metadata, radii, spacing,
  shadows, durations/easings and three glass levels. `tokens.ts` mirrors what JavaScript needs
  (springs, durations). A light theme is a `[data-theme='light']` block overriding colours only.
- **Contrast is tested**: a unit test checks every text and tone colour against the surfaces it
  sits on for WCAG AA (4.5:1).
- **Components** wrap Radix primitives (`radix-ui` package) for behaviour and accessibility, styled
  with CSS Modules. Icons are lucide, thinned globally (stroke 1.6).
- **Glass** (`Glass`, glass variants of buttons, search, tab bar, menus, tooltips) is only for
  elements floating above photos. It falls back to an opaque surface without `backdrop-filter`.
- **Motion** uses short CSS transitions (150–300 ms) and soft springs; durations drop to 0 under
  `prefers-reduced-motion`. Motion (the library) arrives with the viewer and stories.
- **Packaging**: `@obscura/ui` is an internal source package (exports point to `src/`); Vite
  compiles it with the app, so there is no build step and no stale `dist/`.

## Consequences

Screens compose `@obscura/ui` components and tokens; raw colours or radii in feature CSS are a
smell. `/design` is the living reference and is open in development only.
