import { queryOptions } from '@tanstack/react-query';
import { immich } from '../../lib/immich';

export const albumsQuery = queryOptions({
  queryKey: ['albums'],
  queryFn: () => immich.listAlbums(),
  select: (albums) => [...albums].sort((a, b) => a.name.localeCompare(b.name)),
});
