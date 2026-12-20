# 14. Photo map with MapLibre, rotation through Immich edits

Date: 2026-12-20 · Status: accepted

## Context

The owner asked for a map of the photos, duplicate sorting, rotation and face fixes. Immich 3.4.2
already stores all of it: GPS markers (`/map/markers`), duplicate groups (`/duplicates`), faces
(`/faces`) and non-destructive edits (`/assets/:id/edits`).

## Decision

- **Map**: `maplibre-gl` (the engine Immich's own web app uses), loaded only by the lazy `/map`
  route. The style is the one Immich's server config names (`mapDarkStyleUrl`, by default
  `tiles.immich.cloud`): the browser fetches tiles from there, like Immich's own map. Only map
  tiles leave the network; photos and coordinates go through the BFF as before. Markers are
  clustered by MapLibre (GeoJSON source, `cluster: true`); a cluster opens its photos in a panel.
- **Rotation**: `PUT /assets/:id/edits` with one `rotate` edit whose angle accumulates (0/90/180/270;
  other edits are kept, an angle of 0 removes the edits). Immich regenerates the thumbnails in the
  background; the front polls `getAsset` until the thumbhash changes, and thumbnail URLs carry
  `edited=true&c=<thumbhash>` so the new image is fetched and the PWA cache cannot serve the old one.
  Originals are never rewritten.
- **Faces**: reassign with `PUT /faces/:personId`, remove with `DELETE /faces/:id` (`force: false`, a
  soft delete Immich's next recognition run respects).
- **Duplicates**: `POST /duplicates/resolve` (kept ones stay, the others go to the trash, never a
  hard delete) or `DELETE /duplicates/:id` (not duplicates).

## Consequences

- A self-hosted instance whose server config points to another tile server works unchanged; an
  instance with no internet shows the map's empty background.
- The guest whitelist forwards `edited` and `c` on thumbnails, nothing else new.
