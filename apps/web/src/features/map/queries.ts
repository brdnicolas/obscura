import { queryOptions } from '@tanstack/react-query';
import { immich } from '../../lib/immich';

export const markersQuery = queryOptions({
  queryKey: ['map', 'markers'],
  queryFn: () => immich.listMapMarkers(),
  staleTime: 5 * 60_000,
});

export const mapStyleQuery = queryOptions({
  queryKey: ['map', 'style'],
  queryFn: () => immich.getMapStyle(),
  staleTime: Infinity,
});
