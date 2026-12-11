# 10. Nested albums read from album names

Date: 2026-12-11 · Status: accepted

## Context

Immich albums are flat. The spec asks for nested albums (folder view, breadcrumb, "show all",
sub-album creation, cascading rename) without a database of our own and without changing Immich.

## Decision

- **The name is the tree.** `/` in an album name is a folder separator: "Voyages/Japon/Tokyo" is Tokyo
  inside Japon inside Voyages. Folders without an album of their own are virtual nodes. Nothing is
  stored outside Immich, so other Immich clients keep working and see readable names.
- **Loose matching**, in the pure package `@obscura/album-tree`: spaces around segments and repeated
  spaces are ignored, `//` makes no empty folder, case does not split a folder; a folder typed several
  ways shows its most capitalised spelling.
- **A folder always shows everything below it** (owner's choice: no "show all" toggle): it merges its albums through `POST /search/metadata` with
  `filter.albumIds.any` (each asset once), not time buckets (one album per call, duplicates). Fine for
  albums; the library itself stays on buckets.
- **Rename** computes a plan first (`planRename`: every album under the folder, and conflicts with
  albums outside it), shows it as a preview, then sends one `PATCH /albums/:id` per album. Immich has
  no transaction: a failure part way is reported with how many were renamed.

## Consequences

- Albums created elsewhere with `/` in their name appear nested; that is the point.
- An empty folder cannot exist on its own (it needs an album); creating a sub-album is creating an
  album with the longer name.
