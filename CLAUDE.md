# Obscura — notes for Claude Code

Custom web front for Immich. Spec: `docs/cahier-des-charges.pdf` (written under the
working name "Noctura"; the project is **Obscura**, packages are `@obscura/*`).
Milestone plan and status: `docs/PLAN.md`.

## Working rules

- Work milestone by milestone; move on only when acceptance criteria are met.
- Every structuring architecture decision gets an ADR in `docs/adr/` (NNNN-title.md).
- Validate the `/design` page with the owner before building screens.
- Keep this file up to date: stack, commands, conventions, known pitfalls.

## Stack

pnpm workspaces + Turborepo, TypeScript 6 strict. See `docs/ARCHITECTURE.md` and `docs/adr/`.

- `apps/web`: React 19 SPA, Vite 8, TanStack Router (code-based routes in `src/app/router.tsx`,
  lazy per route), TanStack Query, i18next (typed keys from `src/i18n/locales/fr.json`), CSS Modules.
  Organised by feature (`src/features/<feature>/` with components, queries, tests).
- `apps/server`: Hono BFF. `createApp()` in `src/app.ts` takes config, password verifier and
  fetch (injectable for tests). Owner proxy `/api/*`, auth `/auth/*`, guest `/guest-api/*` (M7).
- `packages/immich-adapter`: the only place importing `@immich/sdk` (ESLint-enforced). Add
  endpoints here first, mapped to domain types. Coverage threshold 90%.
- `packages/config`: shared tsconfig + ESLint (`base()`, `react()`).
- `packages/ui`: design system, source-only package (no build). Tokens in
  `src/tokens/tokens.css` (single source of truth), components in `src/components/<Name>/`
  wrapping `radix-ui`, icons from `lucide-react`. Use tokens, never raw colours/radii, in feature
  CSS. Glass only for elements floating over photos.
- `/design` (apps/web `src/features/design/`) is the design-system docs site: cover, Fondations,
  Composants, Motifs, ⌘K search. Add a page in `registry.ts` + `pages/<section>/`; build pages from
  `doc/Doc.tsx` (DocPage, DocSection, Demo with code, PropsTable, DoDont…). New ui component → new page.
- Photos (`src/features/photos/`): `/` is the timeline. `layout.ts` lays out one continuous square grid
  from month counts only (months flow into each other, a row holds segments of several months, 4
  columns on phones; pure, tested); `Timeline.tsx` virtualises it on the window with a sticky month
  pill. The scrubber shows on hover (desktop) or while scrolling (phone); years sit at their 1 January
  (`yearMarks`). On phones a header holds two 40px buttons: a "…" at the top left (`app/PageMenu.tsx`) with the page's items (layout, folder actions), Import and Sign out, and the page's own action at the right; computer-only buttons take `desktopOnly` (`app/responsive.ts`). The bottom dock stays tabs + search, 56px tall on phones (`--tabbar-height`). The viewer opens over the
  grid via `?asset=<id>` (lazy `viewer/Viewer.tsx`, ui `DialogFullscreen`). `PhotoLibrary` is the grid +
  header + selection + viewer for any `TimelineFilter` (Photos passes none, album folders pass `albumIds`).
- Albums (`src/features/albums/`): `/albums?path=Voyages/Japon`. `packages/album-tree` (pure,
  source-only) turns flat names into folders (ADR 0010); a folder always shows its own and its sub-albums'
  photos through `TimelineFilter.albumIds` (adapter: `/search/metadata`, v3.4 `filter` syntax). Rename = preview from
  `planRename`, then one `PATCH /albums/:id` per album.
  Album tiles are immersive (cover fills the tile, name inside); create/rename happen in place on a tile,
  and an open folder renames by clicking its title (`albums/FolderTitle.tsx`).
- Memories (`src/features/memories/`): a row above the timeline and their own page `/memories`, played as
  stories with `?memory=<id>`. On phones the bottom bar is icon tabs (Photos, Albums, Souvenirs) at the left
  and a search capsule filling the rest (no dock on a computer).
- Search (`src/features/search/`): a liquid-glass overlay over the current screen (ui `DialogPalette`), opened
  by ⌘K, the search field centred in every header on a computer (`search/HeaderSearch.tsx`), the bottom capsule on phones, or the sidebar (`useOpenSearch`). On a computer the header is a 3-column grid (title, search, buttons on one centre line; breadcrumb above, period below). Text →
  Immich smart search (CLIP), shown by relevance (the viewer takes a `sequence`); filters alone →
  metadata search, newest first. No route: the overlay keeps its own state. Typing suggests every field
  Immich can search (people, places, albums, dates, cameras, tags, types, OCR text, file name; pure
  `criteria.ts`); a picked suggestion becomes a token (`Criterion`) mapped to `TimelineFilter`. People
  (`src/features/people/`): `/people`, `?id=` = their photos (timeline `personId`), the title names the face.
