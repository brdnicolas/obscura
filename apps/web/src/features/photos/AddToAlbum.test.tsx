import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

describe('add to album', () => {
  it('adds a right-clicked photo to an album found by search', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    server.use(...bffHandlers({ authenticated: true, onMutation: (m, b) => calls.push([m, b]) }));
    renderApp('/');
    const [tile] = await screen.findAllByRole('button', { name: /^(Photo|Vidéo), / });
    const id = tile!.closest<HTMLElement>('[data-asset-id]')!.dataset.assetId;
    fireEvent.contextMenu(tile!);
    await user.click(await screen.findByRole('menuitem', { name: 'Ajouter à un album…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Ajouter à un album' });
    const options = await within(dialog).findAllByRole('option');
    expect(options.length).toBeGreaterThan(1);
    await user.type(within(dialog).getByRole('searchbox', { name: 'Rechercher un album' }), 'zzz');
    expect(within(dialog).getByText('Aucun album ne correspond.')).toBeInTheDocument();
    await user.clear(within(dialog).getByRole('searchbox'));
    const target = within(dialog).getAllByRole('option')[0]!;
    await user.click(within(target).getByRole('button'));
    await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
    await waitFor(() =>
      expect(calls.find(([m]) => m.includes('/assets') && m.startsWith('PUT /albums'))?.[1]).toEqual({
        ids: [id],
      }),
    );
  });
});
