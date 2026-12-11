import type { AlbumResponseDto, AssetResponseDto, TimeBucketAssetResponseDto } from '@immich/sdk';
import type { Album, AssetDetails, TimelineAsset } from './types.js';

export function toAlbum(dto: AlbumResponseDto): Album {
  return {
    id: dto.id,
    name: dto.albumName,
    description: dto.description,
    assetCount: dto.assetCount,
    coverAssetId: dto.albumThumbnailAssetId,
    startDate: dto.startDate ?? null,
    endDate: dto.endDate ?? null,
    updatedAt: dto.updatedAt,
    isShared: dto.shared,
    hasSharedLink: dto.hasSharedLink,
  };
}

/** Immich sends a bucket as parallel arrays; the grid wants one object per asset. */
export function toTimelineAssets(dto: TimeBucketAssetResponseDto): TimelineAsset[] {
  return dto.id.map((id, i) => ({
    id,
    kind: dto.isImage[i] === false ? 'video' : 'image',
    ratio: dto.ratio[i] || 1,
    thumbhash: dto.thumbhash[i] ?? null,
    takenAt: localTime(dto.fileCreatedAt[i] ?? '', dto.localOffsetHours[i] ?? 0),
    isFavorite: dto.isFavorite[i] ?? false,
    durationMs: dto.duration[i] ?? null,
    city: dto.city?.[i] ?? null,
    country: dto.country?.[i] ?? null,
    isLivePhoto: Boolean(dto.livePhotoVideoId[i]),
  }));
}

/** One search result as a grid tile (search gives full assets, buckets give parallel arrays). */
export function toTimelineAsset(dto: AssetResponseDto): TimelineAsset {
  const exif = dto.exifInfo ?? {};
  const width = dto.width ?? exif.exifImageWidth ?? 0;
  const height = dto.height ?? exif.exifImageHeight ?? 0;
  // EXIF orientations 5–8 are rotated a quarter turn: the stored size is sideways.
  const sideways = ['5', '6', '7', '8'].includes(String(exif.orientation ?? ''));
  const ratio = width > 0 && height > 0 ? (sideways ? height / width : width / height) : 1;
  return {
    id: dto.id,
    kind: dto.type === 'VIDEO' ? 'video' : 'image',
    ratio,
    thumbhash: dto.thumbhash,
    takenAt: wallClock(dto.localDateTime),
    isFavorite: dto.isFavorite,
    durationMs: dto.duration ?? null,
    city: exif.city ?? null,
    country: exif.country ?? null,
    isLivePhoto: Boolean(dto.livePhotoVideoId),
  };
}

export function toAssetDetails(dto: AssetResponseDto): AssetDetails {
  const exif = dto.exifInfo ?? {};
  const camera = [exif.make, exif.model].filter(Boolean).join(' ');
  return {
    id: dto.id,
    kind: dto.type === 'VIDEO' ? 'video' : 'image',
    takenAt: wallClock(dto.localDateTime),
    timeZone: exif.timeZone ?? null,
    thumbhash: dto.thumbhash,
    fileName: dto.originalFileName,
    mimeType: dto.originalMimeType ?? null,
    fileSize: exif.fileSizeInByte ?? null,
    width: dto.width ?? exif.exifImageWidth ?? null,
    height: dto.height ?? exif.exifImageHeight ?? null,
    isFavorite: dto.isFavorite,
    durationMs: dto.duration ?? null,
    description: exif.description ?? '',
    camera: camera || null,
    lens: exif.lensModel ?? null,
    fNumber: exif.fNumber ?? null,
    exposureTime: exif.exposureTime ?? null,
    iso: exif.iso ?? null,
    focalLength: exif.focalLength ?? null,
    city: exif.city ?? null,
    state: exif.state ?? null,
    country: exif.country ?? null,
    latitude: exif.latitude ?? null,
    longitude: exif.longitude ?? null,
    people: (dto.people ?? []).map((p) => ({ id: p.id, name: p.name })),
  };
}

/**
 * Buckets give UTC times plus the offset of where the photo was taken; the grid shows the local
 * wall-clock time, like the viewer (which gets Immich's `localDateTime`).
 */
function localTime(utc: string, offsetHours: number): string {
  const time = Date.parse(utc.endsWith('Z') ? utc : `${utc}Z`);
  if (Number.isNaN(time)) return wallClock(utc);
  return new Date(time + offsetHours * 3_600_000).toISOString().slice(0, 19);
}

/** `2024-04-12T10:42:00.000Z` or `2024-04-12T10:42:00` → `2024-04-12T10:42:00`. */
function wallClock(value: string): string {
  return value.slice(0, 19);
}
