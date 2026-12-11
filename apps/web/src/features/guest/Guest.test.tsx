import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

const KEY = 'Lnk_abcdefghijklmnop';

function setup(link: { password?: string; allowDownload?: boolean } = {}) {
  const calls: [string, unknown][] = [];
  // No owner session: a guest has none.
  server.use(...bffHandlers({ guestLink: { key: KEY, ...link }, onMutation: (m, b) => calls.push([m, b]) }));
  return calls;
}

describe('guest page', () => {
  it('asks for the password, then shows only the shared album, read-only', async () => {
    const user = userEvent.setup();
    const calls = setup({ password: 'pour-léa' });
    renderApp(`/s/${KEY}`);
    expect(await screen.findByRole('heading', { name: 'Album protégé' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Mot de passe'), 'faux');
    await user.click(screen.getByRole('button', { name: 'Ouvrir' }));
    expect(await screen.findByText('Mot de passe incorrect.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Mot de passe'));
    await user.type(screen.getByLabelText('Mot de passe'), 'pour-léa');
    await user.click(screen.getByRole('button', { name: 'Ouvrir' }));

    expect(
      await screen.findByRole('heading', { name: 'Japon', level: 1 }, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Partagé avec vous')).toBeInTheDocument();
    // Scoped to the link's album, through the guest zone only.
    await waitFor(() =>
      expect(calls).toContainEqual([
        'GET guest buckets',
        expect.objectContaining({ albumId: 'shared-album' }),
      ]),
    );
    // No owner controls.
    for (const name of [/Sélectionner/, /Importer/, /Rechercher/, /Se déconnecter/]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
  });

  it('opens the viewer without favourite or trash, with download only when allowed', async () => {
    const user = userEvent.setup();
    setup({ allowDownload: true });
    renderApp(`/s/${KEY}`);
    const tiles = await screen.findAllByRole('button', { name: /^Photo|^Vidéo/ }, { timeout: 4000 });
    await user.click(tiles[0]!);
    const viewer = await screen.findByRole('dialog', {}, { timeout: 4000 });
    expect(within(viewer).getByRole('button', { name: 'Télécharger l’original' })).toBeInTheDocument();
    expect(within(viewer).queryByRole('button', { name: /favori/i })).not.toBeInTheDocument();
    expect(within(viewer).queryByRole('button', { name: 'Plus d’actions' })).not.toBeInTheDocument();
    await user.keyboard('{Delete}');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('says so when the link does not exist', async () => {
    setup();
    renderApp('/s/Unknown_key_12345');
    expect(await screen.findByRole('heading', { name: 'Lien introuvable' })).toBeInTheDocument();
  });
});
