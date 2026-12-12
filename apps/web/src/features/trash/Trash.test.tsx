import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

const LIBRARY = {
  '2024-04-01': [
    { id: 'kept', takenAt: '2024-04-12T10:00:00', isFavorite: true },
    { id: 'plain', takenAt: '2024-04-11T10:00:00' },
    { id: 'gone1', takenAt: '2024-04-10T10:00:00', isTrashed: true },
    { id: 'gone2', takenAt: '2024-04-09T10:00:00', isTrashed: true },
  ],
};
const tiles = () => screen.findAllByRole('button', { name: /^(Photo|Vidéo), / });

describe('trash', () => {
  it('lists only trashed photos, restores a selection and empties the rest after confirmation', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    server.use(
      ...bffHandlers({ authenticated: true, library: LIBRARY, onMutation: (m, b) => calls.push([m, b]) }),
    );
    renderApp('/trash');
    expect(await screen.findByRole('heading', { level: 1, name: 'Corbeille' })).toBeInTheDocument();
    expect(await tiles()).toHaveLength(2);
    expect(
      screen.getByText('Les éléments sont supprimés définitivement après 30 jours.'),
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Sélectionner' })[0]!);
    await user.click((await tiles())[0]!);
    const bar = screen.getByRole('toolbar', { name: /sélection/i });
    await user.click(within(bar).getByRole('button', { name: 'Restaurer' }));
    await waitFor(() => expect(calls).toContainEqual(['POST /trash/restore/assets', { ids: ['gone1'] }]));

    await user.click(screen.getAllByRole('button', { name: 'Vider la corbeille' })[0]!);
    const dialog = await screen.findByRole('dialog', { name: /Vider la corbeille/ });
    expect(within(dialog).getByText(/irréversible/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer définitivement' }));
    await waitFor(() => expect(calls).toContainEqual(['POST /trash/empty', undefined]));
  });

  it('deletes a photo for good from the viewer, never from the library', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    server.use(
      ...bffHandlers({ authenticated: true, library: LIBRARY, onMutation: (m, b) => calls.push([m, b]) }),
    );
    renderApp('/trash?asset=gone1');
    await user.click(await screen.findByRole('button', { name: 'Plus d’actions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Supprimer définitivement' }));
    const dialog = await screen.findByRole('dialog', { name: 'Supprimer définitivement cet élément ?' });
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer définitivement' }));
    await waitFor(() => expect(calls).toContainEqual(['DELETE', { ids: ['gone1'], force: true }]));
  });
});

describe('favourites', () => {
  it('shows only the photos with a heart', async () => {
    server.use(...bffHandlers({ authenticated: true, library: LIBRARY }));
    renderApp('/favorites');
    expect(await screen.findByRole('heading', { level: 1, name: 'Favoris' })).toBeInTheDocument();
    expect(await tiles()).toHaveLength(1);
  });
});
