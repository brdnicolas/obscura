import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { album, bffHandlers, server } from '../../test/server';

const ALBUMS = [
  album('a2', 'Voyages/Japon/Tokyo', 2, 'cover-2'),
  album('a3', 'voyages/japon', 1, null),
  album('a1', 'Famille', 1, null),
];
const ALBUM_ASSETS = { a2: ['p3', 'p1'], a3: ['v2'], a1: ['m1'] };

const signedIn = (options: Parameters<typeof bffHandlers>[0] = {}) =>
  server.use(...bffHandlers({ authenticated: true, albums: ALBUMS, albumAssets: ALBUM_ASSETS, ...options }));

const tiles = () => screen.queryAllByRole('button', { name: /^(Photo|Vidéo), / });

describe('album tree', () => {
  it('lists top-level folders with covers and counts', async () => {
    signedIn();
    renderApp('/albums');
    // First test of the file: it also pays for loading the lazy route.
    const list = await screen.findByRole('list', { name: 'Albums' }, { timeout: 4000 });
    const items = within(list).getAllByRole('listitem');
    expect(items.map((li) => within(li).getByRole('heading').textContent)).toEqual(['Famille', 'Voyages']);
    expect(within(items[0]!).getByText('1 élément')).toBeInTheDocument();
    expect(within(items[1]!).getByText('2 albums')).toBeInTheDocument();
    expect(items[1]!.querySelector('img')).toHaveAttribute(
      'src',
      '/api/assets/cover-2/thumbnail?size=thumbnail&edited=true',
    );
  });

  it('opens a virtual folder on all its sub-albums, with a breadcrumb', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/albums');
    await user.click(await screen.findByRole('link', { name: /Voyages/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Voyages' })).toBeInTheDocument();
    const crumbs = screen.getByRole('navigation', { name: 'Fil d’Ariane' });
    expect(within(crumbs).getByRole('link', { name: 'Albums' })).toBeInTheDocument();
    const sub = screen.getByRole('list', { name: 'Sous-albums' });
    expect(within(sub).getByRole('heading', { name: 'Japon' })).toBeInTheDocument();
    await waitFor(() => expect(tiles()).toHaveLength(3));
  });

  it('shows a folder’s own photos and its sub-albums’ together', async () => {
    signedIn();
    renderApp('/albums?path=Voyages/Japon');
    await waitFor(() => expect(tiles()).toHaveLength(3));
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('opens the viewer on the album page and keeps the folder', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/albums?path=Voyages%2FJapon%2FTokyo');
    await waitFor(() => expect(tiles()).toHaveLength(2));
    await user.click(tiles()[0]!);
    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({ path: 'Voyages/Japon/Tokyo', asset: 'p3' }),
    );
  });

  it('creates a sub-album in place, from the folder menu', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    signedIn({ onMutation: (method, body) => calls.push([method, body]) });
    const { router } = renderApp('/albums?path=Famille');
    await user.click(await screen.findByRole('button', { name: 'Actions sur l’album' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Nouveau sous-album' }));
    const field = await screen.findByRole('textbox', { name: 'Nouveau sous-album' });
    await waitFor(() => expect(field).toHaveFocus());
    await user.type(field, '  Noël   2025 {Enter}');
    await waitFor(() => expect(calls).toEqual([['POST /albums', { albumName: 'Famille/Noël 2025' }]]));
    await waitFor(() => expect(router.state.location.search).toMatchObject({ path: 'Famille/Noël 2025' }));
  });

  it('creates a sub-album from the + after Sélect., with no fill/fit button', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/albums?path=Famille');
    await user.click(await screen.findByRole('button', { name: 'Nouveau sous-album' }));
    expect(await screen.findByRole('textbox', { name: 'Nouveau sous-album' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remplir les cases|Adapter les cases/ })).toBeNull();
  });

  it('right-click in empty space creates an album, or a sub-album and starts selecting in a folder', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/albums');
    await screen.findByRole('link', { name: /^Famille/ });
    fireEvent.contextMenu(screen.getByRole('heading', { level: 1, name: 'Albums' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Nouvel album' }));
    expect(await screen.findByRole('textbox', { name: 'Nouvel album' })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('link', { name: /^Famille/ }));
    fireEvent.contextMenu(await screen.findByRole('heading', { level: 1, name: /Famille/ }));
    expect(await screen.findByRole('menuitem', { name: 'Nouveau sous-album' })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: 'Sélectionner' }));
    expect(await screen.findByText('0 sélectionnée')).toBeInTheDocument();
  });

  it('takes the new tile away on Escape or when left empty', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/albums');
    await user.click(await screen.findByRole('button', { name: 'Nouvel album' }));
    await user.type(screen.getByRole('textbox', { name: 'Nouvel album' }), 'Brouillon{Escape}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nouvel album' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Nouvel album' })).toHaveFocus());
    await user.click(document.body);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('refuses a name that already exists', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/albums');
    await user.click(await screen.findByRole('button', { name: 'Nouvel album' }));
    await user.type(screen.getByRole('textbox', { name: 'Nouvel album' }), 'famille{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Un album porte déjà ce nom.');
  });

  it('renames a folder in place from its card, sub-albums following', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    signedIn({ onMutation: (method, body) => calls.push([method, body]) });
    renderApp('/albums?path=Voyages');
    await user.click(await screen.findByRole('button', { name: 'Actions pour « Japon »' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Renommer' }));
    const field = screen.getByRole('textbox', { name: 'Renommer « Japon »' });
    await user.clear(field);
    await user.type(field, 'Nippon');
    expect(screen.getByText('Renomme aussi 1 sous-album')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    await waitFor(() =>
      expect(calls).toEqual([
        ['PATCH /albums/a3', { albumName: 'Voyages/Nippon' }],
        ['PATCH /albums/a2', { albumName: 'Voyages/Nippon/Tokyo' }],
      ]),
    );
  });

  it('renames the open folder by clicking its title, then shows it under the new name', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    signedIn({ onMutation: (method, body) => calls.push([method, body]) });
    const { router } = renderApp('/albums?path=Voyages/Japon');
    const title = await screen.findByRole('heading', { level: 1, name: 'Japon' });
    await user.click(within(title).getByRole('button', { name: 'Japon' }));
    const field = within(title).getByRole('textbox', { name: 'Renommer « Japon »' });
    await user.clear(field);
    await user.type(field, 'Nippon{Enter}');
    await waitFor(() =>
      expect(calls).toEqual([
        ['PATCH /albums/a3', { albumName: 'Voyages/Nippon' }],
        ['PATCH /albums/a2', { albumName: 'Voyages/Nippon/Tokyo' }],
      ]),
    );
    await waitFor(() => expect(router.state.location.search).toEqual({ path: 'Voyages/Nippon' }));

    // Escape leaves the name as it was.
    await user.click(await screen.findByRole('button', { name: 'Nippon' }));
    await user.keyboard('X{Escape}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(calls).toHaveLength(2);
  });

  it('deletes an album and its sub-albums after confirmation', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    signedIn({ onMutation: (method, body) => calls.push([method, body]) });
    renderApp('/albums?path=Voyages');
    await user.click(await screen.findByRole('button', { name: 'Actions pour « Japon »' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Supprimer' }));
    const dialog = await screen.findByRole('dialog', { name: 'Supprimer « Japon » ?' });
    expect(dialog).toHaveTextContent('2 albums');
    expect(dialog).toHaveTextContent('Leurs photos restent dans la bibliothèque.');
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => expect(calls.map(([m]) => m)).toEqual(['DELETE /albums/a3', 'DELETE /albums/a2']));
  });

  it('previews a cascading rename, then renames every album below', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    signedIn({ onMutation: (method, body) => calls.push([method, body]) });
    const { router } = renderApp('/albums?path=Voyages%2FJapon');
    await user.click(await screen.findByRole('button', { name: 'Actions sur l’album' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Renommer' }));
    const dialog = await screen.findByRole('dialog');
    const field = within(dialog).getByLabelText('Nouveau nom');
    expect(field).toHaveValue('Voyages/Japon');
    await user.clear(field);
    await user.type(field, 'Asie/Japon');
    expect(within(dialog).getByText('2 albums seront renommés')).toBeInTheDocument();
    expect(within(dialog).getByText('Asie/Japon/Tokyo')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Renommer' }));
    await waitFor(() =>
      expect(calls).toEqual([
        ['PATCH /albums/a3', { albumName: 'Asie/Japon' }],
        ['PATCH /albums/a2', { albumName: 'Asie/Japon/Tokyo' }],
      ]),
    );
    await waitFor(() => expect(router.state.location.search).toMatchObject({ path: 'Asie/Japon' }));
  });

  it('blocks a rename onto an existing album', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/albums?path=Voyages%2FJapon%2FTokyo');
    await user.click(await screen.findByRole('button', { name: 'Actions sur l’album' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Renommer' }));
    const dialog = await screen.findByRole('dialog');
    const field = within(dialog).getByLabelText('Nouveau nom');
    await user.clear(field);
    await user.type(field, 'Famille');
    expect(within(dialog).getByRole('alert')).toHaveTextContent('« Famille » existe déjà.');
    expect(within(dialog).getByRole('button', { name: 'Renommer' })).toBeDisabled();
  });

  it('says when a folder no longer exists', async () => {
    signedIn();
    renderApp('/albums?path=Nope');
    expect(await screen.findByText('Cet album n’existe plus.')).toBeInTheDocument();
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
