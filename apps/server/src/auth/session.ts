import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import type { Config } from '../config.js';

export const SESSION_COOKIE = 'obscura_session';

/**
 * Stateless owner session: an HMAC-signed cookie holding its expiry (ADR 0006).
 * There is a single owner, so there is nothing else to store.
 */
export function createSessions(config: Config) {
  const cookieOptions = {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: 'Strict',
    path: '/',
  } as const;

  async function isValid(c: Context): Promise<boolean> {
    const value = await getSignedCookie(c, config.sessionSecret, SESSION_COOKIE);
    if (!value) return false;
    const expiresAt = Number(value);
    return Number.isFinite(expiresAt) && expiresAt > Date.now();
  }

  return {
    isValid,

    async open(c: Context): Promise<void> {
      const expiresAt = Date.now() + config.sessionTtlSeconds * 1000;
      await setSignedCookie(c, SESSION_COOKIE, String(expiresAt), config.sessionSecret, {
        ...cookieOptions,
        maxAge: config.sessionTtlSeconds,
      });
    },

    close(c: Context): void {
      deleteCookie(c, SESSION_COOKIE, cookieOptions);
    },

    require(): MiddlewareHandler {
      return async (c, next) => {
        if (!(await isValid(c))) return c.json({ message: 'Unauthorized' }, 401);
        await next();
      };
    },
  };
}

export type Sessions = ReturnType<typeof createSessions>;
