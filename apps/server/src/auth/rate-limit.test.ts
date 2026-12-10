import { describe, expect, it } from 'vitest';
import { createRateLimiter } from './rate-limit.js';

describe('createRateLimiter', () => {
  it('blocks after max hits and resets after the window', () => {
    const limiter = createRateLimiter({ max: 2, windowMs: 1000 });
    expect(limiter.hit('ip', 0).allowed).toBe(true);
    expect(limiter.hit('ip', 10).allowed).toBe(true);
    expect(limiter.hit('ip', 20)).toEqual({ allowed: false, retryAfter: 1 });
    expect(limiter.hit('other', 20).allowed).toBe(true);
    expect(limiter.hit('ip', 1000).allowed).toBe(true);
  });

  it('can be reset after a success', () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 1000 });
    limiter.hit('ip', 0);
    limiter.reset('ip');
    expect(limiter.hit('ip', 1).allowed).toBe(true);
  });
});
