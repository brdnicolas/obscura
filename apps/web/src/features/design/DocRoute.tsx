import { getRouteApi } from '@tanstack/react-router';
import { findDoc } from './registry';

const route = getRouteApi('/design/$section/$slug');

/** Renders the page registered for /design/:section/:slug (validated by the route). */
export function DocRoute() {
  const { section, slug } = route.useParams();
  const entry = findDoc(section, slug);
  if (!entry) return null;
  const { Page } = entry;
  return <Page key={`${section}/${slug}`} />;
}
