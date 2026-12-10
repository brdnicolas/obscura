import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { clientIp } from './client-ip.js';

const app = (trust: boolean) => new Hono().get('/', (c) => c.text(clientIp(c, trust)));

describe('clientIp', () => {
  it('uses X-Forwarded-For only behind a trusted proxy', async () => {
    const headers = { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' };
    expect(await (await app(true).request('/', { headers })).text()).toBe('203.0.113.7');
    expect(await (await app(false).request('/', { headers })).text()).toBe('unknown');
    expect(await (await app(true).request('/')).text()).toBe('unknown');
  });
});
