import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { LEA, SAM, bffHandlers, server } from '../../test/server';

const signedIn = (options: Parameters<typeof bffHandlers>[0] = {}) =>
  server.use(...bffHandlers({ authenticated: true, ...options }));
const tiles = () => screen.queryAllByRole('button', { name: /^(Photo|Vidéo), / });

describe('people', () => {
  it('renames a face by clicking its name in the grid', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    signedIn({ onMutation: (method, body) => calls.push([method, body]) });
    renderApp('/people');
    await user.click(await screen.findByRole('button', { name: 'Renommer Sans nom' }));
    await user.type(screen.getByRole('textbox', { name: 'Nom de la personne' }), 'Sam{Enter}');
    await waitFor(() => expect(calls).toEqual([[`PUT /people/${SAM}`, { name: 'Sam' }]]));
  });

  it('lists named people first, then unnamed faces', async () => {
    signedIn();
    renderApp('/people');
    const list = await screen.findByRole('list', { name: 'Personnes' });
    expect(
      within(list)
        .getAllByRole('link')
        .map((l) => l.getAttribute('aria-label')),
    ).toEqual(['Léa', 'Sans nom']);
  });

  it('shows a person’s photos', async () => {
    signedIn();
    renderApp(`/people?id=${LEA}`);
    expect(await screen.findByRole('button', { name: 'Léa' })).toBeInTheDocument();
    await waitFor(() => expect(tiles()).toHaveLength(2));
  });

  it('names a face from its page', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    signedIn({ onMutation: (method, body) => calls.push([method, body]) });
    renderApp(`/people?id=${SAM}`);
    await user.click(await screen.findByRole('button', { name: 'Ajouter un nom' }));
    await user.type(screen.getByRole('textbox', { name: 'Nom de la personne' }), '  Sam   Martin {Enter}');
    await waitFor(() => expect(calls).toEqual([[`PUT /people/${SAM}`, { name: 'Sam Martin' }]]));
    expect(await screen.findByRole('button', { name: 'Sam Martin' })).toBeInTheDocument();
  });

  it('explains when no face is recognised yet', async () => {
    signedIn({ people: [] });
    renderApp('/people');
    expect(await screen.findByText(/Aucun visage reconnu/)).toBeInTheDocument();
  });
});
