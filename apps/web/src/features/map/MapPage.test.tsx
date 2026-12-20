import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { bffHandlers, server } from '../../test/server';

// jsdom has no WebGL: a stand-in map that keeps its layer click handlers for the test to fire.
const fake = vi.hoisted(() => ({
  handlers: new Map<string, (event: unknown) => void>(),
  options: [] as Record<string, unknown>[],
}));
vi.mock('maplibre-gl', () => ({
  MapLibreMap: class {
    constructor(options: Record<string, unknown>) {
      fake.options.push(options);
    }
    addControl() {}
    on(type: string, layer: string | (() => void), handler?: (event: unknown) => void) {
      if (typeof layer === 'function') {
        if (type === 'load') layer();
      } else if (handler) fake.handlers.set(`${type}:${layer}`, handler);
    }
    addSource() {}
    addLayer() {}
    getSource() {
      return {
        getClusterLeaves: () => Promise.resolve([{ properties: { id: 'p3' } }, { properties: { id: 'p1' } }]),
        getClusterExpansionZoom: () => Promise.resolve(8),
      };
    }
    easeTo() {}
    getCanvas() {
      return { style: {} };
    }
    remove() {}
  },
  NavigationControl: vi.fn(),
  setWorkerUrl: vi.fn(),
}));

describe('map', () => {
  it('shows the photos with a place, a cluster in a panel, and opens one in the viewer', async () => {
    const user = userEvent.setup();
    server.use(...bffHandlers({ authenticated: true }));
    const { router } = renderApp('/map');
    expect(await screen.findByText('4 photos localisées')).toBeInTheDocument();
    await waitFor(() => expect(fake.options.at(-1)?.style).toBe('https://tiles.example/dark.json'));
    // Framed on the photos rather than the whole world.
    expect(fake.options.at(-1)?.bounds).toBeDefined();

    act(() =>
      fake.handlers.get('click:clusters')?.({
        features: [{ properties: { cluster_id: 1 }, geometry: { type: 'Point', coordinates: [135.7, 35] } }],
      }),
    );
    const panel = await screen.findByRole('region', { name: 'Photos de cet endroit' });
    expect(within(panel).getByText('2 éléments')).toBeInTheDocument();
    expect(within(panel).getByText('Kyoto, Japan')).toBeInTheDocument();

    await user.click(within(panel).getAllByRole('button', { name: /^Ouvrir la photo/ })[1] as HTMLElement);
    await waitFor(() => expect(router.state.location.search).toEqual({ asset: 'p1' }));
    expect(await screen.findByRole('dialog', { name: 'Visionneuse' })).toBeInTheDocument();
  });
});
