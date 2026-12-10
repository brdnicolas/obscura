import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSession, login, logout } from '../../lib/auth-api';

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
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(sessionQuery.queryKey, { authenticated: false });
    },
  });
}
