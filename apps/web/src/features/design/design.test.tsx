import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { DOCS, searchDocs } from './registry';

describe('design-system docs', () => {
  it('shows the cover with every section', async () => {
    renderApp('/design');
    expect(await screen.findByRole('heading', { level: 1, name: 'Obscura' })).toBeInTheDocument();
    const nav = screen.getAllByRole('navigation', { name: 'Documentation' })[0]!;
    expect(within(nav).getByRole('link', { name: 'Couleurs' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'SegmentedControl' })).toBeInTheDocument();
  });

  it('renders a component page with its props and neighbours', async () => {
    renderApp('/design/composants/button');
    expect(await screen.findByRole('heading', { level: 1, name: 'Button' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Prop' })).toBeInTheDocument();
    const pager = screen.getByRole('navigation', { name: 'Pages voisines' });
    expect(within(pager).getByRole('link', { name: /IconButton/ })).toBeInTheDocument();
  });

  it('sends unknown pages back to the cover', async () => {
    const { router } = renderApp('/design/composants/nope');
    expect(await screen.findByRole('heading', { level: 1, name: 'Obscura' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/design');
  });

  it('opens a page from the ⌘K search', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/design');
    await screen.findByRole('heading', { level: 1, name: 'Obscura' });
    await user.keyboard('{Meta>}k{/Meta}');
    await user.type(await screen.findByRole('combobox', { name: 'Rechercher une page' }), 'verre');
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { level: 1, name: 'Verre' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/design/fondations/verre');
  });

  it('every page renders', async () => {
    for (const entry of DOCS) {
      const view = renderApp(`/design/${entry.section}/${entry.slug}`);
      expect(
        await screen.findByRole('heading', { level: 1, name: entry.title }, { timeout: 3000 }),
      ).toBeInTheDocument();
      view.unmount();
    }
  }, 30_000);

  it('search ignores case and accents', () => {
    expect(searchDocs('ACCESSIBILITE').map((d) => d.slug)).toContain('accessibilite');
    expect(searchDocs('pastille').map((d) => d.slug)).toContain('chip');
  });
});
