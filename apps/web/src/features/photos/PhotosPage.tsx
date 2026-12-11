import type { TimelineAsset } from '@obscura/immich-adapter';
import { Button, IconButton, Spinner, Text } from '@obscura/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import { type MouseEvent, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, RectangleHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import styles from './PhotosPage.module.css';
import { monthLabel, monthPlaces } from './format';
import { loadedAssets, monthQuery, monthsQuery, useSetFavorite, useTrash } from './queries';
import { AccountButton } from '../auth/AccountButton';
import { SelectionBar } from './SelectionBar';
import { Timeline } from './Timeline';

const Viewer = lazy(() => import('./viewer/Viewer'));

const GRID_KEY = 'obscura.grid';

/** Aspect-ratio grid (whole photos) or square tiles, remembered on this device. */
function useFitGrid() {
  const [fit, setFit] = useState(() => {
    try {
      return localStorage.getItem(GRID_KEY) !== 'fill';
    } catch {
      return true;
    }
  });
  const toggle = () =>
    setFit((value) => {
      try {
        localStorage.setItem(GRID_KEY, value ? 'fill' : 'fit');
      } catch {
        /* private mode: keep it for this visit only */
      }
      return !value;
    });
  return [fit, toggle] as const;
}

/** The period on screen, under the title: "April 2024 · Kyoto". */
function Period({ month }: { month: string }) {
  const { i18n } = useTranslation();
  const { data } = useQuery(monthQuery(month));
  const places = data ? monthPlaces(data) : '';
  return (
    <Text variant="callout" tone="secondary" className={styles.period}>
      {[monthLabel(month, i18n.language), places].filter(Boolean).join(' · ')}
    </Text>
  );
}

export function PhotosPage() {
  const { t } = useTranslation();
  const months = useQuery(monthsQuery());
  const navigate = useNavigate();
  const router = useRouter();
  const { asset: openAsset } = useSearch({ strict: false }) as { asset?: string };
  const client = useQueryClient();
  const favorite = useSetFavorite();
  const trash = useTrash();

  const [fit, toggleFit] = useFitGrid();
  const [visibleMonth, setVisibleMonth] = useState<string | undefined>();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const anchor = useRef<string | null>(null);
  /** True when the viewer was opened from the grid: closing it is then a history "back". */
  const openedHere = useRef(false);

  const total = useMemo(() => months.data?.reduce((sum, m) => sum + m.count, 0) ?? 0, [months.data]);
  const monthKeys = useMemo(() => months.data?.map((m) => m.month) ?? [], [months.data]);

  const clear = useCallback(() => {
    setSelecting(false);
    setSelected(new Set());
    anchor.current = null;
  }, []);

  useEffect(() => {
    if (!selecting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !openAsset) clear();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selecting, openAsset, clear]);

  const toggle = (id: string) => {
    setSelecting(true);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    anchor.current = id;
  };

  const selectRange = (to: string) => {
    const ordered = loadedAssets(client, monthKeys).map((a) => a.id);
    const a = ordered.indexOf(anchor.current ?? to);
    const b = ordered.indexOf(to);
    if (a < 0 || b < 0) return toggle(to);
    const [from, until] = a < b ? [a, b] : [b, a];
    setSelecting(true);
    setSelected((current) => new Set([...current, ...ordered.slice(from, until + 1)]));
    anchor.current = to;
  };

  const onTileClick = (event: MouseEvent, asset: TimelineAsset) => {
    if (event.shiftKey && (selecting || anchor.current)) return selectRange(asset.id);
    if (selecting || event.metaKey || event.ctrlKey) return toggle(asset.id);
    openedHere.current = true;
    void navigate({ to: '/', search: { asset: asset.id } });
  };

  const selectedAssets = () => loadedAssets(client, monthKeys).filter((a) => selected.has(a.id));
  const allFavorite = selected.size > 0 && selectedAssets().every((a) => a.isFavorite);

  const closeViewer = () => {
    if (openedHere.current) {
      openedHere.current = false;
      router.history.back();
    } else {
      void navigate({ to: '/', search: {}, replace: true });
    }
  };

  return (
    <section className={styles.page}>
      <header className={styles.top}>
        <div className={styles.heading}>
          <Text variant="largeTitle" as="h1" className={styles.title}>
            {t('photos.title')}
          </Text>
          {visibleMonth ? (
            <Period month={visibleMonth} />
          ) : (
            months.data && (
              <Text variant="callout" tone="secondary">
                {t('photos.count', { count: total })}
              </Text>
            )
          )}
        </div>
        <div className={styles.actions}>
          {total > 0 && (
            <IconButton
              variant="filled"
              size="sm"
              label={fit ? t('photos.fillTiles') : t('photos.fitTiles')}
              icon={fit ? <LayoutGrid /> : <RectangleHorizontal />}
              onClick={toggleFit}
            />
          )}
          {total > 0 && (
            <Button size="sm" variant="secondary" onClick={() => (selecting ? clear() : setSelecting(true))}>
              {selecting ? t('photos.done') : t('photos.select')}
            </Button>
          )}
          <AccountButton />
        </div>
      </header>

      {months.isPending && <Spinner label={t('photos.loading')} />}
      {months.isError && (
        <Text role="alert" tone="secondary">
          {t('photos.error')}
        </Text>
      )}
      {months.data?.length === 0 && <Text tone="secondary">{t('photos.empty')}</Text>}
      {months.data && months.data.length > 0 && (
        <Timeline
          months={months.data}
          fit={fit}
          onVisibleMonth={setVisibleMonth}
          isSelected={(id) => (selecting ? selected.has(id) : undefined)}
          onTileClick={onTileClick}
          onTileLongPress={(asset) => toggle(asset.id)}
        />
      )}

      {selecting && (
        <SelectionBar
          count={selected.size}
          allFavorite={allFavorite}
          onClear={clear}
          onFavorite={(isFavorite) => favorite.mutate({ ids: [...selected], isFavorite })}
          onTrash={async () => {
            await trash.mutateAsync([...selected]);
            clear();
          }}
        />
      )}

      {openAsset && months.data && (
        <Suspense fallback={null}>
          <Viewer
            assetId={openAsset}
            months={months.data}
            onClose={closeViewer}
            onNavigate={(id) => void navigate({ to: '/', search: { asset: id }, replace: true })}
          />
        </Suspense>
      )}
    </section>
  );
}
