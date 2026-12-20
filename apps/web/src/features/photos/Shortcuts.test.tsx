import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

const ALL = ['p3', 'v2', 'p1', 'm2', 'm1'];

function signedIn() {
  const calls: [string, unknown][] = [];
  server.use(...bffHandlers({ authenticated: true, onMutation: (m, b) => calls.push([m, b]) }));
  return calls;
}

const bar = () => screen.getByRole('toolbar', { name: 'Actions sur la sélection' });

/** ⌘-clicks photos into a selection. */
async function pick(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  await user.keyboard('{Meta>}');
  for (const name of names) await user.click(await screen.findByRole('button', { name }));
  await user.keyboard('{/Meta}');
}

afterEach(() => vi.unstubAllGlobals());

describe('keyboard in the photo grid', () => {
  it('selects everything with ⌘A, favourites with F, trashes with Delete, leaves with Escape', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/');
    await screen.findByRole('button', { name: 'Photo, 12 avril 2024, Kyoto' });
    await user.keyboard('{Meta>}a{/Meta}');
    await waitFor(() => expect(within(bar()).getByText('5 sélectionnées')).toBeInTheDocument());

    await user.keyboard('f');
    await waitFor(() => expect(calls).toContainEqual(['PUT', { ids: ALL, isFavorite: true }]));

    await user.keyboard('{Backspace}');
    const confirm = await screen.findByRole('dialog', { name: 'Mettre 5 éléments à la corbeille ?' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(confirm).not.toBeInTheDocument());
    // Escape closed the dialog only: the selection is still there.
    expect(within(bar()).getByText('5 sélectionnées')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('toolbar', { name: 'Actions sur la sélection' })).toBeNull();
    expect(calls.some(([m]) => m === 'DELETE')).toBe(false);
  });

  it('lists every shortcut on "?"', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/');
    await screen.findByRole('button', { name: 'Photo, 12 avril 2024, Kyoto' });
    await user.keyboard('?');
    const sheet = await screen.findByRole('dialog', { name: 'Raccourcis clavier' });
    expect(within(sheet).getByText('Tout sélectionner')).toBeInTheDocument();
    expect(within(sheet).getByText('Rechercher')).toBeInTheDocument();
  });
});

describe('acting on a selection', () => {
  it('shifts the dates of several photos, keeping their order, or gives them one date', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/');
    await pick(user, 'Photo, 12 avril 2024, Kyoto', 'Photo, 3 avril 2024, Tokyo');
    await user.click(within(bar()).getByRole('button', { name: 'Plus d’actions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Modifier la date…' }));

    const dialog = await screen.findByRole('dialog', { name: 'Modifier la date de 2 éléments' });
    expect(within(dialog).getByText(/Le plus ancien : .*3 avril 2024/)).toBeInTheDocument();
    const field = within(dialog).getByLabelText('Nouvelle date du plus ancien');
    expect(field).toHaveValue('2024-04-03T09:00');
    expect(within(dialog).getByRole('button', { name: 'Modifier' })).toBeDisabled();
    fireEvent.change(field, { target: { value: '2024-04-05T10:30' } });
    expect(within(dialog).getByText(/décalés de \+2/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Modifier' }));
    await waitFor(() =>
      expect(calls).toContainEqual(['PUT', { ids: ['p3', 'p1'], dateTimeRelative: 2 * 1440 + 90 }]),
    );
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(screen.queryByRole('toolbar', { name: 'Actions sur la sélection' })).toBeNull();

    await pick(user, 'Photo, 20 mars 2024', 'Photo, 2 mars 2024, Paris');
    await user.click(within(bar()).getByRole('button', { name: 'Plus d’actions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Modifier la date…' }));
    const again = await screen.findByRole('dialog', { name: 'Modifier la date de 2 éléments' });
    await user.click(within(again).getByRole('radio', { name: 'Même date' }));
    fireEvent.change(within(again).getByLabelText('Nouvelle date'), {
      target: { value: '2020-01-01T08:00' },
    });
    await user.click(within(again).getByRole('button', { name: 'Modifier' }));
    await waitFor(() =>
      expect(calls).toContainEqual([
        'PUT',
        { ids: ['m2', 'm1'], dateTimeOriginal: expect.stringMatching(/^2020-01-01T08:00:00[+-]\d\d:\d\d$/) },
      ]),
    );
  });

  it('downloads several originals as a zip and adds them to an album', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:zip'), revokeObjectURL: vi.fn() }),
    );
    const calls = signedIn();
    renderApp('/');
    await pick(user, 'Photo, 12 avril 2024, Kyoto', 'Photo, 3 avril 2024, Tokyo');
    await user.click(within(bar()).getByRole('button', { name: 'Plus d’actions' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Télécharger les 2 originaux' }));
    await waitFor(() => expect(calls).toContainEqual(['POST /download/archive', { assetIds: ['p3', 'p1'] }]));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());

    await user.click(within(bar()).getByRole('button', { name: 'Ajouter à un album…' }));
    expect(await screen.findByRole('dialog', { name: 'Ajouter 2 éléments à un album' })).toBeInTheDocument();
  });

  it('takes photos out of the open album folder', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/albums?path=Voyages%2FJapon%2FTokyo');
    const tile = await screen.findByRole('button', { name: 'Photo, 12 avril 2024, Kyoto' });
    fireEvent.contextMenu(tile);
    await user.click(await screen.findByRole('menuitem', { name: 'Retirer de l’album' }));
    await waitFor(() => expect(calls).toContainEqual(['DELETE /albums/a2/assets', { ids: ['p3'] }]));
  });
});

describe('keyboard in the faces grid', () => {
  it('selects every face with ⌘A and removes them with Delete', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/people');
    await screen.findByRole('list', { name: 'Personnes' });
    await user.keyboard('{Control>}a{/Control}');
    expect(await screen.findByText('2 sélectionnées')).toBeInTheDocument();
    await user.keyboard('{Delete}');
    expect(await screen.findByRole('dialog', { name: /Retirer 2 personnes/ })).toBeInTheDocument();
  });
});
