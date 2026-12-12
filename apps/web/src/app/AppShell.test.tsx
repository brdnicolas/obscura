import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../test/render-app';
import { bffHandlers, server } from '../test/server';

describe('rail', () => {
  it('shows the sections as named icons and marks the current page', async () => {
    const user = userEvent.setup();
    server.use(...bffHandlers({ authenticated: true }));
    renderApp('/');
    // The rail comes first; the phone tab bar (hidden on a computer) carries the same name.
    const [rail] = await screen.findAllByRole('navigation', { name: 'Navigation principale' });
    if (!rail) throw new Error('no rail');
    expect(within(rail).getByRole('link', { name: 'Photos' })).toHaveAttribute('aria-current', 'page');
    expect(within(rail).getByRole('button', { name: 'Importer des photos' })).toBeInTheDocument();
    expect(within(rail).getByRole('button', { name: 'Se déconnecter' })).toBeInTheDocument();

    await user.click(within(rail).getByRole('link', { name: 'Albums' }));
    expect(await within(rail).findByRole('link', { name: 'Albums' })).toHaveAttribute('aria-current', 'page');
    expect(within(rail).getByRole('link', { name: 'Photos' })).not.toHaveAttribute('aria-current');
  });
});
