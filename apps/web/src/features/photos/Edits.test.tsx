import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { LEA, SAM, bffHandlers, server } from '../../test/server';

function signedIn() {
  const calls: [string, unknown][] = [];
  server.use(...bffHandlers({ authenticated: true, onMutation: (m, b) => calls.push([m, b]) }));
  return calls;
}

const KYOTO = 'Photo, 12 avril 2024, Kyoto';

describe('turning photos', () => {
  it('turns the selection with R, and back with ⇧R (which clears the edit)', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/');
    await user.keyboard('{Meta>}');
    await user.click(await screen.findByRole('button', { name: KYOTO }));
    await user.keyboard('{/Meta}');

    await user.keyboard('r');
    await waitFor(
      () =>
        expect(calls).toContainEqual([
          'PUT /assets/p3/edits',
          { edits: [{ action: 'rotate', parameters: { angle: 90 } }] },
        ]),
      { timeout: 3000 },
    );
    // Waits for Immich's new thumbnail before the next turn.
    await waitFor(() => expect(screen.queryByText('Rotation…')).toBeNull(), { timeout: 3000 });
    await user.keyboard('{Shift>}R{/Shift}');
    await waitFor(() => expect(calls).toContainEqual(['DELETE /assets/p3/edits', undefined]), {
      timeout: 3000,
    });
  });

  it('turns, dates and files a photo from the viewer with its keys', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/?asset=p1');
    const viewer = await screen.findByRole('dialog', { name: 'Visionneuse' });
    await within(viewer).findByRole('button', { name: 'Ajouter aux favoris' });

    await user.keyboard('a');
    expect(await screen.findByRole('dialog', { name: 'Ajouter à un album' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Ajouter à un album' })).toBeNull());

    await user.keyboard('d');
    expect(await screen.findByRole('dialog', { name: /date/i })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.keyboard('r');
    await waitFor(() => expect(calls.some(([m]) => m === 'PUT /assets/p1/edits')).toBe(true), {
      timeout: 3000,
    });
    expect(screen.getByRole('dialog', { name: 'Visionneuse' })).toBeInTheDocument();
  });
});

describe('faces on a photo', () => {
  it('gives a face to someone else, then removes another face', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/?asset=p1');
    await screen.findByRole('dialog', { name: 'Visionneuse' });
    await user.keyboard('i');
    const faces = await screen.findByRole('list', { name: 'Visages' });

    await user.click(within(faces).getByRole('button', { name: 'Actions pour Léa' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Ce n’est pas cette personne…' }));
    const pick = await screen.findByRole('dialog', { name: 'Ce visage n’est pas Léa' });
    const options = within(pick).getAllByRole('option');
    expect(options).toHaveLength(1);
    await user.click(within(options[0] as HTMLElement).getByRole('button'));
    await user.click(within(pick).getByRole('button', { name: 'Attribuer' }));
    await waitFor(() => expect(calls).toContainEqual([`PUT /faces/${SAM}`, { id: `face-p1-${LEA}` }]));

    const unnamed = await within(faces).findAllByRole('button', { name: /^Actions pour/ });
    await user.click(unnamed[1] as HTMLElement);
    await user.click(await screen.findByRole('menuitem', { name: 'Retirer ce visage' }));
    const confirm = await screen.findByRole('dialog', { name: 'Retirer ce visage ?' });
    await user.click(within(confirm).getByRole('button', { name: 'Retirer' }));
    await waitFor(() => expect(calls).toContainEqual([`DELETE /faces/face-p1-${SAM}`, { force: false }]));
  });
});

describe('adding a face by hand', () => {
  it('draws a box on the photo with P and gives it to a new person', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/?asset=m1');
    await screen.findByRole('dialog', { name: 'Visionneuse' });
    await user.keyboard('p');
    const layer = await screen.findByTestId('face-layer');
    expect(within(layer).getByRole('status')).toHaveTextContent('Tracez un cadre autour du visage');
    // jsdom lays nothing out: the photo is 1000 × 750 at the top left.
    vi.spyOn(layer, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 1000,
      height: 750,
      right: 1000,
      bottom: 750,
      x: 0,
      y: 0,
    } as DOMRect);
    fireEvent.pointerDown(layer, { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(layer, { clientX: 200, clientY: 180, pointerId: 1 });
    fireEvent.pointerUp(layer, { clientX: 300, clientY: 250, pointerId: 1 });

    const pick = await screen.findByRole('dialog', { name: 'Qui est sur ce visage ?' });
    await user.type(within(pick).getByRole('searchbox'), 'Inès');
    await user.click(within(pick).getByRole('button', { name: /Nouvelle personne « Inès »/ }));
    await user.click(within(pick).getByRole('button', { name: 'Attribuer' }));
    await waitFor(() =>
      expect(calls).toContainEqual([
        'POST /faces',
        {
          assetId: 'm1',
          personId: 'new-person-2',
          imageWidth: 4000,
          imageHeight: 3000,
          x: 400,
          y: 400,
          width: 800,
          height: 600,
        },
      ]),
    );
    expect(calls).toContainEqual(['POST /people', { name: 'Inès' }]);
    expect(screen.getByRole('dialog', { name: 'Visionneuse' })).toBeInTheDocument();
  });

  it('Escape stops drawing without closing the viewer; a face hovered in the panel shows its box', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/?asset=p1');
    await screen.findByRole('dialog', { name: 'Visionneuse' });
    await user.keyboard('p');
    await screen.findByTestId('face-layer');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByTestId('face-layer')).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Visionneuse' })).toBeInTheDocument();

    await user.keyboard('i');
    const faces = await screen.findByRole('list', { name: 'Visages' });
    await user.hover(within(faces).getByRole('button', { name: 'Actions pour Léa' }));
    const layer = await screen.findByTestId('face-layer');
    expect(layer.children).toHaveLength(1);
    await user.click(within(faces).getByRole('button', { name: /Ajouter un visage/ }));
    expect(within(await screen.findByTestId('face-layer')).getByRole('status')).toHaveTextContent(
      'Tracez un cadre',
    );
  });
});

describe('sliding between photos', () => {
  it('draws the neighbours, and a swipe keeps the image already on screen', async () => {
    signedIn();
    renderApp('/?asset=p1');
    const viewer = await screen.findByRole('dialog', { name: 'Visionneuse' });
    const stage = within(viewer).getByTestId('viewer-stage');
    // jsdom has no pointer capture.
    stage.setPointerCapture = () => undefined;
    const preview = (id: string) =>
      stage.querySelector<HTMLImageElement>(`img[src*="/assets/${id}/thumbnail?size=preview"]`);
    // p1 is the last photo of April, m2 the first of March.
    await waitFor(() => expect(preview('m2')).not.toBeNull());
    const image = preview('m2');
    expect(image?.closest('[aria-hidden]')).not.toBeNull();

    fireEvent.pointerDown(stage, { button: 0, clientX: 300, clientY: 200, pointerId: 1 });
    fireEvent.pointerMove(stage, { clientX: 200, clientY: 200, pointerId: 1 });
    fireEvent.pointerMove(stage, { clientX: 20, clientY: 200, pointerId: 1 });
    fireEvent.pointerUp(stage, { clientX: 20, clientY: 200, pointerId: 1 });
    await waitFor(() => expect(preview('m2')?.closest('[aria-hidden]')).toBeNull());
    // The very same element: not mounted again, so not loaded again.
    expect(preview('m2')).toBe(image);
  });
});

describe('album covers', () => {
  it('uses a right-clicked photo, or the selected one with C, as the album cover', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/albums?path=Voyages/Japon/Tokyo');
    fireEvent.contextMenu(await screen.findByRole('button', { name: KYOTO }));
    await user.click(await screen.findByRole('menuitem', { name: 'Utiliser comme couverture' }));
    await waitFor(() => expect(calls).toContainEqual(['PATCH /albums/a2', { albumThumbnailAssetId: 'p3' }]));

    await user.keyboard('{Meta>}');
    await user.click(screen.getByRole('button', { name: 'Photo, 3 avril 2024, Tokyo' }));
    await user.keyboard('{/Meta}');
    await user.keyboard('c');
    await waitFor(() => expect(calls).toContainEqual(['PATCH /albums/a2', { albumThumbnailAssetId: 'p1' }]));
  });
});

describe('locations', () => {
  it('right-click places a photo in a town found by name (no rotation in that menu)', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/');
    fireEvent.contextMenu(await screen.findByRole('button', { name: KYOTO }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).queryByRole('menuitem', { name: /Pivoter/ })).toBeNull();
    await user.click(within(menu).getByRole('menuitem', { name: 'Ajouter une localisation' }));

    const dialog = await screen.findByRole('dialog', { name: 'Où a été prise cette photo ?' });
    await user.type(within(dialog).getByRole('searchbox'), 'Ly');
    await user.click(await within(dialog).findByRole('button', { name: /Lyon.*Rhône/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Placer ici' }));
    await waitFor(() =>
      expect(calls).toContainEqual(['PUT', { ids: ['p3'], latitude: 45.76, longitude: 4.83 }]),
    );
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Où a été prise/ })).toBeNull());
  });

  it('L places the whole selection; an unknown name says so', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/');
    await user.keyboard('{Meta>}');
    await user.click(await screen.findByRole('button', { name: KYOTO }));
    await user.click(screen.getByRole('button', { name: 'Photo, 3 avril 2024, Tokyo' }));
    await user.keyboard('{/Meta}');
    await user.keyboard('l');
    const dialog = await screen.findByRole('dialog', { name: 'Où ont été prises ces 2 photos ?' });
    const field = within(dialog).getByRole('searchbox');
    await user.type(field, 'Zz');
    expect(await within(dialog).findByText('Aucun lieu de ce nom')).toBeInTheDocument();
    await user.clear(field);
    await user.type(field, 'Lis');
    await user.dblClick(await within(dialog).findByRole('button', { name: /Lisbonne/ }));
    await waitFor(() =>
      expect(calls).toContainEqual(['PUT', { ids: ['p3', 'p1'], latitude: 38.72, longitude: -9.14 }]),
    );
  });
});
