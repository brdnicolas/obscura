import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { immich } from '../../lib/immich';

export const duplicatesQuery = queryOptions({
  queryKey: ['duplicates'],
  queryFn: () => immich.listDuplicates(),
});

/** Keeps some photos of a group (the rest to the trash), or dismisses the group. */
export function useResolveDuplicate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; keep: string[]; trash: string[] } | { id: string; dismiss: true }) =>
      'dismiss' in input
        ? immich.dismissDuplicate(input.id)
        : immich.resolveDuplicate(input.id, input.keep, input.trash),
    onSuccess: (_data, input) => {
      // The group leaves at once; Immich confirms on the next fetch.
      client.setQueryData(duplicatesQuery.queryKey, (groups) => groups?.filter((g) => g.id !== input.id));
      void client.invalidateQueries({ queryKey: ['duplicates'] });
      void client.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
}

/** Every group at once, as chosen on screen: one request, the photos not kept go to the trash. */
export function useResolveAllDuplicates() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (groups: { id: string; keep: string[]; trash: string[] }[]) =>
      immich.resolveDuplicates(groups),
    onSuccess: (_data, groups) => {
      const done = new Set(groups.map((g) => g.id));
      client.setQueryData(duplicatesQuery.queryKey, (all) => all?.filter((g) => !done.has(g.id)));
      void client.invalidateQueries({ queryKey: ['duplicates'] });
      void client.invalidateQueries({ queryKey: ['timeline'] });
    },
  });
}
