import type { TimelineAsset, TimelineFilter } from '@obscura/immich-adapter';
import { Button, ContextMenuItem, IconButton, MenuItem, Text } from '@obscura/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import {
  type MouseEvent,
  type ReactNode,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CheckCheck, CircleCheck, LayoutGrid, RectangleHorizontal } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { HeaderSearch } from '../search/HeaderSearch';
import styles from './PhotosPage.module.css';
import { monthLabel, monthPlaces } from './format';
import {
  allAssets,
  loadedAssets,
  monthQuery,
  monthsQuery,
  useDeleteForever,
  useRemoveFromAlbums,
  useRestore,
  useRotate,
  useSetFavorite,
  useTrash,
} from './queries';
import { keyIsTaken } from '../../lib/keys';
import { KEYS, comboLabel, matches } from '../../lib/shortcuts';
import { MarqueeBox } from '../../lib/MarqueeBox';
import { useMarquee } from '../../lib/marquee';
import { AddToAlbumDialog } from '../albums/AddToAlbumDialog';
import { useSetAlbumCover } from '../albums/queries';
import { DateDialog } from './DateDialog';
import { LocationDialog } from './LocationDialog';
import { downloadOriginals } from './download';
import { PageMenu, type PageMenuProps } from '../../app/PageMenu';
import { desktopGroup, desktopOnly } from '../../app/responsive';
import { AssetContextMenu } from './AssetContextMenu';
import { GridSkeleton } from './GridSkeleton';
import { SelectionBar } from './SelectionBar';
import { Timeline } from './Timeline';

const Viewer = lazy(() => import('./viewer/Viewer'));
import type { GuestAccess } from './viewer/Viewer';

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
function Period({ month, filter }: { month: string; filter: TimelineFilter }) {
  const { i18n } = useTranslation();
  const { data } = useQuery(monthQuery(month, filter));
  const places = data ? monthPlaces(data) : '';
  return (
    <Text variant="callout" tone="secondary" className={styles.period}>
      {[monthLabel(month, i18n.language), places].filter(Boolean).join(' · ')}
    </Text>
  );
}

const NO_FILTER: TimelineFilter = {};
const NO_SELECTION = new Set<string>();

export interface PhotoLibraryProps {
  /** Which photos: the whole library by default, or some albums. */
  filter?: TimelineFilter;
  title: ReactNode;
  /** Above the title (e.g. a breadcrumb). */
  eyebrow?: ReactNode;
  /** Extra header buttons, before Sélectionner (computers; phones use `menuItems`). */
  actions?: ReactNode;
  /** Computer: buttons after "Sélect." (e.g. an album's "+"). */
  trailing?: ReactNode;
  /** Hides the computer's fill/fit button (the phone "…" menu keeps it). */
  hideFitButton?: boolean;
  /** Right-click in the page's empty space (computers): items before "Sélectionner". */
  contextItems?: ReactNode;
  /** The page's own items in the phone "…" menu (the same actions as `actions`). */
  menuItems?: ReactNode;
  onMenuCloseAutoFocus?: PageMenuProps['onCloseAutoFocus'];
  /** Between the header and the grid (e.g. sub-album cards). */
  before?: ReactNode;
  /** Shown instead of the default text when there is no photo. */
  empty?: ReactNode;
  /** A guest on a shared link: no selection, import, search or account buttons. */
  guest?: GuestAccess;
  /** The trash: restore or delete for good instead of favourite and trash. */
  trash?: boolean;
  /** An album folder that is one album: a photo can become its cover. */
  coverAlbumId?: string | undefined;
}

/**
 * A photo grid with its sticky header, selection and viewer, for any set of photos: the library
 * (Photos) or one album folder. The viewer opens on the current page with `?asset=<id>`.
 */