- Favourites (`/favorites`) and Trash (`/trash`, `features/trash/`) are `PhotoLibrary` with `isFavorite` /
  `isTrashed` filters; `trash` swaps favourite/trash for restore / delete for good (selection bar and viewer),
  and the header restores all or empties the trash after confirmation. Phones reach them from the "…" menu.
  Immich's locked folder is not reachable: it needs a user session elevated with a PIN, which API keys cannot get.
- Right-click (computers only; ui `ContextMenu`, styled like `Menu`): photos (`photos/AssetContextMenu.tsx`, one
  menu around the grid, the photo comes from `data-asset-id`; on a selected photo it acts on the whole selection),
  album tiles, and faces (`people/PersonContextMenu.tsx`: rename, merge via `/people/merge` with a search,
  remove). A face's name in the grid renames it on click. Unselecting the last photo leaves selection mode.
  "Ajouter à un album…" (photo menu) opens `albums/AddToAlbumDialog.tsx` (searchable, `lib/fold.ts` matching).
  One menu covers a whole `PhotoLibrary` page (`.contextArea`, window-tall on computers): on a photo the photo
  items, elsewhere the page's `contextItems` + "Sélectionner". `/albums` root: right-click empty space → new album.
  Selection bar and viewer sit outside that area (portals bubble React events into it otherwise).
- Faces are selected like photos (`people/PeopleGrid.tsx`: "Sélect.", ⌘-click, shift range, right-click) and removed
  together. "Retirer" hides people in Immich (`hidePeople`, one `PUT /people`). Never `DELETE /people`: it only detaches
  the faces, and Immich's next recognition run (any import with a face) groups them into new people again.
- Album folders: "+" (new sub-album) after "Sélect." through `PhotoLibrary`'s `trailing`, and no fill/fit
  button (`hideFitButton`). In search, a single picked album shows "Ouvrir l'album" left of esc.
- Import panel: while sending it lists only files still on their way plus failures (`panelRows`, pure).
- Keyboard (computers): ⌘/Ctrl A selects all (photos: `allAssets` fetches unloaded months; faces), F favourites,
  Delete trashes/removes after confirmation, Escape leaves; `?` or the rail's keyboard button opens
  `app/ShortcutsDialog.tsx` (keep it in step with new keys). Page shortcuts go through `lib/keys.ts` `keyIsTaken`
  (fields, open dialogs and menus keep their keys).
