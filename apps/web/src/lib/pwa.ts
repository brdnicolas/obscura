import { useSyncExternalStore } from 'react';

/** Caches the service worker fills at run time (vite.config.ts), all prefixed `obscura-`. */
const OFFLINE_PREFIX = 'obscura-';

/**
 * Installs the service worker in production builds: the shell opens offline and new versions are
 * picked up on the next load. Nothing in development, where Vite serves modules live.
 */
export async function registerServiceWorker(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { registerSW } = await import('virtual:pwa-register');
  registerSW({ immediate: true, onNeedReload: reloadWhenFree });
}

let holds = 0;
let reloadDue = false;
let reload = () => window.location.reload();

/** A new version is active: reload into it, unless an import would be lost (then right after it). */
export function reloadWhenFree() {
  reloadDue = true;
  if (holds === 0) reload();
}

/**
 * Keeps a new version from reloading the page. On a phone it could happen under the open photo
 * picker, whose choice then reached nobody. Returns the release.
 */
export function holdReload(): () => void {
  holds++;
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    holds--;
    if (holds === 0 && reloadDue) reload();
  };
}

/** Tests only: jsdom cannot reload. */
export function setReload(fn: () => void) {
  reload = fn;
  reloadDue = false;
}

/** Signing out forgets the photos kept for offline use: the next person on this device sees none. */
export async function clearOfflineData(): Promise<void> {
  if (typeof caches === 'undefined') return;
  const names = await caches.keys();
  await Promise.all(
    names.filter((name) => name.startsWith(OFFLINE_PREFIX)).map((name) => caches.delete(name)),
  );
}

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** False while the device has no network: the app then shows only what it kept. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}
