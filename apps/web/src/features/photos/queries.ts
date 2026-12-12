import type { TimelineAsset, TimelineFilter } from '@obscura/immich-adapter';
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
