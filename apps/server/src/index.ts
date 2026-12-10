import { serve } from '@hono/node-server';
import { verify } from '@node-rs/argon2';
import {
  createImmichClient,
  formatVersion,
  isSupportedVersion,
  SUPPORTED_IMMICH_VERSION,
} from '@obscura/immich-adapter';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig(process.env);
const app = createApp({
  config,
  verifyPassword: (password) => verify(config.ownerPasswordHash, password),
});

async function checkImmichVersion() {
  const immich = createImmichClient({ baseUrl: `${config.immichUrl}/api`, apiKey: config.immichApiKey });
  try {
    const version = await immich.getServerVersion();
    if (!isSupportedVersion(version)) {
      console.warn(
        `⚠ Immich ${formatVersion(version)} detected; Obscura is tested against ${formatVersion(SUPPORTED_IMMICH_VERSION)}.`,
      );
    } else {
      console.log(`✓ Immich ${formatVersion(version)} at ${config.immichUrl}`);
    }
  } catch (error) {
    console.warn(`⚠ Cannot reach Immich at ${config.immichUrl}: ${(error as Error).message}`);
  }
}

serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`Obscura listening on http://localhost:${port}`);
  void checkImmichVersion();
});
