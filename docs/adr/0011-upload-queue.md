# 11. Uploads: a client-side queue straight through the owner proxy

Date: 2026-12-11 · Status: accepted

## Context

Milestone 6 asks for drag and drop, three files in flight, progress, resume, duplicates detected
by checksum and a target album. Immich v3.4.2 takes one file per `POST /assets` (multipart) and
offers `POST /assets/bulk-upload-check` to ask, from a SHA-1, whether it already has a file.

## Decision

- The browser sends files itself, through the existing owner proxy (`/api/assets`), which already
  streams request bodies. No upload endpoint of our own, no temporary files on the BFF.
- `features/upload/queue.ts` is a framework-free queue, observed with `useSyncExternalStore`:
  hash (SHA-1 with WebCrypto) → bulk-upload-check → send → add to the album. Three at a time.
  Network errors and 5xx are retried twice (1 s, 2 s), then the file waits for a manual retry.
- Sending uses XMLHttpRequest: fetch gives no upload progress. Overall progress counts bytes.
- Duplicates are not sent. A duplicate already in the library still goes into the target album;
  one in the trash is only reported.
- Files over 512 MB are sent without the check (hashing would load them whole); Immich still
  answers `duplicate` itself when the checksum matches.
- "Resume" means retrying a failed file from the start. Immich v3.4 has no resumable uploads; a
  closed tab loses the queue (a `beforeunload` warning asks first).
- On an album's page (`/albums?path=…`), imports go into that album.

## Consequences

- No new server code, and the API key still never reaches the browser.
- Large videos restart from zero after a network cut. Revisit if Immich adds resumable uploads.
