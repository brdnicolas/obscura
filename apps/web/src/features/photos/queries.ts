import type { Face, TimelineAsset, TimelineFilter } from '@obscura/immich-adapter';
import { type QueryClient, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { immich } from '../../lib/immich';

const FIVE_MINUTES = 5 * 60_000;

export const monthsQuery = (filter: TimelineFilter = {}) =>
  queryOptions({
    queryKey: ['timeline', filter, 'months'],
    queryFn: () => immich.listTimelineMonths(filter),
    staleTime: FIVE_MINUTES,
  });

export const monthQuery = (month: string, filter: TimelineFilter = {}) =>
  queryOptions({
    queryKey: ['timeline', filter, 'month', month],
    queryFn: () => immich.getTimelineMonth(month, filter),
    staleTime: FIVE_MINUTES,
  });

export const assetQuery = (id: string) =>
  queryOptions({ queryKey: ['asset', id], queryFn: () => immich.getAsset(id), staleTime: FIVE_MINUTES });

/** Months already fetched, in timeline order. Used for range selection and the viewer. */
export function loadedAssets(
  client: QueryClient,
  months: string[],
  filter: TimelineFilter = {},
): TimelineAsset[] {
  return months.flatMap((month) => client.getQueryData(monthQuery(month, filter).queryKey) ?? []);
}

/** Month queries hold TimelineAsset[]; the months list (TimelineMonth[]) shares the same prefix. */
function isAssetList(data: unknown): data is TimelineAsset[] {
  return (
    Array.isArray(data) &&
    data.length > 0 &&
    typeof data[0] === 'object' &&
    data[0] !== null &&
    'kind' in data[0]
  );
}

function patchAssets(client: QueryClient, ids: Set<string>, patch: Partial<TimelineAsset>) {
  client.setQueriesData<TimelineAsset[]>({ queryKey: ['timeline'] }, (assets) =>
    isAssetList(assets) ? assets.map((a) => (ids.has(a.id) ? { ...a, ...patch } : a)) : assets,
  );
}

/** Optimistic: the heart fills at once, and rolls back if Immich refuses. */
export function useSetFavorite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, isFavorite }: { ids: string[]; isFavorite: boolean }) =>
      immich.setFavorite(ids, isFavorite),
    onMutate: ({ ids, isFavorite }) => {
      const set = new Set(ids);
      patchAssets(client, set, { isFavorite });
      for (const id of ids)
        client.setQueryData(assetQuery(id).queryKey, (d) => (d ? { ...d, isFavorite } : d));
      return { set, previous: !isFavorite };
    },
    onError: (_error, { ids }, context) => {
      if (!context) return;
      patchAssets(client, context.set, { isFavorite: context.previous });
      for (const id of ids)
        client.setQueryData(assetQuery(id).queryKey, (d) => (d ? { ...d, isFavorite: context.previous } : d));
    },
    // The Favourites page loses (or gains) photos: recount from Immich.
    onSettled: () => client.invalidateQueries({ queryKey: ['timeline'] }),
  });
}

/** Drops assets from every loaded grid at once, then recounts from Immich. */
function removeFromTimeline(client: QueryClient, ids: string[]) {
  const gone = new Set(ids);
  client.setQueriesData<TimelineAsset[]>({ queryKey: ['timeline'] }, (assets) =>
    isAssetList(assets) ? assets.filter((a) => !gone.has(a.id)) : assets,
  );
  void client.invalidateQueries({ queryKey: ['timeline'] });
}

/** Moves to Immich's trash, then refreshes counts and months. */
export function useTrash() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => immich.trashAssets(ids),
    onSuccess: (_data, ids) => removeFromTimeline(client, ids),
  });
}

/** From the trash back to the library. */
export function useRestore() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => immich.restoreAssets(ids),
    onSuccess: (_data, ids) => removeFromTimeline(client, ids),
  });
}

/** From the trash, for good: Immich deletes the files. */
export function useDeleteForever() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => immich.deleteAssetsForever(ids),
    onSuccess: (_data, ids) => removeFromTimeline(client, ids),
  });
}

/** The whole trash at once: back to the library, or deleted for good. */
export function useTrashAll() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action: 'restore' | 'empty') =>
      action === 'restore' ? immich.restoreTrash() : immich.emptyTrash(),
    onSuccess: () => client.invalidateQueries({ queryKey: ['timeline'] }),
  });
}

export const trashDaysQuery = queryOptions({
  queryKey: ['server', 'trashDays'],
  queryFn: () => immich.getTrashDays(),
  staleTime: Infinity,
});

