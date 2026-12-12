import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests: the real BFF (apps/server/dist) serving the real build (apps/web/dist), in
 * front of a fake Immich (fake-immich/server.ts). Build first: `pnpm build && pnpm e2e`.
 */
const BFF_PORT = 3480;
const IMMICH_PORT = 2399;
export const BASE_URL = `http://127.0.0.1:${BFF_PORT}`;
const root = new URL('..', import.meta.url).pathname;

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Service workers would cache the shell between tests.
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
  ],
  webServer: [
    {
      command: `node ${root}e2e/fake-immich/server.ts`,
      env: { FAKE_IMMICH_PORT: String(IMMICH_PORT) },
      url: `http://127.0.0.1:${IMMICH_PORT}/api/server/version`,
      // 401 without the key: any answer below 404 means it is up.
      reuseExistingServer: false,
      stdout: 'pipe',
    },
    {
      command: `node ${root}apps/server/dist/index.js`,
      url: `${BASE_URL}/auth/session`,
      reuseExistingServer: false,
      env: {
        PORT: String(BFF_PORT),
        IMMICH_URL: `http://127.0.0.1:${IMMICH_PORT}`,
        IMMICH_API_KEY: 'e2e-owner-api-key',
        // Test-only credentials for the fake library (password: see tests/helpers.ts).
        OWNER_PASSWORD_HASH:
          'JGFyZ29uMmlkJHY9MTkkbT0xOTQ1Nix0PTIscD0xJFNaQXFoYkdZQzlpd24wVXE0MXhiZEEkZEhMV1ZtQTg4MTdLd2lDTG1HTzA4NUtzczRNL3I4bmhPRXdMRlg4YzZtMA==',
        SESSION_SECRET: 'e2e-session-secret-not-a-real-one-0123456789',
        // 127.0.0.1, not localhost: plain-http cookies, which WebKit needs.
        PUBLIC_URL: BASE_URL,
        STATIC_DIR: `${root}apps/web/dist`,
      },
      stdout: 'pipe',
    },
  ],
});
