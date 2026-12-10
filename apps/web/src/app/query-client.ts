import { ImmichError } from '@obscura/immich-adapter';
import { QueryCache, QueryClient } from '@tanstack/react-query';
import { sessionQuery } from '../features/auth/queries';

/** `onUnauthorized` runs after the cached session is marked as closed, e.g. to navigate to /login. */
export function createQueryClient(onUnauthorized: () => void) {
  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      // The BFF answers 401 when the session expired: send the owner back to the login page.
      onError: (error) => {
        if (error instanceof ImmichError && error.isUnauthorized) {
          queryClient.setQueryData(sessionQuery.queryKey, { authenticated: false });
          onUnauthorized();
        }
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (count, error) => !(error instanceof ImmichError && error.isUnauthorized) && count < 2,
      },
    },
  });
  return queryClient;
}
