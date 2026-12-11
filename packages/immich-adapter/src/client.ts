import {
  AssetOrder,
  AssetVisibility,
  createAlbum,
  deleteAlbum,
  deleteAssets,
  getAllAlbums,
  getAssetInfo,
  getServerVersion,
  getTimeBucket,
  getTimeBuckets,
  searchAssets,
  updateAlbumInfo,
  updateAssets,
} from '@immich/sdk';
import { toImmichError } from './errors.js';
import { toAlbum, toAssetDetails, toTimelineAsset, toTimelineAssets } from './mappers.js';
import type {
  Album,
  AssetDetails,
  ServerVersion,
  ThumbnailSize,
  TimelineAsset,
  TimelineFilter,
  TimelineMonth,
} from './types.js';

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

  /** Every asset in any of the albums, newest first, each once. Pages through search by cursor. */
  async function albumsAssets(albumIds: string[]): Promise<TimelineAsset[]> {
    if (albumIds.length === 0) return [];
    const assets: TimelineAsset[] = [];
    let cursor: string | undefined;
    do {
      const page = await call(() =>
        searchAssets(
          {
            metadataSearchDto: {
              // v3.2+ filter syntax: the old top-level visibility/order fields are refused with it.
              filter: { albumIds: { any: albumIds }, visibility: { eq: AssetVisibility.Timeline } },
              orderBy: { direction: AssetOrder.Desc },
              size: 1000,
              withExif: true,
              ...(cursor ? { cursor } : {}),
            },
          },
          requestOpts(),
        ),
      );
      assets.push(...page.assets.items.map(toTimelineAsset));
      cursor = page.assets.nextCursor ?? undefined;
    } while (cursor);
    // Immich orders by its UTC date; the grid groups by local wall-clock time.
    return assets.sort((a, b) => b.takenAt.localeCompare(a.takenAt));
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

    async createAlbum(name: string): Promise<Album> {
      return toAlbum(await call(() => createAlbum({ createAlbumDto: { albumName: name } }, requestOpts())));
    },

    /** Deletes the album only: its photos stay in the library. */
    async deleteAlbum(id: string): Promise<void> {
      await call(() => deleteAlbum({ id }, requestOpts()));
    },

    async renameAlbum(id: string, name: string): Promise<Album> {
      return toAlbum(
        await call(() => updateAlbumInfo({ id, updateAlbumDto: { albumName: name } }, requestOpts())),
      );
    },

    /** Months that hold at least one asset, newest first. */
    async listTimelineMonths(filter: TimelineFilter = {}): Promise<TimelineMonth[]> {
      if (filter.albumIds) return monthsOf(await albumsAssets(filter.albumIds));
      const buckets = await call(() => getTimeBuckets(timelineQuery(filter), requestOpts()));
      return buckets.map((b) => ({ month: b.timeBucket.slice(0, 10), count: b.count }));
    },

    /** Assets of one month (`YYYY-MM-01`), newest first. */
    async getTimelineMonth(month: string, filter: TimelineFilter = {}): Promise<TimelineAsset[]> {
      if (filter.albumIds) {
        const prefix = month.slice(0, 7);
        return (await albumsAssets(filter.albumIds)).filter((a) => a.takenAt.startsWith(prefix));
      }
      const bucket = await call(() =>
        getTimeBucket({ ...timelineQuery(filter), timeBucket: month }, requestOpts()),
      );
      return toTimelineAssets(bucket);
    },

    async getAsset(id: string): Promise<AssetDetails> {
      return toAssetDetails(await call(() => getAssetInfo({ id }, requestOpts())));
    },

    async setFavorite(ids: string[], isFavorite: boolean): Promise<void> {
      await call(() => updateAssets({ assetBulkUpdateDto: { ids, isFavorite } }, requestOpts()));
    },

    /** Moves assets to Immich's trash (recoverable for 30 days), never a hard delete. */
    async trashAssets(ids: string[]): Promise<void> {
      await call(() => deleteAssets({ assetBulkDeleteDto: { ids, force: false } }, requestOpts()));
    },

    /** URL of an asset image, served through the same base URL (the BFF proxy in the browser). */
    assetThumbnailUrl(assetId: string, size: ThumbnailSize = 'thumbnail'): string {
      return `${baseUrl}/assets/${encodeURIComponent(assetId)}/thumbnail?size=${size}`;
    },

    /** Face thumbnail of a recognised person. */
    personThumbnailUrl(personId: string): string {
      return `${baseUrl}/people/${encodeURIComponent(personId)}/thumbnail`;
    },

    /** The untouched original file, for download. */
    assetOriginalUrl(assetId: string): string {
      return `${baseUrl}/assets/${encodeURIComponent(assetId)}/original`;
    },

    /** Transcoded, streamable video (range requests pass through the BFF). */
    assetVideoUrl(assetId: string): string {
      return `${baseUrl}/assets/${encodeURIComponent(assetId)}/video/playback`;
    },
  };
}

function monthsOf(assets: TimelineAsset[]): TimelineMonth[] {
  const counts = new Map<string, number>();
  for (const asset of assets) {
    const month = `${asset.takenAt.slice(0, 7)}-01`;
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  return [...counts].map(([month, count]) => ({ month, count }));
}

function timelineQuery(filter: TimelineFilter) {
  return {
    visibility: AssetVisibility.Timeline,
    order: AssetOrder.Desc,
    ...(filter.isFavorite !== undefined ? { isFavorite: filter.isFavorite } : {}),
    ...(filter.albumId ? { albumId: filter.albumId } : {}),
    ...(filter.personId ? { personId: filter.personId } : {}),
  };
}

export type ImmichClient = ReturnType<typeof createImmichClient>;
