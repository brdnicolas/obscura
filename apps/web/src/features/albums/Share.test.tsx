import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

describe('sharing an album', () => {
  it('creates a read-only link with a password, copies it, then revokes it', async () => {
    const user = userEvent.setup();
    const mutations: [string, unknown][] = [];
    server.use(...bffHandlers({ authenticated: true, onMutation: (m, b) => mutations.push([m, b]) }));
    const clipboard: string[] = [];
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => void clipboard.push(text) },
    });
    renderApp('/albums?path=Famille');
    await screen.findByRole('heading', { name: 'Famille', level: 1 }, { timeout: 4000 });
    await user.click(screen.getByRole('button', { name: 'Actions sur l’album' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Partager…' }));

    const dialog = await screen.findByRole('dialog', { name: 'Partager « Famille »' });
    expect(await within(dialog).findByText('Aucun lien pour cet album.')).toBeInTheDocument();
    const password = within(dialog).getByLabelText('Mot de passe');
    expect((password as HTMLInputElement).value).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
    await user.clear(password);
    await user.type(password, 'pour-mamie');
    await user.click(
      within(dialog).getByRole('switch', { name: 'Autoriser le téléchargement des originaux' }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Créer et copier le lien' }));

    await waitFor(() =>
      expect(mutations).toContainEqual([
        'POST /shared-links',
        expect.objectContaining({
          albumId: 'a1',
          password: 'pour-mamie',
          allowDownload: true,
          allowUpload: false,
        }),
      ]),
    );
    expect(await within(dialog).findByText(/\/s\/Key_1_abcdefghijkl$/)).toBeInTheDocument();
    await waitFor(() => expect(clipboard).toEqual([`${window.location.origin}/s/Key_1_abcdefghijkl`]));
    expect(within(dialog).getByRole('button', { name: 'Lien copié' })).toBeInTheDocument();
    // The password field offers a fresh one for the next link.
    expect((within(dialog).getByLabelText('Mot de passe') as HTMLInputElement).value).not.toBe('pour-mamie');

    await user.click(within(dialog).getByRole('button', { name: 'Révoquer le lien' }));
    await user.click(within(dialog).getByRole('button', { name: 'Révoquer' }));
    await waitFor(() => expect(mutations).toContainEqual(['DELETE /shared-links/link-1', undefined]));
    expect(await within(dialog).findByText('Aucun lien pour cet album.')).toBeInTheDocument();
  });
});
