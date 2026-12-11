import { createHash } from 'node:crypto';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

const sha1 = (text: string) => createHash('sha1').update(text).digest('hex');
const photo = (name: string, content = name) => new File([content], name, { type: 'image/jpeg' });

function setup(existing: string[] = []) {
  const mutations: [string, unknown][] = [];
  server.use(
    ...bffHandlers({
      authenticated: true,
      existingChecksums: existing,
      onMutation: (method, body) => mutations.push([method, body]),
    }),
  );
  return mutations;
}

const panel = () => screen.findByRole('region', { name: 'Import' });

describe('import', () => {
  it('is in the phone page menu with the layout and sign-out', async () => {
    const user = userEvent.setup();
    setup([]);
    renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    await user.click(screen.getByRole('button', { name: 'Plus d’options' }));
    expect(await screen.findByRole('menuitem', { name: 'Importer des photos' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Se déconnecter' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /photos entières|Remplir les cases/ })).toBeInTheDocument();
  });

  it('sends picked files, skips duplicates and reports both', async () => {
    const user = userEvent.setup();
    const mutations = setup([sha1('already here')]);
    renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    await user.click(screen.getByRole('button', { name: 'Importer des photos' }));
    await user.upload(screen.getByTestId('upload-input'), [
      photo('a.jpg'),
      photo('b.jpg'),
      photo('dup.jpg', 'already here'),
      new File(['x'], 'notes.txt', { type: 'text/plain' }),
    ]);
    const region = await panel();
    await waitFor(() => expect(within(region).getByText('Import terminé')).toBeInTheDocument(), {
      timeout: 4000,
    });
    expect(within(region).getByLabelText('2 importées')).toHaveTextContent('2');
    expect(within(region).getByLabelText('1 déjà présente')).toHaveTextContent('1');
    expect(within(region).getByText('Déjà dans la bibliothèque')).toBeInTheDocument();
    expect(within(region).getAllByText('Importée')).toHaveLength(2);
    // The text file is not a photo: never sent.
    expect(within(region).queryByText('notes.txt')).not.toBeInTheDocument();
    expect(
      mutations
        .filter(([m]) => m === 'POST /assets')
        .map(([, b]) => (b as { filename: string }).filename)
        .sort(),
    ).toEqual(['a.jpg', 'b.jpg']);
    await user.click(within(region).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('region', { name: 'Import' })).not.toBeInTheDocument();
  });

  it('puts files dropped on an album page into that album', async () => {
    const mutations = setup();
    renderApp('/albums?path=Voyages/Japon/Tokyo');
    await screen.findByRole('heading', { name: 'Tokyo', level: 1 }, { timeout: 4000 });
    const files = [photo('c.jpg')];
    const dataTransfer = { files, types: ['Files'] };
    fireEvent.dragEnter(window, { dataTransfer });
    expect(await screen.findByText('dans l’album Voyages › Japon › Tokyo')).toBeInTheDocument();
    fireEvent.drop(window, { dataTransfer });
    await waitFor(() => expect(mutations).toContainEqual(['PUT /albums/a2/assets', { ids: ['new-c.jpg'] }]), {
      timeout: 4000,
    });
    expect(screen.queryByText('Déposez pour importer')).not.toBeInTheDocument();
  });
});