- Selection bar: favourite, add to album, trash, and a "…" menu (select all, change date, download, remove from album
  in a folder). Dates: `photos/DateDialog.tsx` shifts several photos by the same amount (`dateTimeRelative`, keeps
  order) or gives them one date (`dateTimeOriginal` with the device's offset; pure helpers in `photos/dates.ts`).
  Several originals download as zips planned by Immich (`/download/info` then `/download/archive`).
- Location: "Ajouter une localisation" (L; right-click, selection "…", viewer) opens `photos/LocationDialog.tsx`: towns
  from `/search/places` (exact and prefix names first, `photos/places.ts`), saved with `PUT /assets {latitude, longitude}`;
  Immich names the town itself. Rotation is not in the right-click menu (R, selection bar, viewer).
- Shortcut labels: `lib/platform.ts` `shortcutLabel('K')` gives ⌘K on Apple devices, Ctrl K elsewhere.
- Every key lives in `lib/shortcuts.ts` `KEYS` (handlers use `matches`, menus show `comboLabel`, the "?" sheet
  lists them from there): a new action gets a key there, a hint in its menus, and a row in `ShortcutsDialog`.
  Menu hints are `aria-hidden` (names stay the label) and hidden on touch screens.
- Drag selection (computers): `lib/marquee.ts` `useMarquee` on a container whose items carry `data-select-id`
  (photo grid, faces, album tiles); `[data-no-marquee]` (scrubber), headers, fields and dialogs never start one.
- Rotation, faces, map, duplicates (ADR 0014): `R`/`⇧R` turn through Immich edits (`useRotate` waits for the new
  thumbhash; thumbnails use `edited=true&c=<thumbhash>`). The owner's info panel lists faces (`viewer/FacesList.tsx`:
  reassign through `people/PickPersonDialog.tsx`, which can create a person from a typed name; remove). P (or
  "Ajouter un visage") draws a face Immich missed on the photo (`viewer/FaceLayer.tsx`, laid over the image by
  `Stage`'s `overlay` with container units; `POST /faces` in pixels of the edited image); hovering a face outlines it. `/map` (`features/map/`, MapLibre, Immich's map style)
  and `/duplicates` (`features/duplicates/`, Enter keeps the first group's choice, ⇧Enter dismisses it), reached
  from the rail and the phone "…" menu. A folder that is one album sets its cover from a photo (`C`). On `/albums`
  the top-level tiles are selected like photos and deleted together.
- Sharing: owner side `albums/ShareDialog.tsx` (folder menu, only when the folder is an album). Guests:
  `/s/$key` (`features/guest/`) + BFF `routes/guest.ts` (`/guest-api/:key/*`, whitelist, never the API
  key, ADR 0012). The guest page swaps `lib/immich.ts`'s live `immich` binding and has its own QueryClient;
  `PhotoLibrary`/`Viewer` take `guest` to drop owner actions.
- PWA (ADR 0013): `vite-plugin-pwa` in `vite.config.ts` (precache shell, `obscura-*` runtime caches for
  thumbnails, buckets, albums, session), registered in `lib/pwa.ts`; sign-out clears the `obscura-*` caches.
  Icons: `pnpm --filter @obscura/web pwa-assets` from `pwa/icon-source.svg`.
- Upload (`src/features/upload/`): `UploadProvider` in AppShell owns a framework-free queue (`queue.ts`,
  pure, tested): SHA-1 → `/assets/bulk-upload-check` → XHR `POST /assets` (progress) → add to album.
  Sidebar "Importer des photos", the phone "…" menu, or drop anywhere; on `/albums?path=X` files go into album X (ADR 0011).
  Nothing may vanish silently: files that are not media are listed as refused, an empty type is sent anyway, and on
  touch screens a card waits while the phone prepares the picked photos (`picking`, ended by `change` or `cancel`).
- A new version reloads the page by itself (`lib/pwa.ts` `reloadWhenFree`), but never under an import: whoever would
  lose work takes `holdReload()`.
- Viewer sliding: `viewer/Stage.tsx` is never remounted; it draws two photos on each side, keyed by id, on a strip moved
  outside React (`viewer/strip.ts`, spring in `gestures.ts`). Don't put a `key` on `Stage`: it reloads the image.

## Commands

- `pnpm dev` — BFF on :3100 (watch) + Vite on http://localhost:5173 (proxies /api, /auth)
- `pnpm lint` / `pnpm typecheck` / `pnpm test` / `pnpm test:coverage` / `pnpm build`
- `pnpm format` — Prettier (pre-commit runs lint-staged)
- `pnpm build && pnpm e2e` — Playwright end-to-end tests (desktop Chrome + iPhone WebKit): the real BFF and
  build in front of a fake Immich (`e2e/fake-immich/server.ts`, reset before each test). CI job `e2e`.
- `pnpm hash-password` — OWNER_PASSWORD_HASH (base64) for .env
- `pnpm docker:build` — build the production image; `pnpm dev:obscura` runs it on :3300
- `pnpm dev:immich` — start the local dev Immich (http://localhost:2283)
- `pnpm dev:immich:down` — stop it
- `pnpm dev:immich:reset` — wipe it back to a blank instance
- `pnpm dev:immich:logs` — follow the server logs
- `pnpm dev:seed` — import the sample library and test albums (idempotent)

- Loading: skeletons, not spinners, for page content (`Skeleton`/`SkeletonGroup` in ui, grids through
  `features/photos/GridSkeleton.tsx` with the real grid's class). Spinners stay for the viewer and dialogs.

## Pitfalls

- jsdom has no WebGL: tests of the map mock `maplibre-gl` (see `map/MapPage.test.tsx`). The e2e fake serves a
  tile-less style at `/map-style.json`.
- After adding a dependency, pnpm may leave `node_modules/.bin/vitest` shims in packages pointing at an old
  store path ("Cannot find module …/vitest.mjs"): reinstall (`pnpm install --force`) rather than editing them.
- e2e: a new Immich endpoint the app calls must be added to `e2e/fake-immich/server.ts` (it logs
  "not implemented" and answers 404). The fake refuses guest requests that carry the owner API key and
  shared links created without `allowUpload: false`. The e2e BFF is on :3480, the fake on :2399.

- `/search/metadata` in v3.4 refuses the deprecated top-level `visibility`/`order` next to `filter`:
  put them in `filter.visibility` and `orderBy` (the mock BFF enforces it).
- Shared links: Immich's default is `allowUpload: true` and its responses include the link password;
  always create with `allowUpload: false` and never forward a raw link to a guest.
- The desktop app's built-in browser can't register service workers: test offline in Playwright's Chromium.
- `/memories?for=` takes a calendar date (`YYYY-MM-DD`), not a timestamp (400 otherwise).
- Smart search always returns its nearest neighbours (no score threshold): never re-sort or count its
  results as if they were matches; keep Immich's order. Adapter search results are cached 30s and dropped
  on any change made through the adapter.
- Immich is pinned to **v3.4.2** (`dev/immich/.env.example`, README). Check endpoints
  against that version's OpenAPI spec, not docs for `main`.
- The owner API key never reaches the browser: only the BFF owner zone holds it.
- Secrets live in `.env` (git-ignored). Never in code.
- Docker engine on this Mac: OrbStack.
- Seed: set dates/GPS with `PUT /assets` only after the metadataExtraction queue is idle,
  otherwise Immich's own extraction overwrites them. Albums no longer embed `assets` in
  v3: query assets via `/search/metadata` or `/timeline/bucket`.
- Node 26 runs `.ts` files directly (type stripping): no enums or parameter properties.
- Port 3000 is often taken on the owner's Mac (another project): dev BFF uses 3100, the
  image overlay maps 3300. Inside the image the BFF listens on 3000.
- typescript-eslint requires TypeScript < 6.1: don't bump to TS 7 yet.
- jsdom's `File` cannot be parsed by Node's `request.formData()` in MSW handlers: read multipart as text.
- MSW 3: `server.listen({ onUnhandledFrame })` (not `onUnhandledRequest`); configure the mock
  BFF through `bffHandlers({...})` options rather than stacking overrides.
- Front tests render the full router with `renderApp(url)` (src/test/render-app.tsx). The fake library
  (`LIBRARY` in src/test/server.ts) has two months; pass `library`/`onMutation` to `bffHandlers`.
- The web app consumes `@obscura/immich-adapter` through its build: after changing the adapter, run
  `pnpm --filter @obscura/immich-adapter build` (turbo does it for build/typecheck).
- Timeline buckets give UTC times + `localOffsetHours`; `getAsset` gives `localDateTime`. Both are
  mapped to local wall-clock `takenAt` — keep them consistent.
- In the viewer, close with `router.history.back()`, never `window.history` (memory history in tests).
- The adapter must not mutate SDK globals (`defaults`, `init`): pass options per call.
- `pnpm changeset init` hangs in non-interactive shells; the config is committed.
- `tokens.css` contrast is unit-tested (WCAG AA): changing a colour may fail `contrast.test.ts`.
- Elements rendered twice for responsive layouts (sidebar + mobile header/tab bar) are both in the
  jsdom DOM: scope queries (`within(list)`) or use `getAll…`.
- Vite 8 refuses a second dev server in the same project (command lock): reuse the running one.
- New workspace package? Add its package.json COPY line to `docker/Dockerfile`, or the image
  build fails on missing dependencies (CI `docker` job).
- Dialogs (`DialogContent`) are liquid glass (thick), like the search palette.
- Write only the standard `backdrop-filter`: Vite's CSS minifier adds the `-webkit-` prefix itself, and
  when both are written it keeps only the prefixed one, which Chrome/Arc ignore (no blur in builds).
- On a computer the navigation is a rail of icons (`app/AppShell.tsx`, names in right-side tooltips, import
  and sign-out at the bottom); no hiding or pinning. The UI is French
  unless English is chosen (`obscura.lang`); browser languages are ignored.
- Header buttons are 40px and translucent (`--fill-control`) like the search field, styled by `.actions button`
  in `PhotosPage.module.css`; icon buttons carry `data-icon-button`. Wrap several header buttons in
  `desktopGroup` (no box), never an inline span: it drops them to the text baseline.
- Spacing is checked by eye at pixel level. Every inset/gap on the 4px scale, from tokens only; anything
  opening from a trigger (menu, tooltip, card above a bar) is `--float-gap` / `floatGap` (12px) away.
  Measure with getBoundingClientRect before showing UI (see ADR 0009).
- Design direction (owner): Apple/macOS + Trade Republic. Black base, neutral Apple greys, white
  capsule primary button, monochrome (white) accent. Rejected: warm/amber (V1), system blue (V2).
- On phones the header is solid black behind its text and fades only below it: photos showing through read as a blur.
- iOS 26 Safari never paints fixed elements under its floating toolbar (no shadow or negative inset helps), but the
  page shows there: `DialogFullscreen` hides `#root` while it is open. Check screenshots down to the bottom edge.
- iOS Safari zooms the page when a text field under 16px gets focus, and the zoom stays: the page
  then looks wider than the screen and header buttons slide off. `base.css` forces 16px fields on
  touch screens and phone widths; keep it. Test iOS in the Simulator on `http://127.0.0.1` (Safari
  refuses Secure cookies on localhost), and use a new port to skip an old service worker.
