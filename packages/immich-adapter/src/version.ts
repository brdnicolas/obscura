import type { ServerVersion } from './types.js';

/** The Immich release this version of Obscura is developed and tested against. */
export const SUPPORTED_IMMICH_VERSION: ServerVersion = { major: 3, minor: 4, patch: 2 };

export function formatVersion({ major, minor, patch }: ServerVersion): string {
  return `${major}.${minor}.${patch}`;
}

export function isSupportedVersion(version: ServerVersion): boolean {
  return formatVersion(version) === formatVersion(SUPPORTED_IMMICH_VERSION);
}
