import { createImmichClient } from '@obscura/immich-adapter';

/** Browser-side client: talks to the BFF proxy, which adds the API key. */
export const immich = createImmichClient({ baseUrl: '/api' });
