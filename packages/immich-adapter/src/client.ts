import {
  AssetOrder,
  AssetTypeEnum,
  AssetVisibility,
  createAlbum,
  deleteAlbum,
  deleteAssets,
  createFace,
  createPerson,
  deleteDuplicate,
  deleteFace,
  editAsset,
  getAssetDuplicates,
  getAssetEdits,
  getFaces,
  getMapMarkers,
  reassignFacesById,
  removeAssetEdits,
  resolveDuplicates,
  AssetEditAction,
  downloadArchive,
  getDownloadInfo,
  removeAssetFromAlbum,
  mergePeople,
  emptyTrash,
  getServerConfig,
  restoreAssets,
  restoreTrash,
  getAllAlbums,
  addAssetsToAlbum,
  checkBulkUpload,
  createSharedLink,
  getAllSharedLinks,
  removeSharedLink,
  SharedLinkType,
  getAllPeople,
  getAllTags,
  getAssetInfo,
  getSearchSuggestions,
  getServerVersion,
  getTimeBucket,
  getTimeBuckets,
  searchAssets,
  searchMemories,
  searchSmart,
  SearchSuggestionType,
  updateAlbumInfo,
  updateAssets,
  searchPlaces,
  updateMemory,
  updatePeople,
  updatePerson,
  type SearchFilter,
} from '@immich/sdk';
import { toImmichError } from './errors.js';
import { toAlbum, toAssetDetails, toTimelineAsset, toTimelineAssets } from './mappers.js';
import type {
  Album,
  AssetDetails,
  DuplicateGroup,
  Face,
  MapMarker,
  Memory,
  Person,
  PersonRef,
  Place,
  SearchField,
  ServerVersion,
  Tag,
  ThumbnailSize,
  TimelineAsset,
  TimelineFilter,
  TimelineMonth,
  NewSharedLink,
  SharedLink,
  UploadCheck,
  UploadResult,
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
  /** Clock, injectable for tests. */
  now?: () => number;
  /**
   * Language of natural-language searches ("fr"). Multilingual CLIP models use it; English-only
   * ones ignore it.
   */
  language?: () => string;
}

/** A text search shows this many of the most relevant photos. */
const SMART_RESULTS = 100;
/** How long one search result serves the grid's list and month requests. */
const SEARCH_CACHE_MS = 30_000;

/**
 * Creates a client bound to one Immich endpoint. Options are passed on every call instead of
 * mutating the SDK's global defaults, so several clients can coexist (owner, guest, tests).
 */
const SUGGESTION: Record<SearchField, SearchSuggestionType> = {
  country: SearchSuggestionType.Country,
  state: SearchSuggestionType.State,
  city: SearchSuggestionType.City,
  make: SearchSuggestionType.CameraMake,
  model: SearchSuggestionType.CameraModel,
  lensModel: SearchSuggestionType.CameraLensModel,
};

