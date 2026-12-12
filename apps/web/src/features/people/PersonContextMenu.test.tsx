import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { LEA, SAM, bffHandlers, server } from '../../test/server';

const face = async (name: string) =>
  within(await screen.findByRole('list', { name: 'Personnes' })).getByRole('link', {
    name: new RegExp(name),
  });

describe('right-click on a face', () => {
  it('merges a face into someone, hides and deletes after confirmation', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    server.use(...bffHandlers({ authenticated: true, onMutation: (m, b) => calls.push([m, b]) }));
    renderApp('/people');

    fireEvent.contextMenu(await face('Sans nom'));
    await user.click(await screen.findByRole('menuitem', { name: 'Fusionner avec…' }));
    const merge = await screen.findByRole('dialog', { name: /Fusionner « Sans nom »/ });
    await user.type(within(merge).getByRole('searchbox', { name: 'Rechercher une personne' }), 'zz');
    expect(within(merge).getByText('Personne ne correspond.')).toBeInTheDocument();
    await user.clear(within(merge).getByRole('searchbox'));
    await user.type(within(merge).getByRole('searchbox'), 'lea');
    await user.click(within(merge).getByRole('button', { name: /Léa/ }));
    await user.click(within(merge).getByRole('button', { name: 'Fusionner' }));
    await waitFor(() => expect(calls).toContainEqual(['POST /people/merge', { ids: [LEA, SAM] }]));

    fireEvent.contextMenu(await face('Léa'));
    await user.click(await screen.findByRole('menuitem', { name: 'Masquer' }));
    await waitFor(() => expect(calls).toContainEqual([`PUT /people/${LEA}`, { isHidden: true }]));
  });

  it('deletes a person after confirmation', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    server.use(...bffHandlers({ authenticated: true, onMutation: (m, b) => calls.push([m, b]) }));
    renderApp('/people');
    fireEvent.contextMenu(await face('Léa'));
    await user.click(await screen.findByRole('menuitem', { name: 'Supprimer la personne' }));
    const confirm = await screen.findByRole('dialog', { name: 'Supprimer « Léa » ?' });
    await user.click(within(confirm).getByRole('button', { name: 'Supprimer' }));
    await waitFor(() => expect(calls).toContainEqual([`DELETE /people/${LEA}`, {}]));
  });
});
