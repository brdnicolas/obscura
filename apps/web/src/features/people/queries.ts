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
