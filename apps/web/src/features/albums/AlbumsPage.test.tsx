import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

describe('albums page', () => {
  it('lists real album names sorted, with counts and covers through the BFF', async () => {
    server.use(...bffHandlers({ authenticated: true }));
    renderApp('/albums');

    const list = await screen.findByRole('list', { name: 'Albums' });
    const items = within(list).getAllByRole('listitem');
    expect(items.map((li) => within(li).getByRole('heading').textContent)).toEqual([
      'Famille',
      'Voyages/Japon/Tokyo',
    ]);
    expect(within(items[0]!).getByText('1 élément')).toBeInTheDocument();
    expect(within(items[1]!).getByText('12 éléments')).toBeInTheDocument();
    expect(items[1]!.querySelector('img')).toHaveAttribute(
      'src',
      '/api/assets/cover-2/thumbnail?size=thumbnail',
    );
  });

  it('shows the empty state', async () => {
    server.use(...bffHandlers({ authenticated: true, albums: [] }));
    renderApp('/albums');
    expect(await screen.findByText('Aucun album pour le moment.')).toBeInTheDocument();
  });

  it('goes back to login when the session expired', async () => {
    server.use(...bffHandlers({ authenticated: true, sessionExpired: true }));
    const { router } = renderApp('/albums');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});
