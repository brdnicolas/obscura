import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { PASSWORD, server } from '../../test/server';

describe('login', () => {
  it('sends anonymous visitors to the login page', async () => {
    const { router } = renderApp('/');
    expect(await screen.findByLabelText('Mot de passe')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('shows an error for a wrong password', async () => {
    renderApp('/login');
    await userEvent.type(await screen.findByLabelText('Mot de passe'), 'nope{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Mot de passe incorrect.');
  });

  it('explains rate limiting', async () => {
    server.use(http.post('*/auth/login', () => HttpResponse.json({}, { status: 429 })));
    renderApp('/login');
    await userEvent.type(await screen.findByLabelText('Mot de passe'), 'x{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('Trop de tentatives');
  });

  it('opens the albums after a successful login, then logs out', async () => {
    const { router } = renderApp('/login');
    await userEvent.type(await screen.findByLabelText('Mot de passe'), `${PASSWORD}{Enter}`);
    expect(await screen.findByRole('heading', { name: 'Albums' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');

    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});
