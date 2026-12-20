import type { Place } from '@obscura/immich-adapter';
import { fold } from '../../lib/fold';

/**
 * The town named exactly as typed first, then names starting with it; otherwise Immich's order
 * (which puts "Lyons, Kansas" before "Lyon").
 */
export function ranked(places: Place[], typed: string): Place[] {
  const wanted = fold(typed.trim());
  const rank = (p: Place) => (fold(p.name) === wanted ? 0 : fold(p.name).startsWith(wanted) ? 1 : 2);
  return places
    .map((p, i) => ({ p, i }))
    .sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i)
    .map(({ p }) => p);
}
