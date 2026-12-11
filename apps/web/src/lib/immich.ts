import { createImmichClient, type ImmichClient } from '@obscura/immich-adapter';
import i18n from 'i18next';

const language = () => i18n.language || 'fr';

/** The owner's client: talks to the BFF proxy, which adds the API key. */
const owner = createImmichClient({ baseUrl: '/api', language });

/**
 * The client every screen uses. A live binding: the guest page swaps it for a client bound to its
 * shared link (`/guest-api/<key>`, no API key involved) while it is on screen, so the grid and the
 * viewer work unchanged. Read it at call time (`immich.x()`), never copy it.
 */
export let immich: ImmichClient = owner;

/** Points every screen at a shared link; returns how to go back to the owner's client. */
export function bindGuestClient(key: string): () => void {
  immich = createImmichClient({ baseUrl: `/guest-api/${encodeURIComponent(key)}`, language });
  return () => {
    immich = owner;
  };
}