export function createImmichClient(options: ImmichClientOptions) {
  const baseUrl = options.baseUrl.replace(/\/+$/, '');
  const now = options.now ?? Date.now;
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

  /** Search-filter terms for a timeline filter (v3.2+ syntax: no deprecated top-level fields). */
  function searchFilter(filter: TimelineFilter): SearchFilter {
    return {
      visibility: { eq: AssetVisibility.Timeline },
      ...(filter.albumIds?.length ? { albumIds: { any: filter.albumIds } } : {}),
      ...(filter.personIds?.length ? { personIds: { all: filter.personIds } } : {}),
      ...(filter.personId ? { personIds: { all: [filter.personId] } } : {}),
      ...(filter.city ? { city: { eq: filter.city } } : {}),
      ...(filter.state ? { state: { eq: filter.state } } : {}),
      ...(filter.country ? { country: { eq: filter.country } } : {}),
      ...(filter.make ? { make: { eq: filter.make } } : {}),
      ...(filter.model ? { model: { eq: filter.model } } : {}),
      ...(filter.lensModel ? { lensModel: { eq: filter.lensModel } } : {}),
      ...(filter.tagIds?.length ? { tagIds: { all: filter.tagIds } } : {}),
      ...(filter.takenAfter || filter.takenBefore
        ? {
            takenAt: {
              ...(filter.takenAfter ? { gte: filter.takenAfter } : {}),
              ...(filter.takenBefore ? { lt: filter.takenBefore } : {}),
            },
          }
        : {}),
      ...(filter.isMotion ? { isMotion: { eq: true } } : {}),
      ...(filter.text ? { ocr: { matches: filter.text } } : {}),
      ...(filter.fileName ? { originalFileName: { like: `%${filter.fileName}%` } } : {}),
      ...(filter.kind
        ? { type: { eq: filter.kind === 'video' ? AssetTypeEnum.Video : AssetTypeEnum.Image } }
        : {}),
      ...(filter.isFavorite !== undefined ? { isFavorite: { eq: filter.isFavorite } } : {}),
    };
  }

  /** Filters the timeline buckets cannot answer: read through search instead. */
  function needsSearch(filter: TimelineFilter): boolean {
    // Favourite, album and person are bucket parameters; anything else needs search.
    const bucketFields = new Set(['isFavorite', 'isTrashed', 'albumId', 'personId']);
    return Object.entries(filter).some(([key, value]) => !bucketFields.has(key) && value !== undefined);
  }

  /**
   * Every matching asset, newest first; for a text query, the most relevant ones, best first (CLIP
   * always returns its nearest neighbours, so relevance is the only meaningful order).
   */
  async function searchedAssets(filter: TimelineFilter): Promise<TimelineAsset[]> {
    if (filter.albumIds && filter.albumIds.length === 0) return [];
    const assets: TimelineAsset[] = [];
    const query = filter.query;
    if (query) {
      const page = await call(() =>
        searchSmart(
          {
            smartSearchDto: {
              query,
              ...(options.language ? { language: options.language() } : {}),
              filter: searchFilter(filter),
              size: SMART_RESULTS,
              withExif: true,
            },
          },
          requestOpts(),
        ),
      );
      assets.push(...page.assets.items.map(toTimelineAsset));
    } else {
      let cursor: string | undefined;
      do {
        const page = await call(() =>
          searchAssets(
            {
              metadataSearchDto: {
                filter: searchFilter(filter),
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
    }
    return query ? assets : byDate(assets);
  }

  /** A change to assets, albums or people: cached searches may be stale, drop them. */
  async function change<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await call(run);
    } finally {
      recent.clear();
    }
  }

  // The grid asks for the list, then each month: one search serves them all for a short while.
  const recent = new Map<string, { at: number; assets: Promise<TimelineAsset[]> }>();
  function cachedSearch(filter: TimelineFilter): Promise<TimelineAsset[]> {
    const key = JSON.stringify(filter);
    const hit = recent.get(key);
    if (hit && now() - hit.at < SEARCH_CACHE_MS) return hit.assets;
    const assets = searchedAssets(filter);
    assets.catch(() => recent.delete(key));
    recent.set(key, { at: now(), assets });
    return assets;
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
      return toAlbum(await change(() => createAlbum({ createAlbumDto: { albumName: name } }, requestOpts())));
    },

    /** Deletes the album only: its photos stay in the library. */
    async deleteAlbum(id: string): Promise<void> {
      await change(() => deleteAlbum({ id }, requestOpts()));
    },

    /** Cities that appear in the library, for the place filter. */
    async listCities(): Promise<string[]> {
      return this.listValues('city');
    },

    /** Every value Immich knows for a field (places, cameras, lenses), sorted. */
    async listValues(field: SearchField): Promise<string[]> {
      const values = await call(() => getSearchSuggestions({ $type: SUGGESTION[field] }, requestOpts()));
      return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    },

    async listTags(): Promise<Tag[]> {
      const tags = await call(() => getAllTags(requestOpts()));
      return tags
        .map((t) => ({ id: t.id, name: t.value || t.name }))
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    },

    /**
     * Search results as one list: by relevance for a text query (the best match first), newest first
     * otherwise.
     */
    async findAssets(filter: TimelineFilter): Promise<TimelineAsset[]> {
      return cachedSearch(filter);
    },

    async listPeople(): Promise<Person[]> {
      const { people } = await call(() => getAllPeople({ size: 1000, withHidden: false }, requestOpts()));
      return people.map((p) => ({ id: p.id, name: p.name, isFavorite: p.isFavorite ?? false }));
    },

    async renamePerson(id: string, name: string): Promise<Person> {
      const p = await change(() => updatePerson({ id, personUpdateDto: { name } }, requestOpts()));
      return { id: p.id, name: p.name, isFavorite: p.isFavorite ?? false };
    },

    /** Folds other people into one: their faces become `into`'s, who keeps its name if it has one. */
    async mergePeople(into: string, others: string[]): Promise<void> {
      await change(() => mergePeople({ mergePersonDto: { ids: [into, ...others] } }, requestOpts()));
    },

    /**
     * Hides people from People and from search suggestions, for good: Immich keeps their faces on
     * them. Deleting them instead (`DELETE /people`) only detaches the faces, and the next import
     * with a face in it groups the detached ones again: the same people come back.
     */
    async hidePeople(ids: string[]): Promise<void> {
      const results = await change(() =>
        updatePeople(
          { peopleUpdateDto: { people: ids.map((id) => ({ id, isHidden: true })) } },
          requestOpts(),
        ),
      );
      const failed = results.filter((r) => !r.success).length;
      if (failed > 0) throw new Error(`Immich could not hide ${failed} of ${ids.length} people`);
    },

    /** Today's "this day N years ago" memories, oldest year first. */
    async listMemories(): Promise<Memory[]> {
      const memories = await call(() =>
        // `for` is a calendar date (YYYY-MM-DD, local), not a timestamp: Immich refuses one.
        searchMemories({ $for: localDate(new Date(now())) }, requestOpts()),
      );
      return memories
        .flatMap(({ id, data, assets, seenAt }) =>
          assets.length > 0 && data.year !== undefined
            ? [{ id, year: data.year, assets: assets.map(toTimelineAsset), seen: Boolean(seenAt) }]
            : [],
        )
        .sort((a, b) => a.year - b.year);
    },

    async markMemorySeen(id: string): Promise<void> {
      await call(() =>
        updateMemory({ id, memoryUpdateDto: { seenAt: new Date(now()).toISOString() } }, requestOpts()),
      );
    },

    async renameAlbum(id: string, name: string): Promise<Album> {
      return toAlbum(
        await change(() => updateAlbumInfo({ id, updateAlbumDto: { albumName: name } }, requestOpts())),
      );
    },

    /** Months that hold at least one asset, newest first. */
    async listTimelineMonths(filter: TimelineFilter = {}): Promise<TimelineMonth[]> {
      if (needsSearch(filter)) return monthsOf(byDate(await cachedSearch(filter)));
      const buckets = await call(() => getTimeBuckets(timelineQuery(filter), requestOpts()));
      return buckets.map((b) => ({ month: b.timeBucket.slice(0, 10), count: b.count }));
    },

    /** Assets of one month (`YYYY-MM-01`), newest first. */
    async getTimelineMonth(month: string, filter: TimelineFilter = {}): Promise<TimelineAsset[]> {
      if (needsSearch(filter)) {
        const prefix = month.slice(0, 7);
        return byDate(await cachedSearch(filter)).filter((a) => a.takenAt.startsWith(prefix));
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
      await change(() => updateAssets({ assetBulkUpdateDto: { ids, isFavorite } }, requestOpts()));
    },

    /**
     * Changes when photos were taken: all to one moment (`to`, ISO 8601 with its offset, e.g.
     * `2024-04-12T10:42:00+02:00`), or each one shifted by the same number of minutes, which keeps
     * their order.
     */
    async setDate(ids: string[], when: { to: string } | { shiftMinutes: number }): Promise<void> {
      if (ids.length === 0) return;
      const dto =
        'to' in when ? { ids, dateTimeOriginal: when.to } : { ids, dateTimeRelative: when.shiftMinutes };
      await change(() => updateAssets({ assetBulkUpdateDto: dto }, requestOpts()));
    },

    /** Towns whose name starts like `name`, nearest match first (Immich's order). */
    async searchPlaces(name: string): Promise<Place[]> {
      const query = name.trim();
      if (!query) return [];
      const found = await call(() => searchPlaces({ name: query }, requestOpts()));
      return found.map((p) => ({
        name: p.name,
        area:
          [p.admin1name, p.admin2name].filter((v): v is string => Boolean(v) && v !== p.name).join(', ') ||
          null,
        latitude: p.latitude,
        longitude: p.longitude,
      }));
    },

    /** Places photos at one spot; Immich then names the town, region and country itself. */
    async setLocation(ids: string[], at: { latitude: number; longitude: number }): Promise<void> {
      if (ids.length === 0) return;
      await change(() => updateAssets({ assetBulkUpdateDto: { ids, ...at } }, requestOpts()));
    },

    /**
     * Turns a photo a quarter turn (90 clockwise, -90 the other way), on top of its other edits.
     * Immich keeps the original and draws new thumbnails a moment later (their thumbhash changes).
     */
    async rotate(id: string, by: 90 | -90): Promise<void> {
      const { edits } = await call(() => getAssetEdits({ id }, requestOpts()));
      const current = edits.find((e) => e.action === AssetEditAction.Rotate);
      const before = current && 'angle' in current.parameters ? current.parameters.angle : 0;
      const angle = (((before + by) % 360) + 360) % 360;
      const others = edits
        .filter((e) => e.action !== AssetEditAction.Rotate)
        .map(({ action, parameters }) => ({ action, parameters }));
      const next =
        angle === 0 ? others : [...others, { action: AssetEditAction.Rotate, parameters: { angle } }];
      await change(() =>
        next.length === 0
          ? removeAssetEdits({ id }, requestOpts())
          : editAsset({ id, assetEditsCreateDto: { edits: next } }, requestOpts()),
      );
    },

    /** Moves assets to Immich's trash (recoverable for 30 days), never a hard delete. */
    async trashAssets(ids: string[]): Promise<void> {
      await change(() => deleteAssets({ assetBulkDeleteDto: { ids, force: false } }, requestOpts()));
    },

    /** Puts trashed assets back in the library. */
    async restoreAssets(ids: string[]): Promise<void> {
      await change(() => restoreAssets({ bulkIdsDto: { ids } }, requestOpts()));
    },

    /** Puts everything in the trash back in the library; returns how many. */
    async restoreTrash(): Promise<number> {
      return (await change(() => restoreTrash(requestOpts()))).count;
    },

    /** Deletes assets for good (from the trash): Immich removes the files. */
    async deleteAssetsForever(ids: string[]): Promise<void> {
      await change(() => deleteAssets({ assetBulkDeleteDto: { ids, force: true } }, requestOpts()));
    },

    /** Deletes everything in the trash for good; returns how many. */
    async emptyTrash(): Promise<number> {
      return (await change(() => emptyTrash(requestOpts()))).count;
    },

    /** Days an asset stays in the trash before Immich deletes it. */
    async getTrashDays(): Promise<number> {
      return (await call(() => getServerConfig(requestOpts()))).trashDays;
    },

    /**
     * URL of an asset image, served through the same base URL (the BFF proxy in the browser). The
     * rotated or cropped version when there is one; `version` (the asset's thumbhash) changes the
     * URL when the image changes, so caches never show the old one.
     */
    assetThumbnailUrl(assetId: string, size: ThumbnailSize = 'thumbnail', version?: string | null): string {
      const query = new URLSearchParams({ size, edited: 'true' });
      if (version) query.set('c', version);
      return `${baseUrl}/assets/${encodeURIComponent(assetId)}/thumbnail?${query}`;
    },

    /** Asks Immich which files it already has (SHA-1, hex or base64), before sending them. */
    async checkUploads(files: { id: string; checksum: string }[]): Promise<UploadCheck[]> {
      if (files.length === 0) return [];
      const { results } = await call(() =>
        checkBulkUpload({ assetBulkUploadCheckDto: { assets: files } }, requestOpts()),
      );
      return results.map((r) => ({
        id: r.id,
        status:
          r.action === 'accept' ? 'new' : r.reason === 'unsupported-format' ? 'unsupported' : 'duplicate',
        ...(r.assetId ? { assetId: r.assetId } : {}),
        ...(r.isTrashed ? { inTrash: true } : {}),
      }));
    },

    /** Adds assets to an album; those already in it are left as they are. */
    async addToAlbum(albumId: string, assetIds: string[]): Promise<void> {
      if (assetIds.length === 0) return;
      await change(() => addAssetsToAlbum({ id: albumId, bulkIdsDto: { ids: assetIds } }, requestOpts()));
    },

    /** Takes assets out of an album (they stay in the library); those not in it are ignored. */
    async removeFromAlbum(albumId: string, assetIds: string[]): Promise<void> {
      if (assetIds.length === 0) return;
      await change(() => removeAssetFromAlbum({ id: albumId, bulkIdsDto: { ids: assetIds } }, requestOpts()));
    },

    /**
     * Originals of several assets as zip files: Immich splits them into archives of at most 4 GiB,
     * each returned as it is ready.
     */
    async *downloadZips(assetIds: string[]): AsyncGenerator<Blob> {
      if (assetIds.length === 0) return;
      const { archives } = await call(() =>
        getDownloadInfo({ downloadInfoDto: { assetIds } }, requestOpts()),
      );
      for (const archive of archives) {
        yield await call(() =>
          downloadArchive({ downloadArchiveDto: { assetIds: archive.assetIds } }, requestOpts()),
        );
      }
    },

    /**
     * Where to POST an upload (`uploadForm` builds the body). Uploads go through XMLHttpRequest for
     * progress events, which fetch does not give; call `uploaded()` once a batch is done.
     */
    uploadUrl(): string {
      return `${baseUrl}/assets`;
    },

    /** New assets arrived outside this client: forget cached searches. */
    uploaded(): void {
      recent.clear();
    },

    /** Active links of an album, newest first. */
    async listSharedLinks(albumId: string): Promise<SharedLink[]> {
      const links = await call(() => getAllSharedLinks({ albumId }, requestOpts()));
      return links.map(toSharedLink).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    /** A read-only link: guests never upload (Immich allows it by default), metadata stays hidden. */
    async createSharedLink(link: NewSharedLink): Promise<SharedLink> {
      return toSharedLink(
        await call(() =>
          createSharedLink(
            {
              sharedLinkCreateDto: {
                type: SharedLinkType.Album,
                albumId: link.albumId,
                password: link.password,
                allowDownload: link.allowDownload,
                allowUpload: false,
                showMetadata: false,
                ...(link.expiresAt ? { expiresAt: link.expiresAt } : {}),
              },
            },
            requestOpts(),
          ),
        ),
      );
    },

    async removeSharedLink(id: string): Promise<void> {
      await call(() => removeSharedLink({ id }, requestOpts()));
    },

    /** The faces Immich found on a photo. */
    async listFaces(assetId: string): Promise<Face[]> {
      const faces = await call(() => getFaces({ id: assetId }, requestOpts()));
      return faces.map((f) => {
        const w = f.imageWidth || 1;
        const h = f.imageHeight || 1;
        return {
          id: f.id,
          person: f.person ? { id: f.person.id, name: f.person.name } : null,
          box: {
            left: f.boundingBoxX1 / w,
            top: f.boundingBoxY1 / h,
            right: f.boundingBoxX2 / w,
            bottom: f.boundingBoxY2 / h,
          },
        };
      });
    },

    /** Gives a face of a photo to someone else (or to someone, when nobody had it). */
    async assignFace(faceId: string, personId: string): Promise<void> {
      await change(() => reassignFacesById({ id: personId, faceDto: { id: faceId } }, requestOpts()));
    },

    /**
     * Takes a face off a photo: Immich hides it (soft delete), so the next recognition does not bring
     * it back; the photo stays.
     */
    async removeFace(faceId: string): Promise<void> {
      await change(() => deleteFace({ id: faceId, assetFaceDeleteDto: { force: false } }, requestOpts()));
    },

    /**
     * A face Immich missed, drawn by hand: `box` in fractions of the photo as shown, `image` its size
     * in pixels (after edits: Immich maps the box back onto the original).
     */
    async addFace(
      assetId: string,
      personId: string,
      box: Face['box'],
      image: { width: number; height: number },
    ): Promise<void> {
      const x = Math.round(box.left * image.width);
      const y = Math.round(box.top * image.height);
      await change(() =>
        createFace(
          {
            assetFaceCreateDto: {
              assetId,
              personId,
              imageWidth: image.width,
              imageHeight: image.height,
              x,
              y,
              width: Math.max(1, Math.round(box.right * image.width) - x),
              height: Math.max(1, Math.round(box.bottom * image.height) - y),
            },
          },
          requestOpts(),
        ),
      );
    },

    /** A new person, to give a face to someone Immich does not know yet. */
    async createPerson(name: string): Promise<PersonRef> {
      const person = await change(() => createPerson({ personCreateDto: { name } }, requestOpts()));
      return { id: person.id, name: person.name };
    },

    /** The photo an album shows on its tile. */
    async setAlbumCover(albumId: string, assetId: string): Promise<void> {
      await change(() =>
        updateAlbumInfo({ id: albumId, updateAlbumDto: { albumThumbnailAssetId: assetId } }, requestOpts()),
      );
    },

    /** Every photo with GPS coordinates (the library, not archived or shared ones). */
    async listMapMarkers(): Promise<MapMarker[]> {
      const markers = await call(() => getMapMarkers({ isArchived: false }, requestOpts()));
      return markers.map((m) => ({ id: m.id, lat: m.lat, lon: m.lon, city: m.city, country: m.country }));
    },

    /** The map's look, as Immich serves it (a MapLibre style URL). */
    async getMapStyle(): Promise<string> {
      return (await call(() => getServerConfig(requestOpts()))).mapDarkStyleUrl;
    },

    /** Groups of photos Immich found to be duplicates. */
    async listDuplicates(): Promise<DuplicateGroup[]> {
      const groups = await call(() => getAssetDuplicates(requestOpts()));
      return groups.map((g) => ({
        id: g.duplicateId,
        assets: g.assets.map(toAssetDetails),
        suggestedKeep: g.suggestedKeepAssetIds,
      }));
    },

    /** Keeps some photos of a duplicate group; the others go to the trash. */
    async resolveDuplicate(id: string, keep: string[], trash: string[]): Promise<void> {
      await this.resolveDuplicates([{ id, keep, trash }]);
    },

    /** Several groups in one request: in each, kept photos stay and the others go to the trash. */
    async resolveDuplicates(groups: { id: string; keep: string[]; trash: string[] }[]): Promise<void> {
      await change(() =>
        resolveDuplicates(
          {
            duplicateResolveDto: {
              groups: groups.map((g) => ({
                duplicateId: g.id,
                keepAssetIds: g.keep,
                trashAssetIds: g.trash,
              })),
            },
          },
          requestOpts(),
        ),
      );
    },

    /** "These are not duplicates": Immich forgets the group, the photos stay. */
    async dismissDuplicate(id: string): Promise<void> {
      await change(() => deleteDuplicate({ id }, requestOpts()));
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

function toSharedLink(dto: {
  id: string;
  key: string;
  album?: { id: string } | null;
  password?: string | null;
  allowDownload: boolean;
  expiresAt?: string | null;
  createdAt: string;
}): SharedLink {
  return {
    id: dto.id,
    key: dto.key,
    albumId: dto.album?.id ?? null,
    hasPassword: Boolean(dto.password),
    allowDownload: dto.allowDownload,
    expiresAt: dto.expiresAt ?? null,
    createdAt: dto.createdAt,
  };
}

/** The multipart body of `POST /assets` for one file (Immich reads the date from EXIF when it can). */
export function uploadForm(file: Blob & { name?: string; lastModified?: number }): FormData {
  const modified = new Date(file.lastModified ?? Date.now()).toISOString();
  const form = new FormData();
  form.append('fileCreatedAt', modified);
  form.append('fileModifiedAt', modified);
  if (file.name) form.append('filename', file.name);
  form.append('assetData', file, file.name ?? 'upload');
  return form;
}

/** Reads Immich's answer to an upload. */
export function readUploadResponse(body: unknown): UploadResult {
  const { id, status } = (body ?? {}) as { id?: unknown; status?: unknown };
  if (typeof id !== 'string') throw new Error('Unexpected upload response');
  return { assetId: id, duplicate: status === 'duplicate' };
}

/** Newest first by local wall-clock time (Immich orders by its UTC date). Returns a new array. */
function byDate(assets: TimelineAsset[]): TimelineAsset[] {
  return [...assets].sort((a, b) => b.takenAt.localeCompare(a.takenAt));
}

/** The local calendar day, `YYYY-MM-DD`. */
function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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
    ...(filter.isTrashed ? { isTrashed: true } : {}),
    ...(filter.albumId ? { albumId: filter.albumId } : {}),
    ...(filter.personId ? { personId: filter.personId } : {}),
  };
}

export type ImmichClient = ReturnType<typeof createImmichClient>;
