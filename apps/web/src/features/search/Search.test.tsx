import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

const signedIn = () => server.use(...bffHandlers({ authenticated: true }));

const palette = () => screen.findByRole('dialog', { name: 'Rechercher' });
const tiles = () => within(screen.getByRole('list', { name: 'Résultats' })).getAllByRole('button');

describe('search overlay', () => {
  it('opens over the current screen with ⌘K and closes with Escape', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/albums');
    await screen.findByRole('list', { name: 'Albums' }, { timeout: 4000 });
    await user.keyboard('{Meta>}k{/Meta}');
    expect(await palette()).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Rechercher dans vos photos' })).toHaveFocus();
    expect(router.state.location.pathname).toBe('/albums');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('opens from the search button at the top right of a screen', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/albums');
    await screen.findByRole('list', { name: 'Albums' }, { timeout: 4000 });
    // The glass capsule at the bottom (the sidebar has its own "Rechercher").
    const capsule = screen.getAllByRole('button', { name: 'Rechercher' }).find((b) => b.querySelector('kbd'));
    await user.click(capsule!);
    expect(await palette()).toBeInTheDocument();
  });

  it('searches in plain words and walks the results in their order in the viewer', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    await user.keyboard('{Meta>}k{/Meta}');
    await palette();
    await user.type(screen.getByRole('combobox'), 'temple{Enter}');
    await waitFor(() => expect(tiles()).toHaveLength(2));
    expect(screen.getByText('Meilleurs résultats')).toBeInTheDocument();
    await user.click(tiles()[0]!);
    const viewer = await screen.findByRole('dialog', { name: 'Visionneuse' });
    expect(viewer).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    await user.keyboard('{Escape}');
    // Closing the viewer comes back to the results.
    await waitFor(() => expect(tiles()).toHaveLength(2));
  });

  it('combines filters and people', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    await user.keyboard('{Meta>}k{/Meta}');
    await palette();
    const people = await screen.findByRole('list', { name: 'Personnes' });
    await user.click(within(people).getByRole('button', { name: 'Léa' }));
    await waitFor(() => expect(tiles()).toHaveLength(2));
    await user.click(within(people).getByRole('button', { name: 'Sans nom' }));
    await waitFor(() => expect(tiles()).toHaveLength(1));
    expect(screen.getByText('1 résultat')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Vidéos' }));
    expect(await screen.findByText('Aucune photo ne correspond.')).toBeInTheDocument();
  });

  it('finds a place by typing in the Lieu menu', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    await user.keyboard('{Meta>}k{/Meta}');
    await palette();
    await user.click(await screen.findByRole('button', { name: 'Lieu' }));
    const field = await screen.findByRole('textbox', { name: 'Chercher un lieu' });
    await waitFor(() => expect(field).toHaveFocus());
    await user.keyboard('zzz');
    expect(screen.getByText('Aucun lieu')).toBeInTheDocument();
    await user.clear(field);
    await user.keyboard('par{Enter}');
    expect(await screen.findByRole('button', { name: 'Retirer Paris' })).toBeInTheDocument();
    await waitFor(() => expect(tiles()).toHaveLength(1));
  });

  it('suggests a place while typing and turns it into a token', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    await user.keyboard('{Meta>}k{/Meta}');
    await palette();
    await user.type(screen.getByRole('combobox'), 'tok');
    const list = await screen.findByRole('listbox', { name: 'Suggestions' });
    const options = within(list).getAllByRole('option');
    expect(options[0]).toHaveTextContent('Tokyo');
    // The words are always offered as text inside the photos and as a file name.
    expect(within(list).getAllByRole('option', { name: /« tok »/ })).toHaveLength(2);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(await screen.findByRole('button', { name: 'Retirer Tokyo' })).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveValue('');
    await waitFor(() => expect(tiles()).toHaveLength(1));
    // A place sits in the filter row under the field, not in the field.
    const chip = screen.getByRole('button', { name: 'Retirer Tokyo' });
    expect(
      within(screen.getByRole('group', { name: 'Filtres' })).getByRole('button', { name: 'Retirer Tokyo' }),
    ).toBe(chip);
    await user.click(chip);
    expect(screen.getByRole('button', { name: 'Lieu' })).toBeInTheDocument();
  });

  it('offers a way into a picked album, left of esc', async () => {
    const user = userEvent.setup();
    signedIn();
    const { router } = renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    await user.keyboard('{Meta>}k{/Meta}');
    await palette();
    expect(screen.queryByRole('link', { name: /Ouvrir l’album/ })).toBeNull();
    await user.type(screen.getByRole('combobox'), 'famil');
    const list = await screen.findByRole('listbox', { name: 'Suggestions' });
    await user.click(within(list).getByRole('option', { name: /Famille/ }));
    await user.click(await screen.findByRole('link', { name: 'Ouvrir l’album Famille' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/albums'));
    expect(router.state.location.search).toMatchObject({ path: 'Famille' });
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('keeps types in the filter row and removes the last token with Backspace', async () => {
    const user = userEvent.setup();
    signedIn();
    renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    await user.keyboard('{Meta>}k{/Meta}');
    await palette();
    await user.click(screen.getByRole('button', { name: 'Vidéos' }));
    // The type is a pressed chip, not a token.
    expect(screen.getByRole('button', { name: 'Vidéos' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Retirer Vidéos' })).not.toBeInTheDocument();
    await user.type(screen.getByRole('combobox'), 'léa');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(await screen.findByRole('button', { name: 'Retirer Léa' })).toBeInTheDocument();
    await user.keyboard('{Backspace}');
    expect(screen.queryByRole('button', { name: 'Retirer Léa' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vidéos' })).toHaveAttribute('aria-pressed', 'true');
  });
});
