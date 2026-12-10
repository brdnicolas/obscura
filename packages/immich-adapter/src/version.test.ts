import { describe, expect, it } from 'vitest';
import { SUPPORTED_IMMICH_VERSION, formatVersion, isSupportedVersion } from './version.js';

describe('version', () => {
  it('formats versions', () => {
    expect(formatVersion({ major: 3, minor: 4, patch: 2 })).toBe('3.4.2');
  });

  it('accepts only the pinned Immich release', () => {
    expect(isSupportedVersion(SUPPORTED_IMMICH_VERSION)).toBe(true);
    expect(isSupportedVersion({ major: 3, minor: 5, patch: 0 })).toBe(false);
  });
});
