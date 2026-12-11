# 9. Design system in @obscura/ui: CSS tokens, Radix, liquid glass

Date: 2026-12-10 · Status: proposed (pending owner validation of /design)

## Context

The spec asks for a dark, soft, Apple-like interface where photos are the star, tokens defined
once, a light theme possible later, accessible components and a sparing "liquid glass" effect.

## Decision

- **Direction (owner feedback, V3)**: Apple / macOS and Trade Republic. Deep black base
  (`#000`, like Photos and Trade Republic) with Apple's neutral system greys for elevation, Apple
  label colours for text, a white capsule as the primary action, and a **monochrome accent**:
  white fills the role of a colour (switches, photo selection, progress, active icons, focus ring),
  so the photos bring the colour. Chips are neutral grey capsules, white with a black label when
  selected (no per-category colours, owner feedback); the photo info panel lists metadata as plain
  rows (grey icon + text), like Apple Photos. Semantic red/green stay for danger/success.
  History: V1 (warm greys, amber accent) and V2 (system blue accent) were rejected. This departs
  from the spec's first hint ("warm very dark grey, not #000") at the owner's request.
- **Spacing scale**: every padding, gap and inset is a multiple of 4px (`--space-*`) — no 3px or
  10px. A panel around a 12px control uses 8px padding and a 20px radius (12 + 8); a segmented
  control uses a 4px inset and an 8px pill (12 − 4). Shortcut hints (⌘K) are plain text on the
  same inset as the leading icon, never a key cap squeezed against the edge. Toolbars with a title
  use three columns with equal sides so the title is truly centred.
- **Harmony rules**: nested shapes are concentric (inner radius = outer radius − padding), a
  container keeps the same padding on every side, text boxes are trimmed to the glyphs where a
  label sits at the top of a container, and segments of a segmented control share one width.
- **Focus** is a 2px white `outline` with an offset, never a box-shadow, so component shadows
  (e.g. the selected segment) can't hide it.
- **Motion**: simple and purposeful, like the segmented control's indicator that slides with a
  spring curve; disabled with `prefers-reduced-motion`.
- **Icons**: lucide only (Photos: `Image`, Memories: `ImageSparkles`, chosen by the owner). People are shown with round `Avatar`s (Immich face thumbnails).
- **Documentation**: `/design` is a docs site built in the app (not Storybook) — cover page,
  foundations, one page per component (live demo, code, props, do/don't), patterns, ⌘K search —
  so it uses the real tokens and components and doubles as a showcase. Owner-only in production.
- **Tokens** are CSS custom properties in `packages/ui/src/tokens/tokens.css`: surfaces (elevation
  by tint, no borders), three text levels, one accent, pastel tones for metadata, radii, spacing,
  shadows, durations/easings and three glass levels. `tokens.ts` mirrors what JavaScript needs
  (springs, durations). A light theme is a `[data-theme='light']` block overriding colours only.
- **Contrast is tested**: a unit test checks every text and tone colour against the surfaces it
  sits on for WCAG AA (4.5:1), labels on the primary button, and the accent fill at 3:1 (UI
  components).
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

### Float gap

Whatever opens from a trigger (menu, tooltip, popover, a card above a toolbar) sits exactly `--float-gap`
(12px) from it. In code: `floatGap` from `@obscura/ui` for Radix `sideOffset`, `var(--float-gap)` in CSS.
