import { Hono } from 'hono';
import { z } from 'zod';
import type { RateLimiter } from '../auth/rate-limit.js';
import type { Sessions } from '../auth/session.js';
import { clientIp } from '../client-ip.js';

const loginBody = z.object({ password: z.string().min(1).max(1024) });

export interface AuthRoutesDeps {
  sessions: Sessions;
  limiter: RateLimiter;
  verifyPassword: (password: string) => Promise<boolean>;
  trustProxy: boolean;
}

export function authRoutes({ sessions, limiter, verifyPassword, trustProxy }: AuthRoutesDeps) {
  return new Hono()
    .get('/session', async (c) => c.json({ authenticated: await sessions.isValid(c) }))
    .post('/login', async (c) => {
      const ip = clientIp(c, trustProxy);
      const limit = limiter.hit(ip);
      if (!limit.allowed) {
        c.header('Retry-After', String(limit.retryAfter));
        return c.json({ message: 'Too many attempts' }, 429);
      }
      const body = loginBody.safeParse(await c.req.json().catch(() => null));
      if (!body.success) return c.json({ message: 'Invalid request' }, 400);
      if (!(await verifyPassword(body.data.password))) return c.json({ message: 'Invalid password' }, 401);
      limiter.reset(ip);
      await sessions.open(c);
      return c.json({ authenticated: true });
    })
    .post('/logout', (c) => {
      sessions.close(c);
      return c.json({ authenticated: false });
    });
}
