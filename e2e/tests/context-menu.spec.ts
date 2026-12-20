import { expect, test } from '@playwright/test';
import { isPhone, resetLibrary, signIn, tiles } from './helpers';

test.beforeEach(async ({ page }) => {
  test.skip(isPhone(page), 'Right-click is for computers; phones select with a long press.');
  await resetLibrary(page);
  await signIn(page);
});

test('right-click on a photo favourites it, then trashes two selected photos', async ({ page }) => {
  await tiles(page).first().click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Ajouter aux favoris' }).click();
  await page.goto('/favorites');
  await expect(tiles(page)).toHaveCount(1);

  await page.goto('/');
  await tiles(page).nth(0).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Sélectionner' }).click();
  await tiles(page).nth(1).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Sélectionner' }).click();
  await tiles(page).nth(1).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Mettre 2 éléments à la corbeille' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Mettre à la corbeille' }).click();
  await expect(tiles(page)).toHaveCount(3);
});

test('right-click on a face merges it into someone', async ({ page }) => {
  await page.goto('/people');
  const faces = page.getByRole('list', { name: 'Personnes' }).getByRole('link');
  await expect(faces).toHaveCount(2);
  await page.getByRole('link', { name: 'Sans nom' }).click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Fusionner avec…' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /Léa/ }).click();
  await dialog.getByRole('button', { name: 'Fusionner' }).click();
  await expect(faces).toHaveCount(1);
});

test('right-click adds a photo to an album found by search', async ({ page }) => {
  await tiles(page).first().click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Ajouter à un album…' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('searchbox', { name: 'Rechercher un album' }).fill('fam');
  await dialog
    .getByRole('option')
    .getByRole('button', { name: /Famille/ })
    .click();
  await dialog.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.goto('/albums?path=Famille');
  await expect(tiles(page)).toHaveCount(3);
});

test('removes several faces at once', async ({ page }) => {
  await page.goto('/people');
  await expect(page.getByRole('list', { name: 'Personnes' }).getByRole('link')).toHaveCount(2);
  await page.getByRole('button', { name: 'Sélectionner' }).click();
  await page.getByRole('button', { name: 'Léa' }).click();
  await page.getByRole('button', { name: 'Sans nom' }).click();
  await page.getByRole('button', { name: 'Retirer des personnes' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Retirer' }).click();
  await expect(page.getByText('Aucun visage reconnu pour le moment.')).toBeVisible();
});
