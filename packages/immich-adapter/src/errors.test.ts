import { describe, expect, it } from 'vitest';
import { ImmichError, toImmichError } from './errors.js';

describe('toImmichError', () => {
  it('returns ImmichError instances untouched', () => {
    const error = new ImmichError('boom', 500);
    expect(toImmichError(error)).toBe(error);
  });

  it('wraps unknown values', () => {
    expect(toImmichError('nope')).toMatchObject({
      message: 'Unknown error while calling Immich',
      status: null,
    });
  });

  it('is not unauthorized for other statuses', () => {
    expect(new ImmichError('x', 403).isUnauthorized).toBe(false);
  });
});
