import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

function signedIn() {
  const calls: [string, unknown][] = [];
  server.use(
    ...bffHandlers({
      authenticated: true,
      duplicates: [
        { id: 'd1', assets: ['p1', 'm2'] },
        { id: 'd2', assets: ['m1', 'p3'] },
      ],
      onMutation: (m, b) => calls.push([m, b]),
    }),
  );
  return calls;
}

describe('duplicates', () => {
  it('keeps Immich’s pick and trashes the rest, or keeps what was chosen', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/duplicates');
    expect(await screen.findByText('2 groupes à trier')).toBeInTheDocument();
    const [first] = await screen.findAllByRole('listitem', { name: '2 photos semblables' });
    expect(within(first as HTMLElement).getByRole('button', { name: /^p1\.jpg : gardée/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Choose the other one instead, then apply.
    await user.click(within(first as HTMLElement).getByRole('button', { name: /^m2\.jpg : à la corbeille/ }));
    await user.click(within(first as HTMLElement).getByRole('button', { name: /^p1\.jpg : gardée/ }));
    await user.click(
      within(first as HTMLElement).getByRole('button', { name: /Mettre 1 photo à la corbeille/ }),
    );
    await waitFor(() =>
      expect(calls).toContainEqual([
        'POST /duplicates/resolve',
        { groups: [{ duplicateId: 'd1', keepAssetIds: ['m2'], trashAssetIds: ['p1'] }] },
      ]),
    );
    await waitFor(() =>
      expect(screen.getAllByRole('listitem', { name: '2 photos semblables' })).toHaveLength(1),
    );

    // ⇧Enter: the next group is not duplicates.
    await user.keyboard('{Shift>}{Enter}{/Shift}');
    await waitFor(() => expect(calls).toContainEqual(['DELETE /duplicates/d2', undefined]));
    expect(await screen.findByText(/Aucun doublon/)).toBeInTheDocument();
  });

  it('deletes every duplicate at once, each group as chosen, after confirmation', async () => {
    const user = userEvent.setup();
    const calls = signedIn();
    renderApp('/duplicates');
    const [first] = await screen.findAllByRole('listitem', { name: '2 photos semblables' });
    // Keep m2 instead of Immich's pick in the first group; the second keeps its suggestion.
    await user.click(within(first as HTMLElement).getByRole('button', { name: /^m2\.jpg : à la corbeille/ }));
    await user.click(within(first as HTMLElement).getByRole('button', { name: /^p1\.jpg : gardée/ }));

    await user.keyboard('{Meta>}{Backspace}{/Meta}');
    const dialog = await screen.findByRole('dialog', { name: 'Mettre 2 doublons à la corbeille ?' });
    await user.click(within(dialog).getByRole('button', { name: 'Supprimer 2 doublons' }));
    await waitFor(() =>
      expect(calls).toContainEqual([
        'POST /duplicates/resolve',
        {
          groups: [
            { duplicateId: 'd1', keepAssetIds: ['m2'], trashAssetIds: ['p1'] },
            { duplicateId: 'd2', keepAssetIds: ['m1'], trashAssetIds: ['p3'] },
          ],
        },
      ]),
    );
    expect(calls.filter(([m]) => m === 'POST /duplicates/resolve')).toHaveLength(1);
    expect(await screen.findByText(/Aucun doublon/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Supprimer tous les doublons' })).toBeNull();
  });
});
