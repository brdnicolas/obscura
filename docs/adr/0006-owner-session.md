# 6. Stateless owner session in a signed cookie

Date: 2026-12-10 · Status: accepted

## Context

There is exactly one owner. The session only needs to prove "the owner typed the password".

## Decision

- The password is checked against `OWNER_PASSWORD_HASH` (argon2id, `@node-rs/argon2`).
  `pnpm hash-password` prints it base64-encoded, so env files need no `$` escaping; raw PHC
  strings are accepted too.
- On success the BFF sets `obscura_session`: the expiry timestamp signed with HMAC
  (`SESSION_SECRET`), `HttpOnly`, `SameSite=Strict`, `Secure` (except plain HTTP on non-localhost
  hosts, where browsers would drop it), 30 days by default.
- Login attempts are limited to 10 per IP per 15 minutes (in memory).

## Consequences

No session store. Logging out clears the cookie; rotating `SESSION_SECRET` invalidates every
session. `SameSite=Strict` is the CSRF protection. The in-memory limiter resets on restart and
assumes a single instance, which matches the deployment.
