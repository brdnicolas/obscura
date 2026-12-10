import { TooltipProvider } from '@obscura/ui';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import { createQueryClient } from '../app/query-client';
import { routeTree } from '../app/router';

/** Renders the whole app (routes, guards, queries) at a given URL. */
export function renderApp(url = '/') {
  const queryClient = createQueryClient(() => void router.navigate({ to: '/login' }));
  const router = createRouter({
    routeTree,
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return { ...view, router, queryClient };
}
