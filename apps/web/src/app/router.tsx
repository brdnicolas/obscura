import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  redirect,
} from '@tanstack/react-router';
import { sessionQuery } from '../features/auth/queries';

export interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({ component: Outlet });

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery);
    if (session.authenticated) throw redirect({ to: '/' });
  },
  component: lazyRouteComponent(() => import('../features/auth/LoginPage'), 'LoginPage'),
});

/** Every owner screen lives under this layout route, which requires a session. */
const ownerRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'owner',
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQuery);
    if (!session.authenticated) throw redirect({ to: '/login' });
  },
  component: lazyRouteComponent(() => import('./AppShell'), 'AppShell'),
});

const albumsRoute = createRoute({
  getParentRoute: () => ownerRoute,
  path: '/',
  component: lazyRouteComponent(() => import('../features/albums/AlbumsPage'), 'AlbumsPage'),
});

export const routeTree = rootRoute.addChildren([loginRoute, ownerRoute.addChildren([albumsRoute])]);

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({ routeTree, context: { queryClient }, defaultPreload: 'intent' });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
