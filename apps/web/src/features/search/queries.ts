import type { TimelineFilter } from '@obscura/immich-adapter';
import { queryOptions } from '@tanstack/react-query';
import { immich } from '../../lib/immich';

/**
 * Search results as one list. Under the `timeline` key so favourite and trash update it like the
 * grid (see photos/queries.ts).
 */
export function searchResultsQuery(filter: TimelineFilter) {
  return queryOptions({
    queryKey: ['timeline', filter, 'search'],
    queryFn: () => immich.findAssets(filter),
    staleTime: 30_000,
  });
}
