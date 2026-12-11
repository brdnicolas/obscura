import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Memory } from '@obscura/immich-adapter';
import { immich } from '../../lib/immich';

export const memoriesQuery = queryOptions({
  queryKey: ['memories'],
  queryFn: () => immich.listMemories(),
  staleTime: 5 * 60_000,
});

export function useMarkSeen() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => immich.markMemorySeen(id),
    onSettled: () => client.invalidateQueries({ queryKey: ['memories'] }),
  });
}

/** "N years ago" from the year a memory's photos were taken. */
export function yearsAgo(memory: Memory, today = new Date()): number {
  return today.getFullYear() - memory.year;
}
