import { expect, test } from '@playwright/test';
import { resetLibrary, signIn, tiles } from './helpers';

test.beforeEach(async ({ page }) => {
  await resetLibrary(page);
  await signIn(page, '/albums');
});

test('reads folders from album names and shows a folder with its sub-albums photos', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Albums', level: 1 })).toBeVisible();
  // "Voyages/Japon" becomes a "Voyages" folder next to "Famille".
  await expect(page.getByRole('link', { name: /^Famille/ })).toBeVisible();
  await page.getByRole('link', { name: /^Voyages/ }).click();

  await expect(page).toHaveURL(/path=Voyages/);
  await expect(page.getByRole('heading', { name: 'Voyages', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Japon/ })).toBeVisible();
  await expect(tiles(page)).toHaveCount(3);
});

test('creates an album in place', async ({ page }) => {
  await page.getByRole('button', { name: 'Nouvel album' }).click();
  await page.getByRole('textbox').fill('Été 2025');
  await page.keyboard.press('Enter');
  // The new album opens; it is still there after a reload, and listed with the others.
  await expect(page.getByRole('heading', { name: 'Été 2025', level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Été 2025', level: 1 })).toBeVisible();
  await page.goto('/albums');
  await expect(page.getByRole('link', { name: /^Été 2025/ })).toBeVisible();
});
