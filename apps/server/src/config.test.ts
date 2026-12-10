import { describe, expect, it } from 'vitest';
import { loadConfig } from './config.js';

const hash = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2g';
const env = {
  IMMICH_URL: 'http://immich-server:2283/',
  IMMICH_API_KEY: 'key',
  OWNER_PASSWORD_HASH: hash,
  SESSION_SECRET: 's'.repeat(32),
  PUBLIC_URL: 'https://photos.example.com/some/path',
};

describe('loadConfig', () => {
  it('parses and normalises the environment', () => {
    expect(loadConfig(env)).toMatchObject({
      immichUrl: 'http://immich-server:2283',
      publicUrl: 'https://photos.example.com',
      port: 3000,
      trustProxy: false,
      sessionTtlSeconds: 30 * 86_400,
      secureCookies: true,
      staticDir: undefined,
    });
  });

  it('accepts base64-encoded hashes', () => {
    const encoded = Buffer.from(hash).toString('base64');
    expect(loadConfig({ ...env, OWNER_PASSWORD_HASH: encoded }).ownerPasswordHash).toBe(hash);
  });

  it('disables Secure cookies only for plain HTTP outside localhost', () => {
    expect(loadConfig({ ...env, PUBLIC_URL: 'http://localhost:5173' }).secureCookies).toBe(true);
    expect(loadConfig({ ...env, PUBLIC_URL: 'http://nas.tailnet.ts.net:3000' }).secureCookies).toBe(false);
  });

  it('reports every invalid variable', () => {
    expect(() => loadConfig({ ...env, OWNER_PASSWORD_HASH: 'plain', SESSION_SECRET: 'short' })).toThrow(
      /OWNER_PASSWORD_HASH[\s\S]*SESSION_SECRET|SESSION_SECRET[\s\S]*OWNER_PASSWORD_HASH/,
    );
  });
});
