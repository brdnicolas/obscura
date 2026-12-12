import { expect, type Locator, type Page } from '@playwright/test';

/** Test-only password of the e2e BFF (its hash is in playwright.config.ts). */
export const PASSWORD = 'obscura-e2e-password';
const FAKE_IMMICH = 'http://127.0.0.1:2399';

/** Every test starts from the seed library. */
export async function resetLibrary(page: Page) {
  const res = await page.request.post(`${FAKE_IMMICH}/__reset`);
  expect(res.status()).toBe(204);
}

/** Signs in through the BFF (the cookie lands in the page's context) and opens a path. */
export async function signIn(page: Page, path = '/') {
  const res = await page.request.post('/auth/login', { data: { password: PASSWORD } });
  expect(res.ok()).toBe(true);
  await page.goto(path);
}

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1440) < 768;

/** The photo tiles of the grid, newest first. */
export const tiles = (page: Page | Locator) => page.getByRole('button', { name: /^(Photo|Vidéo), / });
