import { useSyncExternalStore } from 'react';

/** Live result of a CSS media query. False where matchMedia is missing (jsdom, SSR). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !('matchMedia' in window)) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => typeof window !== 'undefined' && 'matchMedia' in window && window.matchMedia(query).matches,
    () => false,
  );
}
