import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

const tiles = () => screen.findAllByRole('button', { name: /^(Photo|Vidéo), / });

describe('right-click on a photo', () => {
  it('favourites it, selects it, then trashes the selection after confirmation', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    server.use(...bffHandlers({ authenticated: true, onMutation: (m, b) => calls.push([m, b]) }));
    const { router } = renderApp('/');
    const [first, second] = await tiles();

    fireEvent.contextMenu(first!);
    await user.click(await screen.findByRole('menuitem', { name: /favoris/ }));
    await waitFor(() => expect(calls.some(([m]) => m === 'PUT')).toBe(true));

    fireEvent.contextMenu(first!);
    await user.click(await screen.findByRole('menuitem', { name: 'Sélectionner' }));
    fireEvent.contextMenu(second!);
    await user.click(await screen.findByRole('menuitem', { name: 'Sélectionner' }));

    fireEvent.contextMenu(first!);
    await user.click(await screen.findByRole('menuitem', { name: 'Mettre 2 éléments à la corbeille' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mettre 2 éléments à la corbeille ?' });
    await user.click(within(dialog).getByRole('button', { name: 'Mettre à la corbeille' }));
    await waitFor(() => {
      const trashed = calls.find(([m]) => m === 'DELETE')?.[1] as { ids: string[] } | undefined;
      expect(trashed?.ids).toHaveLength(2);
    });

    fireEvent.contextMenu((await tiles())[0]!);
    await user.click(await screen.findByRole('menuitem', { name: 'Ouvrir' }));
    await waitFor(() => expect(router.state.location.search).toHaveProperty('asset'));
  });
});
