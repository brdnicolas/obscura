import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';
import { PHOTO_MS } from './StoryPlayer';

const signedIn = (options: Parameters<typeof bffHandlers>[0] = {}) =>
  server.use(...bffHandlers({ authenticated: true, ...options }));

describe('memories', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows today’s memories above the grid and plays one as stories', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    signedIn({ onMutation: (method, body) => calls.push([method, body]) });
    const { router } = renderApp('/');
    const row = await screen.findByRole('region', { name: 'Souvenirs' });
    const card = within(row).getByRole('button', { name: /Il y a \d+ ans/ });
    expect(card).toHaveTextContent('2021');
    await user.click(card);

    const player = await screen.findByRole('dialog', { name: 'Souvenir' });
    expect(router.state.location.search).toMatchObject({ memory: 'mem1' });
    const progress = within(player).getByRole('progressbar');
    expect(progress).toHaveAttribute('aria-valuenow', '1');
    expect(progress).toHaveAttribute('aria-valuemax', '2');
    await waitFor(() => expect(calls.map(([m]) => m)).toContain('PUT /memories/mem1'));

    // Forward with the keyboard, then back by tapping the left third.
    await user.keyboard('{ArrowRight}');
    expect(progress).toHaveAttribute('aria-valuenow', '2');
    const back = within(player).getByRole('button', { name: 'Précédent' });
    fireEvent.pointerDown(back);
    fireEvent.pointerUp(back);
    expect(progress).toHaveAttribute('aria-valuenow', '1');

    // Space pauses, Escape closes and goes back to the grid.
    await user.keyboard(' ');
    expect(within(player).getByRole('button', { name: 'Lecture' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location.search).not.toHaveProperty('memory');
  });

  it('moves on by itself and closes after the last photo', async () => {
    signedIn({ memories: [{ id: 'mem1', year: 2021, assets: ['p3'] }] });
    renderApp('/?memory=mem1');
    const player = await screen.findByRole('dialog', { name: 'Souvenir' });
    expect(within(player).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    // Jump the clock past one photo's time: the next frame moves on, and there is nothing after.
    const realNow = performance.now.bind(performance);
    vi.spyOn(performance, 'now').mockImplementation(() => realNow() + PHOTO_MS + 100);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 4000 });
  });

  it('shows no row when there is no memory today', async () => {
    signedIn({ memories: [] });
    renderApp('/');
    await screen.findByRole('heading', { level: 1, name: 'Photos' });
    await screen.findByRole('button', { name: 'Photo, 12 avril 2024, Kyoto' });
    expect(screen.queryByRole('region', { name: 'Souvenirs' })).not.toBeInTheDocument();
  });
});
