import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { createRateLimiter } from './auth/rate-limit.js';
import { createSessions } from './auth/session.js';
import type { Config } from './config.js';
import { authRoutes } from './routes/auth.js';
import { guestRoutes } from './routes/guest.js';
import { ownerProxy } from './routes/owner-proxy.js';

export interface AppDeps {
  config: Config;
  verifyPassword: (password: string) => Promise<boolean>;
  /** Transport to Immich; injected in tests. */
  fetch?: typeof fetch;
}

export function createApp({ config, verifyPassword, fetch = globalThis.fetch }: AppDeps) {
  const sessions = createSessions(config);
  const limiter = createRateLimiter({ max: 10, windowMs: 15 * 60_000 });
  // Guests get their own budget: a guest guessing a link password never locks the owner out.
  const guestLimiter = createRateLimiter({ max: 10, windowMs: 15 * 60_000 });

  const app = new Hono();
  app.use(secureHeaders({ crossOriginResourcePolicy: 'same-origin' }));

  app.get('/healthz', (c) => c.json({ ok: true }));
  app.route('/auth', authRoutes({ sessions, limiter, verifyPassword, trustProxy: config.trustProxy }));

  // Owner zone: session required, the BFF adds the API key.
  app.use('/api/*', sessions.require());
  app.all('/api/*', ownerProxy({ immichUrl: config.immichUrl, apiKey: config.immichApiKey, fetch }));

  // Guest zone: no session, never the API key; the page /s/:key is the SPA below.
  app.route(
    '/guest-api',
    guestRoutes({
      immichUrl: config.immichUrl,
      fetch,
      limiter: guestLimiter,
      trustProxy: config.trustProxy,
      secureCookies: config.secureCookies,
    }),
  );

  if (config.staticDir) {
    const root = config.staticDir;
    app.use('*', serveStatic({ root }));
    // SPA fallback: unknown GET routes render the app shell.
    app.get('*', serveStatic({ root, path: 'index.html' }));
  }

  app.notFound((c) => c.json({ message: 'Not found' }, 404));
  return app;
}
