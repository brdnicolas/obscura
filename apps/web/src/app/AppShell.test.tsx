import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../test/render-app';
import { bffHandlers, server } from '../test/server';

describe('sidebar', () => {
  afterEach(() => localStorage.clear());

  it('slides in from the edge by default and can be pinned, remembered on the device', async () => {
    const user = userEvent.setup();
    server.use(...bffHandlers({ authenticated: true }));
    renderApp('/');
    await user.click(await screen.findByRole('button', { name: 'Épingler la barre latérale' }));
    expect(screen.getByRole('button', { name: 'Masquer la barre latérale' })).toBeInTheDocument();
    expect(localStorage.getItem('obscura.sidebar')).toBe('pinned');

    await user.keyboard('{Meta>}\\{/Meta}');
    expect(screen.getByRole('button', { name: 'Épingler la barre latérale' })).toBeInTheDocument();
    expect(localStorage.getItem('obscura.sidebar')).toBe('auto');
  });
});
