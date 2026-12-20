import type { MapMarker, TimelineAsset } from '@obscura/immich-adapter';
import { Glass, IconButton, Skeleton, Text, cx } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import { type GeoJSONSource, MapLibreMap, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { X } from 'lucide-react';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageMenu } from '../../app/PageMenu';
import { immich } from '../../lib/immich';
import page from '../photos/PhotosPage.module.css';
import { HeaderSearch } from '../search/HeaderSearch';
import { boundsOf, placeLabel, toFeatures } from './geo';
import styles from './MapPage.module.css';
import { mapStyleQuery, markersQuery } from './queries';

const Viewer = lazy(() => import('../photos/viewer/Viewer'));

// MapLibre looks for its worker next to its own file, which the bundle moves: point it at the copy
// Vite emits.
setWorkerUrl(workerUrl);

/** What the viewer needs to walk through photos picked on the map (it fetches the rest). */
const asAsset = (m: MapMarker): TimelineAsset => ({
  id: m.id,
  kind: 'image',
  ratio: 1,
  thumbhash: null,
  takenAt: '',
  isFavorite: false,
  durationMs: null,
  city: m.city,
  country: m.country,
  isLivePhoto: false,
});

/**
 * `/map`: every photo with a place, grouped into clusters that split as you zoom in. A cluster opens
 * its photos in a panel; a photo opens the viewer (`?asset=`), walking through that cluster.
 */
export function MapPage() {
  const { t } = useTranslation();
  const markers = useQuery(markersQuery);
  const style = useQuery(mapStyleQuery);
  const navigate = useNavigate();
  const router = useRouter();
  const { asset: openAsset } = useSearch({ strict: false }) as { asset?: string };
  const container = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<MapMarker[] | null>(null);
  // The skeleton stays until the map has drawn its style (slow phones show grey for seconds).
  const [ready, setReady] = useState(false);
  const byId = useMemo(() => new Map(markers.data?.map((m) => [m.id, m]) ?? []), [markers.data]);
  const openedHere = useRef(false);

  const open = (id: string) => {
    openedHere.current = true;
    void navigate({ to: '.', search: { asset: id } });
  };
  // Latest values for the map's own event handlers, set up once.
  const latest = useRef({ byId, open });
  useEffect(() => {
    latest.current = { byId, open };
  });

  useEffect(() => {
    const root = container.current;
    if (!root || !style.data || !markers.data) return;
    const data = toFeatures(markers.data);
    const bounds = boundsOf(markers.data);
    const map = new MapLibreMap({
      container: root,
      style: style.data,
      attributionControl: { compact: true },
      ...(bounds
        ? { bounds, fitBoundsOptions: { padding: 64, maxZoom: 12 } }
        : { center: [0, 20], zoom: 1.5 }),
    });
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');

    map.on('load', () => {
      setReady(true);
      map.addSource('photos', {
        type: 'geojson',
        data,
        cluster: true,
        clusterRadius: 48,
        clusterMaxZoom: 16,
      });
      map.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'photos',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#f5f5f7',
          'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 100, 26],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#000000',
        },
      });
      map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'photos',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': '{point_count_abbreviated}',
          'text-size': 12,
          // Counts always show, over the map's own place names.
          'text-allow-overlap': true,
          'text-ignore-placement': true,
        },
        paint: { 'text-color': '#000000' },
      });
      map.addLayer({
        id: 'photo',
        type: 'circle',
        source: 'photos',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': '#f5f5f7',
          'circle-radius': 7,
          'circle-stroke-width': 2,
          'circle-stroke-color': '#000000',
        },
      });
    });

    map.on('click', 'clusters', (event) => {
      const feature = event.features?.[0];
      const clusterId = feature?.properties.cluster_id as number | undefined;
      if (clusterId === undefined || feature?.geometry.type !== 'Point') return;
      const source = map.getSource<GeoJSONSource>('photos');
      void source?.getClusterLeaves(clusterId, Infinity, 0).then((leaves) => {
        const ids = leaves.map((leaf) => leaf.properties?.id as string);
        setPicked(ids.map((id) => latest.current.byId.get(id)).filter((m): m is MapMarker => Boolean(m)));
      });
      void source?.getClusterExpansionZoom(clusterId).then((zoom) => {
        if (feature.geometry.type === 'Point')
          map.easeTo({ center: feature.geometry.coordinates as [number, number], zoom });
      });
    });
    map.on('click', 'photo', (event) => {
      const id = event.features?.[0]?.properties.id as string | undefined;
      const marker = id ? latest.current.byId.get(id) : undefined;
      if (!marker) return;
      setPicked([marker]);
      latest.current.open(marker.id);
    });
    for (const layer of ['clusters', 'photo']) {
      map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''));
    }
    return () => map.remove();
  }, [style.data, markers.data]);

  const sequence = (
    picked ?? (openAsset && byId.get(openAsset) ? [byId.get(openAsset) as MapMarker] : [])
  ).map(asAsset);
  const place = picked ? placeLabel(picked) : null;

  return (
    <section className={`${page.page} ${styles.page}`}>
      <header className={page.top}>
        <div className={page.heading}>
          <Text variant="largeTitle" as="h1" className={page.title}>
            {t('map.title')}
          </Text>
          {markers.data && (
            <Text variant="callout" tone="secondary">
              {t('map.count', { count: markers.data.length })}
            </Text>
          )}
        </div>
        <HeaderSearch />
        <div className={page.actions}>
          <PageMenu />
        </div>
      </header>

      <div className={styles.frame}>
        {!ready && !markers.isError && !style.isError && <Skeleton className={styles.skeleton} />}
        {(markers.isError || style.isError) && (
          <Text role="alert" tone="secondary" className={styles.message}>
            {t('map.error')}
          </Text>
        )}
        <div
          ref={container}
          className={cx(styles.map, !ready && styles.loading)}
          aria-label={t('map.title')}
          role="region"
        />

        {picked && picked.length > 0 && (
          <Glass level="thick" className={styles.panel} role="region" aria-label={t('map.picked')}>
            <div className={styles.panelHead}>
              <div>
                <Text variant="headline" as="h2">
                  {t('photos.count', { count: picked.length })}
                </Text>
                {place && (
                  <Text variant="caption" tone="secondary">
                    {place}
                  </Text>
                )}
              </div>
              <IconButton
                label={t('map.closePanel')}
                icon={<X />}
                size="sm"
                onClick={() => setPicked(null)}
              />
            </div>
            <ul className={styles.thumbs}>
              {picked.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    className={styles.thumb}
                    onClick={() => open(m.id)}
                    aria-label={t('map.openPhoto', {
                      place: [m.city, m.country].filter(Boolean).join(', ') || t('map.unknownPlace'),
                    })}
                  >
                    <img src={immich.assetThumbnailUrl(m.id)} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
          </Glass>
        )}
      </div>

      {openAsset && (
        <Suspense fallback={null}>
          <Viewer
            assetId={openAsset}
            sequence={sequence}
            onClose={() => {
              if (openedHere.current) {
                openedHere.current = false;
                router.history.back();
              } else void navigate({ to: '.', search: {}, replace: true });
            }}
            onNavigate={(id) => void navigate({ to: '.', search: { asset: id }, replace: true })}
          />
        </Suspense>
      )}
    </section>
  );
}
