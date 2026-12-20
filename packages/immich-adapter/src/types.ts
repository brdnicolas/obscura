/** Domain types exposed to the rest of Obscura. They never leak SDK DTOs. */

export interface ServerVersion {
  major: number;
  minor: number;
  patch: number;
}

export interface Album {
  id: string;
  name: string;
  description: string;
  assetCount: number;
  /** Asset used as cover, if any. */
  coverAssetId: string | null;
  /** Date of the oldest asset, if the album is not empty. */
  startDate: string | null;
  /** Date of the newest asset, if the album is not empty. */
  endDate: string | null;
  updatedAt: string;
  isShared: boolean;
  hasSharedLink: boolean;
}

export type ThumbnailSize = 'thumbnail' | 'preview' | 'fullsize';

export type AssetKind = 'image' | 'video';

/** Narrows the timeline. Omitted fields mean "everything". */
export interface TimelineFilter {
  isFavorite?: boolean;
  /** The trash instead of the library. */
  isTrashed?: boolean;
  albumId?: string;
  /**
   * Assets in any of these albums, each once (a folder and its sub-albums). Read through search,
   * not buckets: fine for albums, not meant for the whole library.
   */
  albumIds?: string[];
  personId?: string;
  /** Assets showing all of these people. */
  personIds?: string[];
  /** Natural-language (CLIP) search: the most relevant results, shown by date. */
  query?: string;
  city?: string;
  state?: string;
  country?: string;
  /** Camera maker, model and lens, as Immich reads them from EXIF. */
  make?: string;
  model?: string;
  lensModel?: string;
  tagIds?: string[];
  /** Taken in [takenAfter, takenBefore): ISO timestamps. */
  takenAfter?: string;
  takenBefore?: string;
  /** Live Photos and other motion photos. */
  isMotion?: boolean;
  /** Text Immich read in the photo (OCR). */
  text?: string;
  /** Part of the original file name. */
  fileName?: string;
  kind?: AssetKind;
}

/** A shared link to an album, as the owner sees it (its password is never read back). */
export interface SharedLink {
  id: string;
  /** Goes in the guest URL: /s/<key>. */
  key: string;
  albumId: string | null;
  hasPassword: boolean;
  allowDownload: boolean;
  /** ISO date, or null for a link that never expires. */
  expiresAt: string | null;
  createdAt: string;
}

export interface NewSharedLink {
  albumId: string;
  password: string;
  allowDownload: boolean;
  expiresAt: string | null;
}

/** What Immich says about a file before it is sent, from its SHA-1. */
export interface UploadCheck {
  /** The caller's identifier for the file, echoed back. */
  id: string;
  status: 'new' | 'duplicate' | 'unsupported';
  /** The asset already in the library, for a duplicate. */
  assetId?: string;
  /** The duplicate is in the trash. */
  inTrash?: boolean;
}

/** Outcome of one upload. Immich also answers "duplicate" itself when the checksum matches. */
export interface UploadResult {
  assetId: string;
  duplicate: boolean;
}

/** Values Immich knows for a field, to suggest while typing. */
export type SearchField = 'country' | 'state' | 'city' | 'make' | 'model' | 'lensModel';

export interface Tag {
  id: string;
  /** Full path, "Voyage/Été". */
  name: string;
}

/** A face Immich recognised. `name` is empty until someone names it. */
export interface Person {
  id: string;
  name: string;
  isFavorite: boolean;
}

/** A "this day N years ago" memory, played as a story. */
export interface Memory {
  id: string;
  /** Year the photos were taken. */
  year: number;
  assets: TimelineAsset[];
  seen: boolean;
}

/** One month of the timeline, newest first. `month` is the first day, `YYYY-MM-01`. */
export interface TimelineMonth {
  month: string;
  count: number;
}

/** What the grid needs to draw one cell, without fetching the asset itself. */
export interface TimelineAsset {
  id: string;
  kind: AssetKind;
  /** Width / height. */
  ratio: number;
  /** Tiny base64 placeholder (ThumbHash), shown while the thumbnail loads. */
  thumbhash: string | null;
  /** Wall-clock time where the photo was taken, `YYYY-MM-DDTHH:mm:ss`, no offset. */
  takenAt: string;
  isFavorite: boolean;
  /** Videos only, in milliseconds. */
  durationMs: number | null;
  city: string | null;
  country: string | null;
  isLivePhoto: boolean;
}

/** A town found by name (Immich's own gazetteer), to place photos there. */
export interface Place {
  name: string;
  /** Region, then district, when known (`Île-de-France`, `Paris`). */
  area: string | null;
  latitude: number;
  longitude: number;
}

export interface PersonRef {
  id: string;
  name: string;
}

/** Everything the viewer's info panel shows. */
export interface AssetDetails {
  id: string;
  kind: AssetKind;
  takenAt: string;
  /** IANA zone or offset when Immich knows it. */
  timeZone: string | null;
  thumbhash: string | null;
  fileName: string;
  mimeType: string | null;
  fileSize: number | null;
  width: number | null;
  height: number | null;
  isFavorite: boolean;
  durationMs: number | null;
  description: string;
  camera: string | null;
  lens: string | null;
  fNumber: number | null;
  exposureTime: string | null;
  iso: number | null;
  focalLength: number | null;
  city: string | null;
  state: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  people: PersonRef[];
}

/** A face found on a photo: where it is (fractions of the image, 0–1) and whose it is. */
export interface Face {
  id: string;
  /** Null for a face Immich found but grouped with nobody yet. */
  person: PersonRef | null;
  box: { left: number; top: number; right: number; bottom: number };
}

/** A photo with a known place, for the map. */
export interface MapMarker {
  id: string;
  lat: number;
  lon: number;
  city: string | null;
  country: string | null;
}

/** Photos Immich thinks are the same, and the ones it suggests keeping. */
export interface DuplicateGroup {
  id: string;
  assets: AssetDetails[];
  suggestedKeep: string[];
}
