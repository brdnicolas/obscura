import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

function signedIn() {
  const calls: [string, unknown][] = [];
  server.use(...bffHandlers({ authenticated: true, onMutation: (m, b) => calls.push([m, b]) }));
  return calls;
}

afterEach(() => vi.restoreAllMocks());

describe('selecting albums', () => {
  it('picks folders with Sélect. and ⌘-click, then deletes them and everything inside', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/albums');
    const grid = await screen.findByRole('list', { name: 'Albums' });
    const voyages = await within(grid).findByRole('link', { name: /Voyages/ });

    await user.click(screen.getByRole('button', { name: 'Sélectionner' }));
    await user.click(voyages);
    expect(voyages).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('1 album sélectionné')).toBeInTheDocument();

    await user.keyboard('{Meta>}a{/Meta}');
    expect(screen.getByText('2 albums sélectionnés')).toBeInTheDocument();
    await user.keyboard('{Backspace}');
    const dialog = await screen.findByRole('dialog', { name: 'Supprimer 2 albums ?' });
    expect(
      within(dialog).getByText(/Ces albums et ce qu’ils contiennent \(2 albums en tout\)/),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => {
      expect(calls).toContainEqual(['DELETE /albums/a2', undefined]);
      expect(calls).toContainEqual(['DELETE /albums/a1', undefined]);
    });
    await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
  });

  it('selects tiles by dragging a rectangle over them', async () => {
    signedIn();
    renderApp('/albums');
    const grid = await screen.findByRole('list', { name: 'Albums' });
    const tiles = await within(grid).findAllByRole('link');
    // jsdom lays nothing out: two tiles side by side, 200px wide.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const index = tiles.indexOf(this as HTMLAnchorElement);
      const left = index * 220;
      return {
        left,
        top: 100,
        right: left + 200,
        bottom: 300,
        width: 200,
        height: 200,
        x: left,
        y: 100,
      } as DOMRect;
    });
    fireEvent.pointerDown(grid, { button: 0, clientX: 10, clientY: 50, pointerType: 'mouse' });
    fireEvent.pointerMove(window, { clientX: 100, clientY: 150, pointerType: 'mouse' });
    await waitFor(() => expect(screen.getByText('1 album sélectionné')).toBeInTheDocument());
    fireEvent.pointerMove(window, { clientX: 300, clientY: 150, pointerType: 'mouse' });
    await waitFor(() => expect(screen.getByText('2 albums sélectionnés')).toBeInTheDocument());
    fireEvent.pointerUp(window, { pointerType: 'mouse' });
    expect(tiles[0]).toHaveAttribute('aria-pressed', 'true');
  });
});
