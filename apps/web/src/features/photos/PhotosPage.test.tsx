import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

const signedIn = (options: Parameters<typeof bffHandlers>[0] = {}) =>
  server.use(...bffHandlers({ authenticated: true, ...options }));

describe('photos timeline', () => {
  it('shows the whole library in one grid, newest first', async () => {
    signedIn();
    renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Photos' })).toBeInTheDocument();
    // Under the title, the period on screen: the newest month and its places.
    expect(await screen.findByText('Avril 2024 · Kyoto, Tokyo')).toBeInTheDocument();
    // One continuous grid: no month headings, the floating pill names the month while scrolling.
    expect(screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Souvenirs']);
    expect(await screen.findByRole('button', { name: 'Photo, 12 avril 2024, Kyoto' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Vidéo, 11 avril 2024, Kyoto/ })).toHaveTextContent('0:12');
    expect(screen.getByRole('slider', { name: 'Barre temporelle' })).toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    signedIn({ library: {} });
    renderApp('/');
    expect(await screen.findByText('Aucune photo pour le moment.')).toBeInTheDocument();
  });
});

describe('viewer', () => {
  it('opens from the grid, walks the library with the keyboard and closes with Escape', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/');
    await user.click(await screen.findByRole('button', { name: 'Photo, 12 avril 2024, Kyoto' }));

    const viewer = await screen.findByRole('dialog', { name: 'Visionneuse' });
    expect(router.state.location.search).toEqual({ asset: 'p3' });
    expect(await within(viewer).findByText('12 avril 2024')).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(router.state.location.search).toEqual({ asset: 'v2' }));
    await user.keyboard('{ArrowRight}{ArrowRight}');
    // Crosses into March, which the viewer loads on its own.
    await waitFor(() => expect(router.state.location.search).toEqual({ asset: 'm2' }));
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(router.state.location.search).toEqual({ asset: 'p1' }));

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('opens from a link, shows the info panel and toggles the favourite', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn();
    signedIn({ onMutation });
    renderApp('/?asset=m1');
    const viewer = await screen.findByRole('dialog', { name: 'Visionneuse' });

    await user.keyboard('i');
    expect(await within(viewer).findByText('Sony α7 IV')).toBeInTheDocument();
    // m1 has no face: the owner's faces row only offers to add one (see Edits.test.tsx).
    const faces = await within(viewer).findByRole('list', { name: 'Visages' });
    expect(within(faces).getAllByRole('button')).toHaveLength(1);
    expect(within(faces).getByRole('button', { name: /Ajouter un visage/ })).toBeInTheDocument();
    expect(within(viewer).getByText(/4000 × 3000/)).toBeInTheDocument();

    await user.click(within(viewer).getByRole('button', { name: 'Ajouter aux favoris' }));
    expect(within(viewer).getByRole('button', { name: 'Retirer des favoris' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await waitFor(() => expect(onMutation).toHaveBeenCalledWith('PUT', { ids: ['m1'], isFavorite: true }));
  });

  it('moves a photo to the trash after confirmation, then shows the next one', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn();
    signedIn({ onMutation });
    const { router } = renderApp('/?asset=p3');
    await screen.findByRole('dialog', { name: 'Visionneuse' });
    await user.keyboard('{Delete}');
    const confirm = await screen.findByRole('dialog', { name: 'Mettre cet élément à la corbeille ?' });
    await user.click(within(confirm).getByRole('button', { name: 'Mettre à la corbeille' }));
    await waitFor(() => expect(onMutation).toHaveBeenCalledWith('DELETE', { ids: ['p3'], force: false }));
    await waitFor(() => expect(router.state.location.search).toEqual({ asset: 'v2' }));
  });
});

describe('selection', () => {
  it('selects a range with shift-click and acts on it', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn();
    signedIn({ onMutation });
    renderApp('/');
    await user.click(await screen.findByRole('button', { name: 'Sélectionner' }));
    await user.click(screen.getByRole('button', { name: 'Photo, 12 avril 2024, Kyoto' }));
    await user.keyboard('{Shift>}');
    await user.click(screen.getByRole('button', { name: 'Photo, 3 avril 2024, Tokyo' }));
    await user.keyboard('{/Shift}');

    const bar = screen.getByRole('toolbar', { name: 'Actions sur la sélection' });
    expect(within(bar).getByText('3 sélectionnées')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Vidéo, 11 avril 2024, Kyoto/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(within(bar).getByRole('button', { name: 'Ajouter aux favoris' }));
    await waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith('PUT', { ids: ['p3', 'v2', 'p1'], isFavorite: true }),
    );

    await user.click(within(bar).getByRole('button', { name: 'Mettre à la corbeille' }));
    const confirm = await screen.findByRole('dialog', { name: 'Mettre 3 éléments à la corbeille ?' });
    await user.click(within(confirm).getByRole('button', { name: 'Mettre à la corbeille' }));
    await waitFor(() =>
      expect(onMutation).toHaveBeenCalledWith('DELETE', { ids: ['p3', 'v2', 'p1'], force: false }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('toolbar', { name: 'Actions sur la sélection' })).toBeNull(),
    );
  });

  it('enters selection with ⌘-click and leaves it with Escape', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/');
    const tile = await screen.findByRole('button', { name: 'Photo, 12 avril 2024, Kyoto' });
    await user.keyboard('{Meta>}');
    await user.click(tile);
    await user.keyboard('{/Meta}');
    expect(router.state.location.search).toEqual({});
    expect(screen.getByText('1 sélectionnée')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('1 sélectionnée')).toBeNull();
  });
  it('leaves selection mode once the last photo is unselected', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/');
    const tile = await screen.findByRole('button', { name: 'Photo, 12 avril 2024, Kyoto' });
    await user.keyboard('{Meta>}');
    await user.click(tile);
    await user.keyboard('{/Meta}');
    expect(screen.getByText('1 sélectionnée')).toBeInTheDocument();
    await user.click(tile);
    expect(screen.queryByText('1 sélectionnée')).toBeNull();
    expect(screen.queryByRole('toolbar', { name: /sélection/i })).toBeNull();
  });
});
