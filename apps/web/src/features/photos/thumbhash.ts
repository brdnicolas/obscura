import { thumbHashToDataURL } from 'thumbhash';

const cache = new Map<string, string>();

/** Decodes Immich's base64 ThumbHash into a tiny PNG data URL, memoised (decoding costs ~0.1ms). */
export function thumbhashUrl(hash: string | null): string | undefined {
  if (!hash) return undefined;
  let url = cache.get(hash);
  if (!url) {
    try {
      const bytes = Uint8Array.from(atob(hash), (c) => c.charCodeAt(0));
      url = thumbHashToDataURL(bytes);
    } catch {
      return undefined;
    }
    if (cache.size > 5000) cache.clear();
    cache.set(hash, url);
  }
  return url;
}
