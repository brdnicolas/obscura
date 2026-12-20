import type { Album, NewSharedLink } from '@obscura/immich-adapter';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { immich } from '../../lib/immich';

export const albumsQuery = queryOptions({
  queryKey: ['albums'],
  queryFn: () => immich.listAlbums(),
  select: (albums) => [...albums].sort((a, b) => a.name.localeCompare(b.name)),
});

export function useCreateAlbum() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => immich.createAlbum(name),
    onSuccess: () => client.invalidateQueries({ queryKey: ['albums'] }),
  });
}

/**
 * Applies a rename plan one album at a time (Immich has no batch rename) and reports progress.
 * If one fails, the rest is not attempted and the error says how many went through.
 */
export function useRenameAlbums() {
  const client = useQueryClient();
  const [done, setDone] = useState(0);
  const mutation = useMutation({
    mutationFn: async (changes: { album: Album; to: string }[]) => {
      setDone(0);
      for (const [i, change] of changes.entries()) {
        await immich.renameAlbum(change.album.id, change.to);
        setDone(i + 1);
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['albums'] }),
  });
  return { ...mutation, done };
}

/** Deletes albums one by one (a folder and everything under it). Photos stay in the library. */
export function useDeleteAlbums() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) await immich.deleteAlbum(id);
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['albums'] }),
  });
}

export const sharedLinksQuery = (albumId: string) =>
  queryOptions({ queryKey: ['shared-links', albumId], queryFn: () => immich.listSharedLinks(albumId) });

export function useCreateSharedLink(albumId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (link: Omit<NewSharedLink, 'albumId'>) => immich.createSharedLink({ ...link, albumId }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['shared-links', albumId] }),
  });
}

export function useRemoveSharedLink(albumId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => immich.removeSharedLink(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['shared-links', albumId] }),
  });
}

/** Puts photos into an existing album; its count and the folder views follow. */
export function useAddToAlbum() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ albumId, ids }: { albumId: string; ids: string[] }) => immich.addToAlbum(albumId, ids),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ['albums'] });
      void client.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
}

/** The photo shown on an album's tile. */
export function useSetAlbumCover() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ albumId, assetId }: { albumId: string; assetId: string }) =>
      immich.setAlbumCover(albumId, assetId),
    onSettled: () => client.invalidateQueries({ queryKey: ['albums'] }),
  });
}