export function PhotoLibrary({
  filter = NO_FILTER,
  title,
  eyebrow,
  actions,
  trailing,
  hideFitButton = false,
  contextItems,
  menuItems,
  onMenuCloseAutoFocus,
  before,
  empty,
  guest,
  trash: inTrash = false,
  coverAlbumId,
}: PhotoLibraryProps) {
  const { t } = useTranslation();
  const months = useQuery(monthsQuery(filter));
  const navigate = useNavigate();
  const router = useRouter();
  const { asset: openAsset } = useSearch({ strict: false }) as { asset?: string };
  const client = useQueryClient();
  const favorite = useSetFavorite();
  const trash = useTrash();
  const deleteForever = useDeleteForever();
  const restore = useRestore();
  const removeFromAlbums = useRemoveFromAlbums();
  const rotate = useRotate();
  const setCover = useSetAlbumCover();
  const albumIds = !guest && !inTrash && filter.albumIds?.length ? filter.albumIds : null;

  const [fit, toggleFit] = useFitGrid();
  const [visibleMonth, setVisibleMonth] = useState<string | undefined>();
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const anchor = useRef<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [dating, setDating] = useState<TimelineAsset[] | null>(null);
  const [locating, setLocating] = useState<string[] | null>(null);
  const [adding, setAdding] = useState<string[] | null>(null);
  const [downloading, setDownloading] = useState(false);
  const pageRef = useRef<HTMLElement>(null);
  /** What a drag adds to: the selection before it (⌘/Shift), or nothing. */
  const marqueeBase = useRef<Set<string>>(new Set());
  /** Bumped by every new selection, so a slow "select all" never refills a cleared one. */
  const selectRun = useRef(0);
  /** True when the viewer was opened from the grid: closing it is then a history "back". */
  const openedHere = useRef(false);

  const total = useMemo(() => months.data?.reduce((sum, m) => sum + m.count, 0) ?? 0, [months.data]);
  const monthKeys = useMemo(() => months.data?.map((m) => m.month) ?? [], [months.data]);

  const clear = useCallback(() => {
    selectRun.current += 1;
    setSelecting(false);
    setSelected(new Set());
    anchor.current = null;
  }, []);

  /** Every photo of the page: those on screen at once, the months not loaded yet as they arrive. */
  const selectAll = async () => {
    const run = ++selectRun.current;
    setSelecting(true);
    setSelected(new Set(loadedAssets(client, monthKeys, filter).map((a) => a.id)));
    const all = await allAssets(client, monthKeys, filter);
    if (run === selectRun.current) setSelected(new Set(all.map((a) => a.id)));
  };

  // Dragging a rectangle with the mouse selects the photos under it (computers).
  const marquee = useMarquee(pageRef, {
    enabled: !guest,
    onStart: (additive) => {
      selectRun.current += 1;
      marqueeBase.current = additive && selecting ? new Set(selected) : new Set();
    },
    onChange: (ids) => {
      setSelecting(true);
      setSelected(new Set([...marqueeBase.current, ...ids]));
    },
    onEnd: (ids) => {
      if (marqueeBase.current.size === 0 && ids.size === 0) clear();
    },
  });

  const toggle = (id: string) => {
    selectRun.current += 1;
    // Unselecting the last photo leaves selection mode, like Photos.
    if (selected.size === 1 && selected.has(id)) return clear();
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
    const ordered = loadedAssets(client, monthKeys, filter).map((a) => a.id);
    const a = ordered.indexOf(anchor.current ?? to);
    const b = ordered.indexOf(to);
    if (a < 0 || b < 0) return toggle(to);
    const [from, until] = a < b ? [a, b] : [b, a];
    setSelecting(true);
    setSelected((current) => new Set([...current, ...ordered.slice(from, until + 1)]));
    anchor.current = to;
  };

  const onTileClick = (event: MouseEvent, asset: TimelineAsset) => {
    if (!guest && event.shiftKey && (selecting || anchor.current)) return selectRange(asset.id);
    if (!guest && (selecting || event.metaKey || event.ctrlKey)) return toggle(asset.id);
    openedHere.current = true;
    void navigate({ to: '.', search: (prev) => ({ ...prev, asset: asset.id }) });
  };

  const selectedAssets = () => loadedAssets(client, monthKeys, filter).filter((a) => selected.has(a.id));
  const allFavorite = selected.size > 0 && selectedAssets().every((a) => a.isFavorite);

  const download = async (ids: string[]) => {
    setDownloading(true);
    try {
      await downloadOriginals(ids);
    } finally {
      setDownloading(false);
    }
  };

  const ids = () => [...selected];
  const has = selected.size > 0;
  const single = selected.size === 1 ? ids()[0] : undefined;
  /** What the selection can do here; the bar, the keys and the menus share these. */
  const act = {
    favorite: !inTrash ? () => favorite.mutate({ ids: ids(), isFavorite: !allFavorite }) : undefined,
    addToAlbum: !inTrash ? () => setAdding(ids()) : undefined,
    date: !inTrash ? () => setDating(selectedAssets()) : undefined,
    location: !inTrash ? () => setLocating(ids()) : undefined,
    download: () => void download(ids()),
    rotate: !inTrash
      ? (by: 90 | -90) =>
          rotate.mutate({
            ids: selectedAssets()
              .filter((a) => a.kind === 'image')
              .map((a) => a.id),
            by,
          })
      : undefined,
    trash: () => setConfirming(true),
    restore: inTrash ? () => restore.mutate(ids(), { onSuccess: clear }) : undefined,
    removeFromAlbum: albumIds
      ? () => removeFromAlbums.mutate({ albumIds, ids: ids() }, { onSuccess: clear })
      : undefined,
    cover:
      coverAlbumId && single
        ? () => setCover.mutate({ albumId: coverAlbumId, assetId: single }, { onSuccess: clear })
        : undefined,
  };

  // Keyboard (computers), from `lib/shortcuts.ts`: ⌘/Ctrl A selects everything, G switches the
  // layout; with a selection every action of the bar has its key. The viewer has its own keys.
  useEffect(() => {
    if (guest || openAsset) return;
    const onKey = (e: KeyboardEvent) => {
      if (keyIsTaken(e)) return;
      const run = (action: (() => void) | undefined) => {
        if (!action) return;
        e.preventDefault();
        action();
      };
      if (matches(e, KEYS.selectAll)) return total > 0 && run(() => void selectAll());
      if (matches(e, KEYS.layout) && total > 0) return run(toggleFit);
      if (!selecting) return;
      if (matches(e, KEYS.deselectAll) || e.key === 'Escape') return run(clear);
      if (!has) return;
      if (matches(e, KEYS.favorite)) run(act.favorite);
      else if (matches(e, KEYS.addToAlbum)) run(act.addToAlbum);
      else if (matches(e, KEYS.date)) run(act.date);
      else if (matches(e, KEYS.location)) run(act.location);
      else if (matches(e, KEYS.download)) run(act.download);
      else if (matches(e, KEYS.removeFromAlbum)) run(act.removeFromAlbum);
      else if (matches(e, KEYS.trash)) run(act.trash);
      else if (matches(e, KEYS.cover)) run(act.cover);
      else if (inTrash && matches(e, KEYS.restore)) run(act.restore);
      else if (matches(e, KEYS.rotate)) run(act.rotate && (() => act.rotate?.(90)));
      else if (matches(e, KEYS.rotateLeft)) run(act.rotate && (() => act.rotate?.(-90)));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const closeViewer = () => {
    if (openedHere.current) {
      openedHere.current = false;
      router.history.back();
    } else {
      void navigate({ to: '.', search: ({ asset: _closed, ...prev }) => prev, replace: true });
    }
  };

  return (
    <>
      <AssetContextMenu
        className={styles.contextArea}
        filter={filter}
        monthKeys={monthKeys}
        trash={inTrash}
        selected={selecting ? selected : NO_SELECTION}
        disabled={Boolean(guest)}
        onOpen={(asset) => {
          openedHere.current = true;
          void navigate({ to: '.', search: (prev) => ({ ...prev, asset: asset.id }) });
        }}
        onSelect={toggle}
        onDone={clear}
        albumIds={albumIds}
        coverAlbumId={coverAlbumId}
        pageItems={
          (contextItems || total > 0) && (
            <>
              {contextItems}
              {!selecting && total > 0 && (
                <ContextMenuItem icon={<CircleCheck />} onSelect={() => setSelecting(true)}>
                  {t('context.select')}
                </ContextMenuItem>
              )}
              {total > 0 && selected.size < total && (
                <ContextMenuItem
                  icon={<CheckCheck />}
                  shortcut={comboLabel(KEYS.selectAll)}
                  onSelect={() => void selectAll()}
                >
                  {t('selection.all')}
                </ContextMenuItem>
              )}
            </>
          )
        }
      >
        <section className={styles.page} ref={pageRef}>
          <header className={styles.top}>
            <div className={styles.heading}>
              {eyebrow}
              <Text variant="largeTitle" as="h1" className={styles.title}>
                {title}
              </Text>
              {visibleMonth ? (
                <Period month={visibleMonth} filter={filter} />
              ) : (
                months.data && (
                  <Text variant="callout" tone="secondary">
                    {t('photos.count', { count: total })}
                  </Text>
                )
              )}
            </div>
            {!guest && <HeaderSearch />}
            <div className={styles.actions}>
              {actions && <span className={desktopGroup}>{actions}</span>}
              {!guest && (
                <PageMenu {...(onMenuCloseAutoFocus ? { onCloseAutoFocus: onMenuCloseAutoFocus } : {})}>
                  {menuItems}
                  {total > 0 && (
                    <MenuItem icon={fit ? <LayoutGrid /> : <RectangleHorizontal />} onSelect={toggleFit}>
                      {fit ? t('photos.fillTiles') : t('photos.fitTiles')}
                    </MenuItem>
                  )}
                </PageMenu>
              )}
              {total > 0 && !hideFitButton && (
                <IconButton
                  className={guest ? undefined : desktopOnly}
                  variant="filled"
                  size="sm"
                  label={fit ? t('photos.fillTiles') : t('photos.fitTiles')}
                  icon={fit ? <LayoutGrid /> : <RectangleHorizontal />}
                  onClick={toggleFit}
                />
              )}
              {!guest && total > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  {...(selecting ? {} : { 'aria-label': t('photos.select') })}
                  onClick={() => (selecting ? clear() : setSelecting(true))}
                >
                  {selecting ? t('photos.done') : t('photos.selectShort')}
                </Button>
              )}
              {!guest && trailing && <span className={desktopGroup}>{trailing}</span>}
            </div>
          </header>

          {before}
          {months.isPending && (
            <GridSkeleton
              label={t('photos.loading')}
              className={styles.skeletonGrid}
              tileClassName={styles.skeletonTile}
              count={32}
            />
          )}
          {months.isError && (
            <Text role="alert" tone="secondary">
              {t('photos.error')}
            </Text>
          )}
          {months.data?.length === 0 && (empty ?? <Text tone="secondary">{t('photos.empty')}</Text>)}
          {months.data && months.data.length > 0 && (
            <Timeline
              months={months.data}
              filter={filter}
              fit={fit}
              onVisibleMonth={setVisibleMonth}
              isSelected={(id) => (selecting ? selected.has(id) : undefined)}
              onTileClick={onTileClick}
              onTileLongPress={(asset) => !guest && toggle(asset.id)}
              hideFavorites={Boolean(guest) || inTrash}
            />
          )}
        </section>
      </AssetContextMenu>

      {selecting && (
        <SelectionBar
          count={selected.size}
          allFavorite={allFavorite}
          confirming={confirming}
          onConfirmingChange={setConfirming}
          onSelectAll={selected.size < total ? () => void selectAll() : undefined}
          onDownload={act.download}
          downloading={downloading}
          onAddToAlbum={act.addToAlbum}
          onEditDate={act.date}
          onLocate={act.location}
          onRotate={act.rotate}
          rotating={rotate.isPending}
          onCover={act.cover}
          onRemoveFromAlbum={act.removeFromAlbum}
          onClear={clear}
          onFavorite={(isFavorite) => favorite.mutate({ ids: ids(), isFavorite })}
          onTrash={async () => {
            await (inTrash ? deleteForever : trash).mutateAsync(ids());
            clear();
          }}
          trash={inTrash ? { onRestore: () => restore.mutate(ids(), { onSuccess: clear }) } : undefined}
        />
      )}

      <MarqueeBox box={marquee} />
      {adding && <AddToAlbumDialog ids={adding} onClose={() => setAdding(null)} onAdded={clear} />}
      {dating && <DateDialog photos={dating} onClose={() => setDating(null)} onDone={clear} />}
      {locating && <LocationDialog ids={locating} onClose={() => setLocating(null)} onDone={clear} />}

      {openAsset && months.data && (
        <Suspense fallback={null}>
          <Viewer
            assetId={openAsset}
            months={months.data}
            filter={filter}
            {...(guest ? { guest } : {})}
            trash={inTrash}
            onClose={closeViewer}
            onNavigate={(id) =>
              void navigate({ to: '.', search: (prev) => ({ ...prev, asset: id }), replace: true })
            }
          />
        </Suspense>
      )}
    </>
  );
}
