import { expect, test, type Page } from '@playwright/test';
import { isPhone, resetLibrary, signIn, tiles } from './helpers';

test.beforeEach(async ({ page }) => {
  await resetLibrary(page);
});

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Actions sur la sélection' });

test('drag a rectangle over photos to select them, as on the desktop', async ({ page }) => {
  test.skip(isPhone(page), 'A mouse gesture: phones select by tapping.');
  await signIn(page);
  await expect(tiles(page)).toHaveCount(5);
  const first = await tiles(page).nth(0).boundingBox();
  const third = await tiles(page).nth(2).boundingBox();
  if (!first || !third) throw new Error('tiles not laid out');
  // From the gap left of the first tile to the middle of the third.
  await page.mouse.move(first.x - 4, first.y + 4);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2, { steps: 4 });
  await page.mouse.move(third.x + third.width / 2, third.y + third.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(bar(page).getByText('3 sélectionnées')).toBeVisible();
  // The click that ends the drag did not open the viewer.
  await expect(page.getByRole('dialog', { name: 'Visionneuse' })).toBeHidden();
});

test('turn a photo from the viewer', async ({ page }) => {
  await signIn(page);
  await tiles(page).first().click();
  const viewer = page.getByRole('dialog', { name: 'Visionneuse' });
  await expect(viewer).toBeVisible();
  await viewer.getByRole('button', { name: 'Plus d’actions' }).click();
  const turn = page.getByRole('menuitem', { name: 'Pivoter à droite' });
  await expect(turn).toBeVisible();
  const done = page.waitForResponse(
    (r) => r.url().includes('/edits') && r.request().method() === 'PUT' && r.ok(),
  );
  await turn.click();
  await done;
  await expect(viewer).toBeVisible();
});

test('the map lists the photos with a place', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await signIn(page, '/map');
  await expect(page.getByText('4 photos localisées')).toBeVisible();
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible();
  // MapLibre's worker must load from the build (it looks for it next to its own file otherwise).
  await page.waitForTimeout(1000);
  expect(errors.filter((e) => /worker/i.test(e))).toEqual([]);
});

test('resolve duplicates: keep one, the other goes to the trash', async ({ page }) => {
  await signIn(page, '/duplicates');
  const group = page.getByRole('listitem', { name: '2 photos semblables' });
  await expect(group).toBeVisible();
  await group.getByRole('button', { name: 'Mettre 1 photo à la corbeille' }).click();
  await expect(page.getByText(/Aucun doublon/)).toBeVisible();
  await page.goto('/');
  await expect(tiles(page)).toHaveCount(4);
});

test('delete every duplicate at once, from the header or the phone menu', async ({ page }) => {
  await signIn(page, '/duplicates');
  await expect(page.getByRole('listitem', { name: '2 photos semblables' })).toBeVisible();
  if (isPhone(page)) {
    await page.getByRole('button', { name: 'Plus d’options' }).click();
    await page.getByRole('menuitem', { name: 'Supprimer tous les doublons' }).click();
  } else {
    await page.getByRole('button', { name: 'Supprimer tous les doublons' }).click();
  }
  const dialog = page.getByRole('dialog', { name: 'Mettre 1 doublon à la corbeille ?' });
  await dialog.getByRole('button', { name: 'Supprimer 1 doublon' }).click();
  await expect(page.getByText(/Aucun doublon/)).toBeVisible();
  await page.goto('/');
  await expect(tiles(page)).toHaveCount(4);
});

test('add a face Immich missed: draw a box on the photo and pick the person', async ({ page }) => {
  await signIn(page);
  await tiles(page).nth(3).click();
  const viewer = page.getByRole('dialog', { name: 'Visionneuse' });
  await expect(viewer).toBeVisible();
  await viewer.getByRole('button', { name: 'Plus d’actions' }).click();
  await page.getByRole('menuitem', { name: 'Ajouter un visage' }).click();
  const layer = page.getByTestId('face-layer');
  await expect(layer.getByRole('status')).toBeVisible();

  const box = await layer.boundingBox();
  if (!box) throw new Error('photo not laid out');
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.5, { steps: 5 });
  await page.mouse.up();

  const pick = page.getByRole('dialog', { name: 'Qui est sur ce visage ?' });
  await pick.getByRole('option').filter({ hasText: 'Léa' }).getByRole('button').click();
  await pick.getByRole('button', { name: 'Attribuer' }).click();
  await expect(pick).toBeHidden();
  // The info panel opens on the new face.
  await expect(
    viewer.getByRole('list', { name: 'Visages' }).getByRole('button', { name: 'Actions pour Léa' }),
  ).toBeVisible();
});

test('add a location from the right-click menu', async ({ page, isMobile }) => {
  test.skip(isMobile, 'right-click is for computers');
  await signIn(page);
  const tile = tiles(page).nth(3);
  await tile.click({ button: 'right' });
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem', { name: /Pivoter/ })).toHaveCount(0);
  await menu.getByRole('menuitem', { name: 'Ajouter une localisation' }).click();
  const dialog = page.getByRole('dialog', { name: 'Où a été prise cette photo ?' });
  await dialog.getByRole('searchbox').fill('par');
  await dialog.getByRole('button', { name: /Paris/ }).click();
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/api/assets') && r.request().method() === 'PUT' && r.ok(),
  );
  await dialog.getByRole('button', { name: 'Placer ici' }).click();
  await saved;
  await expect(dialog).toBeHidden();
  await tile.click();
  await page.keyboard.press('i');
  await expect(page.getByRole('dialog', { name: 'Visionneuse' }).getByText(/Paris/)).toBeVisible();
});

test('photos slide one into the other under the finger', async ({ page }) => {
  await signIn(page);
  await tiles(page).nth(1).click();
  const stage = page.getByTestId('viewer-stage');
  const box = await stage.boundingBox();
  if (!box) throw new Error('viewer not laid out');
  const shown = stage.getByRole('img', { name: /avril/ });
  await expect(shown).toBeVisible();
  const src = await shown.getAttribute('src');
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.8, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, y, { steps: 8 });
  // Half way, both photos are on screen: this one leaving, the next one arriving.
  const lefts = await stage
    .locator('img[src*="size=preview"]')
    .evaluateAll((all) => all.map((img) => img.getBoundingClientRect().left / window.innerWidth));
  expect(lefts.some((x) => x < -0.4 && x > -0.6)).toBe(true);
  expect(lefts.some((x) => x > 0.4 && x < 0.65)).toBe(true);
  await page.mouse.up();
  await expect(shown).not.toHaveAttribute('src', src ?? '');
  await expect.poll(async () => Math.round((await shown.boundingBox())?.x ?? -1)).toBe(Math.round(box.x));
});
