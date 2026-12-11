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

const photosRoute = createRoute({
  getParentRoute: () => ownerRoute,
  path: '/',
  /** `?asset=<id>` opens the viewer over the grid, `?memory=<id>` plays a memory: Back closes both. */
  validateSearch: (search: Record<string, unknown>): { asset?: string; memory?: string } => ({
    ...(typeof search.asset === 'string' ? { asset: search.asset } : {}),
    ...(typeof search.memory === 'string' ? { memory: search.memory } : {}),
  }),
  component: lazyRouteComponent(() => import('../features/photos/PhotosPage'), 'PhotosPage'),
});

const albumsRoute = createRoute({
  getParentRoute: () => ownerRoute,
  path: '/albums',
  /** `?path=Voyages/Japon` opens a folder of the tree, its sub-albums' photos merged. */
  validateSearch: (search: Record<string, unknown>): { path?: string; asset?: string } => ({
    ...(typeof search.path === 'string' && search.path ? { path: search.path } : {}),
    ...(typeof search.asset === 'string' ? { asset: search.asset } : {}),
  }),
  component: lazyRouteComponent(() => import('../features/albums/AlbumsPage'), 'AlbumsPage'),
});

const peopleRoute = createRoute({
  getParentRoute: () => ownerRoute,
  path: '/people',
  /** `?id=<person>` opens one person's photos. */
  validateSearch: (search: Record<string, unknown>): { id?: string; asset?: string } => ({
    ...(typeof search.id === 'string' && search.id ? { id: search.id } : {}),
    ...(typeof search.asset === 'string' ? { asset: search.asset } : {}),
  }),
  component: lazyRouteComponent(() => import('../features/people/PeoplePage'), 'PeoplePage'),
});

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

const searchRoute = createRoute({
  getParentRoute: () => ownerRoute,
  path: '/search',
  /** Every criterion lives in the URL: a search can be bookmarked, and Back undoes it. */
  validateSearch: (search: Record<string, unknown>) => {
    const kind = search.kind === 'image' || search.kind === 'video' ? search.kind : undefined;
    const values = {
      q: text(search.q),
      people: text(search.people),
      city: text(search.city),
      kind,
      fav: search.fav === true || search.fav === 'true' ? true : undefined,
      asset: text(search.asset),
    };
    return Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined)) as {
      q?: string;
      people?: string;
      city?: string;
      kind?: 'image' | 'video';
      fav?: boolean;
      asset?: string;
    };
  },
  component: lazyRouteComponent(() => import('../features/search/SearchPage'), 'SearchPage'),
});

/** Design-system docs. Open in development; owner-only in production. */
const designRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/design',
  beforeLoad: async ({ context }) => {
    if (import.meta.env.DEV) return;
    const session = await context.queryClient.ensureQueryData(sessionQuery);
    if (!session.authenticated) throw redirect({ to: '/login' });
  },
  component: lazyRouteComponent(() => import('../features/design/DesignLayout'), 'DesignLayout'),
});

const designCoverRoute = createRoute({
  getParentRoute: () => designRoute,
  path: '/',
  component: lazyRouteComponent(() => import('../features/design/pages/Cover'), 'Cover'),
});

const designDocRoute = createRoute({
  getParentRoute: () => designRoute,
  path: '$section/$slug',
  beforeLoad: async ({ params }) => {
    const { findDoc } = await import('../features/design/registry');
    if (!findDoc(params.section, params.slug)) throw redirect({ to: '/design' });
  },
  component: lazyRouteComponent(() => import('../features/design/DocRoute'), 'DocRoute'),
});

export const routeTree = rootRoute.addChildren([
  loginRoute,
  designRoute.addChildren([designCoverRoute, designDocRoute]),
  ownerRoute.addChildren([photosRoute, albumsRoute, peopleRoute, searchRoute]),
]);

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({ routeTree, context: { queryClient }, defaultPreload: 'intent' });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
