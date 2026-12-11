import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { LEA, SAM, bffHandlers, server } from '../../test/server';

const signedIn = (options: Parameters<typeof bffHandlers>[0] = {}) =>
  server.use(...bffHandlers({ authenticated: true, ...options }));
const tiles = () => screen.queryAllByRole('button', { name: /^(Photo|Vidéo), / });

describe('search', () => {
  it('opens on ⌘K from anywhere, with suggestions and no photo yet', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/albums');
    await screen.findByRole('heading', { level: 1, name: 'Albums' });
    await user.keyboard('{Meta>}k{/Meta}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/search'));
    const field = await screen.findByRole('searchbox', { name: 'Rechercher dans vos photos' });
    await waitFor(() => expect(field).toHaveFocus());
    expect(await screen.findByText(/langage naturel/)).toBeInTheDocument();
    expect(tiles()).toHaveLength(0);
  });

  it('opens from the search button at the top right of a screen', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/albums');
    await screen.findByRole('list', { name: 'Albums' }, { timeout: 4000 });
    await user.click(screen.getByRole('button', { name: 'Rechercher (⌘K)' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/search'));
  });

  it('searches in plain words, the query kept in the URL', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/search');
    await user.type(await screen.findByRole('searchbox'), 'temple{Enter}');
    await waitFor(() => expect(tiles()).toHaveLength(2));
    expect(router.state.location.search).toMatchObject({ q: 'temple' });
  });

  it('opens a result in the viewer and walks the results in their order', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/search?q=temple');
    await waitFor(() => expect(tiles()).toHaveLength(2));
    await user.click(tiles()[0]!);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(router.state.location.search).toMatchObject({ q: 'temple', asset: 'p3' });
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(router.state.location.search).toMatchObject({ asset: 'v2' }));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location.search).not.toHaveProperty('asset');
  });

  it('combines the text with type, favourites, place and people', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/search?q=temple');
    await waitFor(() => expect(tiles()).toHaveLength(2));
    await user.click(screen.getByRole('button', { name: 'Photos' }));
    await waitFor(() => expect(tiles()).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'Photos' }));
    await user.click(screen.getByRole('button', { name: 'Favoris' }));
    await waitFor(() => expect(tiles()).toHaveLength(1));
    expect(router.state.location.search).toMatchObject({ q: 'temple', fav: true });

    await user.click(screen.getByRole('button', { name: 'Lieu' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Paris' }));
    await waitFor(() => expect(tiles()).toHaveLength(0));
    expect(screen.getByText('Aucune photo ne correspond.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Paris' }));
    await waitFor(() => expect(tiles()).toHaveLength(1));
    expect(screen.getByText('Meilleurs résultats')).toBeInTheDocument();
  });

  it('filters by one or several people', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/search');
    const people = await screen.findByRole('list', { name: 'Personnes' });
    await user.click(within(people).getByRole('button', { name: 'Léa' }));
    await waitFor(() => expect(tiles()).toHaveLength(2));
    await user.click(within(people).getByRole('button', { name: 'Sans nom' }));
    await waitFor(() => expect(tiles()).toHaveLength(1));
    // Without words, a plain count: every match is there.
    expect(screen.getByText('1 résultat')).toBeInTheDocument();
    expect(router.state.location.search).toMatchObject({ people: `${LEA},${SAM}` });
  });
});
