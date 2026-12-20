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
  it('merges a face into someone, then removes a person for good (hidden, not deleted)', async () => {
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
    await user.click(await screen.findByRole('menuitem', { name: 'Retirer des personnes' }));
    const confirm = await screen.findByRole('dialog', { name: 'Retirer « Léa » des personnes ?' });
    await user.click(within(confirm).getByRole('button', { name: 'Retirer' }));
    await waitFor(() =>
      expect(calls).toContainEqual(['PUT /people', { people: [{ id: LEA, isHidden: true }] }]),
    );
  });
});

describe('selecting faces', () => {
  it('removes several people at once, then leaves selection mode', async () => {
    const user = userEvent.setup();
    const calls: [string, unknown][] = [];
    server.use(...bffHandlers({ authenticated: true, onMutation: (m, b) => calls.push([m, b]) }));
    renderApp('/people');
    await face('Léa');
    await user.click(screen.getByRole('button', { name: 'Sélectionner' }));
    await user.click(screen.getByRole('button', { name: 'Léa' }));
    expect(screen.getByRole('button', { name: 'Léa' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Sans nom' }));
    expect(screen.getByText('2 sélectionnées')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retirer des personnes' }));
    const confirm = await screen.findByRole('dialog', { name: 'Retirer 2 personnes ?' });
    await user.click(within(confirm).getByRole('button', { name: 'Retirer' }));
    await waitFor(() =>
      expect(calls).toEqual([
        [
          'PUT /people',
          {
            people: [
              { id: LEA, isHidden: true },
              { id: SAM, isHidden: true },
            ],
          },
        ],
      ]),
    );
    await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
  });

  it('starts with ⌘-click, extends with shift-click, and the menu acts on all of them', async () => {
    const user = userEvent.setup();
    server.use(...bffHandlers({ authenticated: true }));
    const { router } = renderApp('/people');
    const lea = await face('Léa');
    await user.keyboard('{Meta>}');
    await user.click(lea);
    await user.keyboard('{/Meta}');
    expect(router.state.location.search).toEqual({});
    await user.keyboard('{Shift>}');
    await user.click(screen.getByRole('button', { name: 'Sans nom' }));
    await user.keyboard('{/Shift}');
    expect(screen.getByText('2 sélectionnées')).toBeInTheDocument();

    fireEvent.contextMenu(screen.getByRole('button', { name: 'Léa' }));
    expect(await screen.findByRole('menuitem', { name: 'Retirer 2 personnes' })).toBeInTheDocument();
    // Escape closes the menu first, then the selection.
    await user.keyboard('{Escape}');
    expect(screen.getByText('2 sélectionnées')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  it('leaves selection mode once the last face is unselected', async () => {
    const user = userEvent.setup();
    server.use(...bffHandlers({ authenticated: true }));
    renderApp('/people');
    fireEvent.contextMenu(await face('Léa'));
    await user.click(await screen.findByRole('menuitem', { name: 'Sélectionner' }));
    await user.click(screen.getByRole('button', { name: 'Léa' }));
    expect(screen.queryByRole('toolbar')).toBeNull();
  });
});
