import type { AlbumResponseDto } from '@immich/sdk';
import type { Album } from './types.js';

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
