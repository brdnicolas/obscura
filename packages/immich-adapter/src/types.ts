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
