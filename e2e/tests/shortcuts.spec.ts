import { expect, test, type Page } from '@playwright/test';
import { isPhone, resetLibrary, signIn, tiles } from './helpers';

test.beforeEach(async ({ page }) => {
  await resetLibrary(page);
  await signIn(page);
});

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Actions sur la sélection' });

test('select everything, then give every photo the same date', async ({ page }) => {
  await expect(tiles(page)).toHaveCount(5);
  if (isPhone(page)) {
    await page.getByRole('button', { name: 'Sélectionner' }).click();
    await tiles(page).first().click();
    await bar(page).getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('menuitem', { name: 'Tout sélectionner' }).click();
  } else {
    await page.keyboard.press('ControlOrMeta+A');
  }
  await expect(bar(page).getByText('5 sélectionnées')).toBeVisible();

  await bar(page).getByRole('button', { name: 'Plus d’actions' }).click();
  await page.getByRole('menuitem', { name: 'Modifier la date…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Modifier la date de 5 éléments' });
  await dialog.getByRole('radio', { name: 'Même date' }).click();
  await dialog.getByLabel('Nouvelle date').fill('2020-01-01T08:00');
  await dialog.getByRole('button', { name: 'Modifier' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: /^(Photo|Vidéo), 1 janvier 2020/ })).toHaveCount(5);
});

test('download several originals as one zip', async ({ page }) => {
  test.skip(isPhone(page), 'Same code on phones; one browser is enough for the file.');
  await expect(tiles(page)).toHaveCount(5);
  await tiles(page)
    .nth(0)
    .click({ modifiers: ['ControlOrMeta'] });
  await tiles(page)
    .nth(1)
    .click({ modifiers: ['ControlOrMeta'] });
  await bar(page).getByRole('button', { name: 'Plus d’actions' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'Télécharger les 2 originaux' }).click();
  expect((await download).suggestedFilename()).toMatch(/^obscura-\d{4}-\d{2}-\d{2}\.zip$/);
});

test('"?" lists the keyboard shortcuts', async ({ page }) => {
  test.skip(isPhone(page), 'Phones have no keyboard shortcuts.');
  await expect(tiles(page)).toHaveCount(5);
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Raccourcis clavier' })).toBeVisible();
});
