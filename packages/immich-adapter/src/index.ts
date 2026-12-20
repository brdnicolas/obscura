export { createImmichClient, readUploadResponse, uploadForm } from './client.js';
export type { ImmichClient, ImmichClientOptions } from './client.js';
export { ImmichError } from './errors.js';
export { SUPPORTED_IMMICH_VERSION, formatVersion, isSupportedVersion } from './version.js';
export type {
  Album,
  AssetDetails,
  AssetKind,
  DuplicateGroup,
  Face,
  MapMarker,
  Memory,
  Person,
  SearchField,
  Tag,
  PersonRef,
  Place,
  ServerVersion,
  ThumbnailSize,
  TimelineAsset,
  TimelineFilter,
  TimelineMonth,
  NewSharedLink,
  SharedLink,
  UploadCheck,
  UploadResult,
} from './types.js';
