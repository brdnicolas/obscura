import { expect, test } from '@playwright/test';
import { resetLibrary, signIn, tiles } from './helpers';

test.beforeEach(async ({ page }) => {
  await resetLibrary(page);
  await signIn(page);
});

test('opens a photo, moves to the next one across months, favourites it, closes', async ({ page }) => {
  await tiles(page).first().click();
  const viewer = page.getByRole('dialog', { name: 'Visionneuse' });
  await expect(viewer).toBeVisible();
  await expect(page).toHaveURL(/asset=00000000-0000-4000-8000-000000000001/);

  // Three April photos, then March: the arrows run across the month boundary.
  for (const n of [2, 3, 4]) {
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(new RegExp(`asset=00000000-0000-4000-8000-00000000000${n}`));
  }

  await viewer.getByRole('button', { name: 'Ajouter aux favoris' }).click();
  await expect(viewer.getByRole('button', { name: 'Retirer des favoris' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(page).not.toHaveURL(/asset=/);
  await expect(tiles(page)).toHaveCount(5);
});

test('puts a photo in the trash after confirmation', async ({ page }) => {
  await tiles(page).first().click();
  const viewer = page.getByRole('dialog', { name: 'Visionneuse' });
  await viewer.getByRole('button', { name: 'Plus d’actions' }).click();
  await page.getByRole('menuitem', { name: 'Mettre à la corbeille' }).click();
  await page.getByRole('button', { name: 'Mettre à la corbeille' }).click();
  // Like Photos, the viewer moves on to the next photo.
  await expect(page).toHaveURL(/asset=00000000-0000-4000-8000-000000000002/);
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(tiles(page)).toHaveCount(4);
});

test('restores a photo from the trash, back in the library', async ({ page }) => {
  await tiles(page).first().click();
  const viewer = page.getByRole('dialog', { name: 'Visionneuse' });
  await viewer.getByRole('button', { name: 'Plus d’actions' }).click();
  await page.getByRole('menuitem', { name: 'Mettre à la corbeille' }).click();
  await page.getByRole('button', { name: 'Mettre à la corbeille' }).click();
  await expect(page).toHaveURL(/asset=00000000-0000-4000-8000-000000000002/);

  await page.goto('/trash');
  await expect(page.getByRole('heading', { name: 'Corbeille', level: 1 })).toBeVisible();
  await expect(tiles(page)).toHaveCount(1);
  await tiles(page).first().click();
  await viewer.getByRole('button', { name: 'Restaurer' }).click();
  await expect(viewer).toBeHidden();
  await expect(page.getByText('La corbeille est vide.')).toBeVisible();

  await page.goto('/');
  await expect(tiles(page)).toHaveCount(5);
});