/** New dates move photos between months: refetch every grid and the photos' details. */
/** Places photos somewhere: their town, map pin and search results change. */
export function useSetLocation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, at }: { ids: string[]; at: { latitude: number; longitude: number } }) =>
      immich.setLocation(ids, at),
    onSuccess: (_data, { ids }) => {
      for (const id of ids) void client.invalidateQueries({ queryKey: assetQuery(id).queryKey });
      void client.invalidateQueries({ queryKey: ['timeline'] });
      void client.invalidateQueries({ queryKey: ['map'] });
    },
  });
}

export function useSetDate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ ids, when }: { ids: string[]; when: { to: string } | { shiftMinutes: number } }) =>
      immich.setDate(ids, when),
    onSuccess: (_data, { ids }) => {
      for (const id of ids) void client.invalidateQueries({ queryKey: assetQuery(id).queryKey });
      void client.invalidateQueries({ queryKey: ['timeline'] });
      void client.invalidateQueries({ queryKey: ['memories'] });
    },
  });
}

/**
 * Out of the albums of an open folder (a photo may sit in a sub-album): they leave that grid and
 * stay in the library.
 */
export function useRemoveFromAlbums() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ albumIds, ids }: { albumIds: string[]; ids: string[] }) => {
      for (const albumId of albumIds) await immich.removeFromAlbum(albumId, ids);
    },
    onSuccess: (_data, { ids }) => {
      const gone = new Set(ids);
      client.setQueriesData<TimelineAsset[]>(
        {
          predicate: (q) =>
            q.queryKey[0] === 'timeline' && Boolean((q.queryKey[1] as TimelineFilter)?.albumIds),
        },
        (assets) => (isAssetList(assets) ? assets.filter((a) => !gone.has(a.id)) : assets),
      );
      void client.invalidateQueries({ queryKey: ['timeline'] });
      void client.invalidateQueries({ queryKey: ['albums'] });
    },
  });
}

/** Every photo of a set, fetching the months not loaded yet (a few at a time), in timeline order. */
export async function allAssets(client: QueryClient, months: string[], filter: TimelineFilter = {}) {
  const lists: TimelineAsset[][] = [];
  for (let i = 0; i < months.length; i += 6) {
    const batch = months.slice(i, i + 6);
    lists.push(...(await Promise.all(batch.map((month) => client.fetchQuery(monthQuery(month, filter))))));
  }
  return lists.flat();
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Turns photos a quarter turn. Immich draws the new thumbnails in the background: wait (a few
 * seconds at most) until their thumbhash changes, then refresh, so the grid shows the turned image.
 */
export function useRotate({ poll = 500, tries = 16 } = {}) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ ids, by }: { ids: string[]; by: 90 | -90 }) => {
      const before = new Map(
        (await Promise.all(ids.map((id) => immich.getAsset(id)))).map((a) => [a.id, a.thumbhash]),
      );
      for (const id of ids) await immich.rotate(id, by);
      for (let i = 0; i < tries; i += 1) {
        await pause(poll);
        const after = await Promise.all(ids.map((id) => immich.getAsset(id)));
        if (after.every((a) => a.thumbhash !== before.get(a.id))) break;
      }
    },
    onSettled: (_data, _error, { ids }) => {
      for (const id of ids) void client.invalidateQueries({ queryKey: assetQuery(id).queryKey });
      void client.invalidateQueries({ queryKey: ['timeline'] });
      void client.invalidateQueries({ queryKey: ['memories'] });
    },
  });
}

/** The faces on one photo. */
export const facesQuery = (assetId: string) =>
  queryOptions({ queryKey: ['faces', assetId], queryFn: () => immich.listFaces(assetId) });

/** A face changes hands or leaves the photo: its faces, its details and the people change. */
function useFaceChange<T>(run: (input: T) => Promise<void>, assetId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ['faces', assetId] });
      void client.invalidateQueries({ queryKey: assetQuery(assetId).queryKey });
      void client.invalidateQueries({ queryKey: ['people'] });
    },
  });
}

export const useAssignFace = (assetId: string) =>
  useFaceChange(
    ({ faceId, personId }: { faceId: string; personId: string }) => immich.assignFace(faceId, personId),
    assetId,
  );

export const useRemoveFace = (assetId: string) =>
  useFaceChange((faceId: string) => immich.removeFace(faceId), assetId);

/** A face drawn by hand on the photo, given to someone (`box` in fractions of the photo shown). */
export const useAddFace = (assetId: string) =>
  useFaceChange(
    ({
      personId,
      box,
      image,
    }: {
      personId: string;
      box: Face['box'];
      image: { width: number; height: number };
    }) => immich.addFace(assetId, personId, box, image),
    assetId,
  );
