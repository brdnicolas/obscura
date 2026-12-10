import { getAllAlbums, getServerVersion } from '@immich/sdk';
import { toImmichError } from './errors.js';
import { toAlbum } from './mappers.js';
import type { Album, ServerVersion, ThumbnailSize } from './types.js';

export interface ImmichClientOptions {
  /**
   * Base URL of the Immich API, including `/api`.
   * Server side: `http://immich-server:2283/api`. Browser side: the BFF proxy, `/api`.
   */
  baseUrl: string;
  /** Server side only. The browser never holds a key: the BFF adds it. */
  apiKey?: string;
  /** Injected for tests or custom transports. Defaults to the global fetch. */
  fetch?: typeof fetch;
}

/**
 * Creates a client bound to one Immich endpoint. Options are passed on every call instead of
 * mutating the SDK's global defaults, so several clients can coexist (owner, guest, tests).
 */
export function createImmichClient(options: ImmichClientOptions) {
  const baseUrl = options.baseUrl.replace(/\/+$/, '');
  const requestOpts = () => ({
    baseUrl,
    ...(options.fetch ? { fetch: options.fetch } : {}),
    headers: options.apiKey ? { 'x-api-key': options.apiKey } : {},
  });

  async function call<T>(request: () => Promise<T>): Promise<T> {
    try {
      return await request();
    } catch (error) {
      throw toImmichError(error);
    }
  }

  return {
    baseUrl,

    async getServerVersion(): Promise<ServerVersion> {
      const { major, minor, patch } = await call(() => getServerVersion(requestOpts()));
      return { major, minor, patch };
    },

    async listAlbums(): Promise<Album[]> {
      const albums = await call(() => getAllAlbums({}, requestOpts()));
      return albums.map(toAlbum);
    },

    /** URL of an asset image, served through the same base URL (the BFF proxy in the browser). */
    assetThumbnailUrl(assetId: string, size: ThumbnailSize = 'thumbnail'): string {
      return `${baseUrl}/assets/${encodeURIComponent(assetId)}/thumbnail?size=${size}`;
    },
  };
}

export type ImmichClient = ReturnType<typeof createImmichClient>;
