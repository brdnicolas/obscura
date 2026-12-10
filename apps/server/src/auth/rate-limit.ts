/** In-memory fixed-window limiter, enough for a single-instance BFF. */
export function createRateLimiter({ max, windowMs }: { max: number; windowMs: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return {
    /** Records an attempt; returns seconds to wait if the key is over the limit. */
    hit(key: string, now = Date.now()): { allowed: true } | { allowed: false; retryAfter: number } {
      const entry = hits.get(key);
      if (!entry || entry.resetAt <= now) {
        hits.set(key, { count: 1, resetAt: now + windowMs });
        return { allowed: true };
      }
      entry.count += 1;
      if (entry.count > max) return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
      return { allowed: true };
    },

    reset(key: string): void {
      hits.delete(key);
    },
  };
}

export type RateLimiter = ReturnType<typeof createRateLimiter>;
