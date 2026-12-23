import { createHash } from 'node:crypto';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { reloadWhenFree, setReload } from '../../lib/pwa';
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
    // Not `user.upload`: it applies `accept`, which phones' file apps do not always do.
    fireEvent.change(screen.getByTestId('upload-input'), {
      target: {
        files: [
          photo('a.jpg'),
          photo('b.jpg'),
          photo('dup.jpg', 'already here'),
          new File(['x'], 'notes.txt', { type: 'text/plain' }),
        ],
      },
    });
    const region = await panel();
    await waitFor(() => expect(within(region).getByText('Import terminé')).toBeInTheDocument(), {
      timeout: 4000,
    });
    expect(within(region).getByLabelText('2 importées')).toHaveTextContent('2');
    expect(within(region).getByLabelText('1 déjà présente')).toHaveTextContent('1');
    expect(within(region).getByText('Déjà dans la bibliothèque')).toBeInTheDocument();
    expect(within(region).getAllByText('Importée')).toHaveLength(2);
    // The text file is not a photo: said, never sent.
    expect(within(region).getByText('notes.txt')).toBeInTheDocument();
    expect(within(region).getByText('Format non pris en charge')).toBeInTheDocument();
    expect(
      mutations
        .filter(([m]) => m === 'POST /assets')
        .map(([, b]) => (b as { filename: string }).filename)
        .sort(),
    ).toEqual(['a.jpg', 'b.jpg']);
    await user.click(within(region).getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('region', { name: 'Import' })).not.toBeInTheDocument();
  });

  it('sends a photo whose type the phone left empty', async () => {
    const mutations = setup();
    renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    fireEvent.change(screen.getByTestId('upload-input'), {
      target: { files: [new File(['x'], 'IMG_1.jpeg', { type: '' })] },
    });
    await waitFor(() => expect(mutations.some(([m]) => m === 'POST /assets')).toBe(true));
  });

  it('says it waits for the phone, and a new version reloads only once the import is closed', async () => {
    const user = userEvent.setup();
    const reload = vi.fn();
    setReload(reload);
    setup();
    renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    await user.click(screen.getByRole('button', { name: 'Importer des photos' }));
    expect(screen.getAllByText('En attente de vos photos').length).toBeGreaterThan(0);
    reloadWhenFree();
    expect(reload).not.toHaveBeenCalled();

    await user.upload(screen.getByTestId('upload-input'), [photo('a.jpg')]);
    await screen.findByText('Import terminé', {}, { timeout: 4000 });
    expect(screen.queryByText('En attente de vos photos')).toBeNull();
    expect(reload).not.toHaveBeenCalled();
    await user.click(within(await panel()).getByRole('button', { name: 'Fermer' }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('forgets a cancelled choice', async () => {
    const user = userEvent.setup();
    setup();
    renderApp('/');
    await screen.findByRole('heading', { name: 'Photos', level: 1 });
    await user.click(screen.getByRole('button', { name: 'Importer des photos' }));
    fireEvent(screen.getByTestId('upload-input'), new Event('cancel'));
    await waitFor(() => expect(screen.queryByText('En attente de vos photos')).toBeNull());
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
