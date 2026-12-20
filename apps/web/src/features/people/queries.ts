import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { immich } from '../../lib/immich';

/** Named people first (alphabetically), then the faces still waiting for a name. */
export const peopleQuery = queryOptions({
  queryKey: ['people'],
  queryFn: async () => {
    const people = await immich.listPeople();
    return people.sort((a, b) => {
      if (!a.name !== !b.name) return a.name ? -1 : 1;
      return a.name.localeCompare(b.name, 'fr');
    });
  },
  staleTime: 60_000,
});

export function useRenamePerson() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => immich.renamePerson(id, name),
    onSettled: () => client.invalidateQueries({ queryKey: ['people'] }),
  });
}

/** Someone new, to give a face to (the face itself is added afterwards). */
export function useCreatePerson() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => immich.createPerson(name),
    onSettled: () => client.invalidateQueries({ queryKey: ['people'] }),
  });
}

/** People change, and so do the photos they are found in. */
function useRefreshPeople() {
  const client = useQueryClient();
  return () => {
    void client.invalidateQueries({ queryKey: ['people'] });
    void client.invalidateQueries({ queryKey: ['timeline'] });
  };
}

/** Folds `others` into `into`: one person with all their faces. */
export function useMergePeople() {
  const refresh = useRefreshPeople();
  return useMutation({
    mutationFn: ({ into, others }: { into: string; others: string[] }) => immich.mergePeople(into, others),
    onSettled: refresh,
  });
}

/**
 * Takes people out of Obscura. They are hidden in Immich, not deleted: deleted people come back with
 * the next import (see the adapter's `hidePeople`), hidden ones stay away and can be shown again there.
 */
export function useRemovePeople() {
  const refresh = useRefreshPeople();
  return useMutation({ mutationFn: (ids: string[]) => immich.hidePeople(ids), onSettled: refresh });
}
