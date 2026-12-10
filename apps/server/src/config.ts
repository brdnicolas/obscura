import { z } from 'zod';

const decodeHash = (value: string) =>
  value.startsWith('$argon2') ? value : Buffer.from(value, 'base64').toString('utf8');

const schema = z.object({
  IMMICH_URL: z.url().transform((url) => url.replace(/\/+$/, '')),
  IMMICH_API_KEY: z.string().min(1),
  /** argon2 PHC string, raw or base64-encoded (base64 avoids `$` escaping in env files). */
  OWNER_PASSWORD_HASH: z
    .string()
    .min(1)
    .transform(decodeHash)
    .refine((hash) => hash.startsWith('$argon2'), 'must be an argon2 hash (run `pnpm hash-password`)'),
  SESSION_SECRET: z.string().min(32, 'must be at least 32 characters'),
  PUBLIC_URL: z.url(),
  PORT: z.coerce.number().int().positive().default(3000),
  /** Directory of the built front. Unset in development, where Vite serves it. */
  STATIC_DIR: z.string().optional(),
  /** Use X-Forwarded-For for client IPs. Only behind a trusted reverse proxy. */
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  SESSION_TTL_DAYS: z.coerce.number().positive().default(30),
});

export interface Config {
  immichUrl: string;
  immichApiKey: string;
  ownerPasswordHash: string;
  sessionSecret: string;
  publicUrl: string;
  port: number;
  staticDir: string | undefined;
  trustProxy: boolean;
  sessionTtlSeconds: number;
  /** Secure cookies require HTTPS, except on localhost where browsers allow them over HTTP. */
  secureCookies: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid configuration (see .env.example):\n${issues}`);
  }
  const e = parsed.data;
  const publicUrl = new URL(e.PUBLIC_URL);
  return {
    immichUrl: e.IMMICH_URL,
    immichApiKey: e.IMMICH_API_KEY,
    ownerPasswordHash: e.OWNER_PASSWORD_HASH,
    sessionSecret: e.SESSION_SECRET,
    publicUrl: publicUrl.origin,
    port: e.PORT,
    staticDir: e.STATIC_DIR,
    trustProxy: e.TRUST_PROXY,
    sessionTtlSeconds: Math.round(e.SESSION_TTL_DAYS * 86_400),
    secureCookies: publicUrl.protocol === 'https:' || publicUrl.hostname === 'localhost',
  };
}
