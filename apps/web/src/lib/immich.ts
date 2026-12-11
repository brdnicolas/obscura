import { createImmichClient } from '@obscura/immich-adapter';
import i18n from 'i18next';

/**
 * Browser-side client: talks to the BFF proxy, which adds the API key. Searches are sent in the
 * interface's language, for multilingual CLIP models.
 */
export const immich = createImmichClient({ baseUrl: '/api', language: () => i18n.language || 'fr' });
