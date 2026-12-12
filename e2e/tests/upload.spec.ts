import { expect, test } from '@playwright/test';
import { resetLibrary, signIn, tiles } from './helpers';

/** A 1×1 PNG: real image bytes, so the checksum is stable between the two imports. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test.beforeEach(async ({ page }) => {
  await resetLibrary(page);
  await signIn(page);
});

test('imports a photo, then recognises it as a duplicate', async ({ page }) => {
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({ name: 'plage.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByText('Importée')).toBeVisible();
  await expect(tiles(page)).toHaveCount(6);

  await input.setInputFiles({ name: 'plage-copie.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByText('Déjà dans la bibliothèque')).toBeVisible();
  await expect(tiles(page)).toHaveCount(6);
});
