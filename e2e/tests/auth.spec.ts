import { expect, test } from '@playwright/test';
import { isPhone, PASSWORD, resetLibrary, tiles } from './helpers';

test.beforeEach(async ({ page }) => resetLibrary(page));

test('signs in, shows the library, signs out', async ({ page }) => {
  // The owner API key must never reach the browser, in any response.
  const leaks: string[] = [];
  page.on('response', async (response) => {
    const type = response.headers()['content-type'] ?? '';
    if (!/json|html|javascript/.test(type)) return;
    const body = await response.text().catch(() => '');
    if (body.includes('e2e-owner-api-key')) leaks.push(response.url());
  });

  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('Mot de passe').fill('not-the-password');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('Mot de passe incorrect.')).toBeVisible();

  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: 'Photos', level: 1 })).toBeVisible();
  await expect(tiles(page)).toHaveCount(5);

  if (isPhone(page)) {
    await page.getByRole('button', { name: 'Plus d’options' }).click();
    await page.getByRole('menuitem', { name: 'Se déconnecter' }).click();
  } else {
    // The sidebar slides in when the pointer touches the left edge.
    await page.mouse.move(200, 400);
    await page.mouse.move(1, 400, { steps: 10 });
    const signOut = page.getByRole('button', { name: 'Se déconnecter' });
    await expect(signOut).toBeInViewport();
    await signOut.click();
  }
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  expect(leaks).toEqual([]);
});
