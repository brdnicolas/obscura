import { expect, test } from '@playwright/test';
import { isPhone, resetLibrary, signIn, tiles } from './helpers';

test.beforeEach(async ({ page }) => resetLibrary(page));

test('shares an album behind a password; the guest sees only that album', async ({ page, browser }) => {
  await signIn(page, '/albums?path=Voyages%2FJapon');
  await expect(tiles(page)).toHaveCount(3);
  if (isPhone(page)) await page.getByRole('button', { name: 'Plus d’options' }).click();
  else await page.getByRole('button', { name: 'Actions sur l’album' }).click();
  await page.getByRole('menuitem', { name: 'Partager…' }).click();

  const dialog = page.getByRole('dialog', { name: /Partager/ });
  await dialog.getByLabel('Mot de passe').fill('mot-de-passe-invite');
  await dialog.getByRole('button', { name: 'Créer et copier le lien' }).click();
  await expect(dialog.getByRole('button', { name: 'Révoquer le lien' })).toBeVisible();

  // The link key, as Immich (here the fake) knows it.
  const links = (await (
    await page.request.get('http://127.0.0.1:2399/api/shared-links', {
      headers: { 'x-api-key': 'e2e-owner-api-key' },
    })
  ).json()) as { key: string }[];
  const key = links[0]?.key ?? '';
  expect(key).not.toBe('');

  // A guest: a fresh browser, no owner session.
  const guestContext = await browser.newContext({
    ...(isPhone(page) ? { viewport: page.viewportSize(), isMobile: true, hasTouch: true } : {}),
    serviceWorkers: 'block',
  });
  const guest = await guestContext.newPage();
  await guest.goto(`/s/${key}`);
  await expect(guest.getByRole('heading', { name: 'Album protégé' })).toBeVisible();
  await guest.getByLabel('Mot de passe').fill('wrong');
  await guest.getByRole('button', { name: 'Ouvrir' }).click();
  await expect(guest.getByText('Mot de passe incorrect.')).toBeVisible();
  await guest.getByLabel('Mot de passe').fill('mot-de-passe-invite');
  await guest.getByRole('button', { name: 'Ouvrir' }).click();

  await expect(guest.getByText('Partagé avec vous')).toBeVisible();
  await expect(guest.getByRole('heading', { name: 'Japon' })).toBeVisible();
  await expect(tiles(guest)).toHaveCount(3);
  for (const name of [/Sélect/, /Importer/, /Rechercher/, /Se déconnecter/])
    await expect(guest.getByRole('button', { name })).toHaveCount(0);

  // A photo outside the album, and the owner API, stay closed to the guest.
  const outside = await guest.request.get(`/guest-api/${key}/assets/00000000-0000-4000-8000-000000000004`);
  expect(outside.ok()).toBe(false);
  expect((await guest.request.get('/api/albums')).status()).toBe(401);
  await guestContext.close();
});
