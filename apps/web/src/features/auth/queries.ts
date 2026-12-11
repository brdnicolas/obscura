import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSession, login, logout } from '../../lib/auth-api';
import { clearOfflineData } from '../../lib/pwa';

export const sessionQuery = queryOptions({ queryKey: ['session'], queryFn: getSession, staleTime: 60_000 });

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: login,
    onSuccess: () => queryClient.setQueryData(sessionQuery.queryKey, { authenticated: true }),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await logout();
      await clearOfflineData();
    },
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(sessionQuery.queryKey, { authenticated: false });
    },
  });
}
