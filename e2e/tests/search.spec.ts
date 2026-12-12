import { expect, test, type Page } from '@playwright/test';
import { isPhone, resetLibrary, signIn, tiles } from './helpers';

test.beforeEach(async ({ page }) => {
  await resetLibrary(page);
  await signIn(page);
});

async function openSearch(page: Page) {
  // Computer: the field in the header; phone: the capsule of the bottom bar.
  const opener = isPhone(page)
    ? page.getByRole('button', { name: 'Rechercher' }).last()
    : page.getByRole('main').getByRole('button', { name: 'Rechercher' });
  await opener.click();
  const palette = page.getByRole('dialog', { name: 'Rechercher' });
  await expect(palette).toBeVisible();
  return palette;
}

test('finds photos from a description', async ({ page }) => {
  const palette = await openSearch(page);
  await palette.getByRole('combobox', { name: 'Rechercher dans vos photos' }).fill('temple');
  await page.keyboard.press('Enter');
  // Smart search keeps Immich's order: the two temples come first.
  const results = tiles(palette);
  await expect(results.first()).toBeVisible();
  await results.first().click();
  await expect(page.getByRole('dialog', { name: 'Visionneuse' })).toBeVisible();
});

test('turns a typed place into a filter', async ({ page }) => {
  const palette = await openSearch(page);
  await palette.getByRole('combobox', { name: 'Rechercher dans vos photos' }).fill('Kyo');
  await palette.getByRole('option', { name: /Kyoto/ }).first().click();
  await expect(tiles(palette)).toHaveCount(2);
});
