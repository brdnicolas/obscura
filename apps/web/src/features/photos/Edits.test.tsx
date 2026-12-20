import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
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
