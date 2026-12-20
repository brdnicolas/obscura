import type { Face, TimelineAsset, TimelineFilter, TimelineMonth } from '@obscura/immich-adapter';
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFullscreen,
  Glass,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Spinner,
  Text,
  cx,
} from '@obscura/ui';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderPlus,
  Heart,
  Info,
  MoreHorizontal,
  RotateCcw,
  RotateCcwSquare,
  RotateCwSquare,
  MapPin,
  ScanFace,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../../lib/immich';
import { DateDialog } from '../DateDialog';
import { downloadOriginals } from '../download';
import { dayLabel, placeOf, timeLabel } from '../format';
import {
  assetQuery,
  facesQuery,
  monthQuery,
  useAddFace,
  useDeleteForever,
  useRestore,
  useRotate,
  useSetFavorite,
  useTrash,
} from '../queries';
import { type Combo, KEYS, comboLabel, matches } from '../../../lib/shortcuts';
import { AddToAlbumDialog } from '../../albums/AddToAlbumDialog';
import { PickPersonDialog } from '../../people/PickPersonDialog';
import { useCreatePerson } from '../../people/queries';
import { FaceEditContext } from './faceEdit';
import { FaceLayer } from './FaceLayer';
import { LocationDialog } from '../LocationDialog';
import { InfoPanel } from './InfoPanel';
import { Stage } from './Stage';
import { useMediaQuery } from './useMediaQuery';
import styles from './Viewer.module.css';

const NO_FILTER: TimelineFilter = {};

interface ViewerProps {
  assetId: string;
  /** The timeline the arrows walk through, month by month… */
  months?: TimelineMonth[];
  /** …or a plain list in its own order (search results, best match first). */
  sequence?: TimelineAsset[];
  /** The set of photos browsed with the arrows (the library or an album). */
  filter?: TimelineFilter;
  onClose: () => void;
  onNavigate: (assetId: string) => void;
  /** A guest on a shared link: no favourite or trash, download only if the link allows it. */
  guest?: GuestAccess;
  /** Browsing the trash: restore, or delete for good, instead of favourite and trash. */
  trash?: boolean;
}

export interface GuestAccess {
  allowDownload: boolean;
}

/** Full-screen viewer over the grid: the photo, and around it only glass. */
const NO_MONTHS: TimelineMonth[] = [];

export default function Viewer({
  assetId,
  months = NO_MONTHS,
  sequence,
  filter = NO_FILTER,
  onClose,
  onNavigate,
  guest,
  trash: inTrash = false,
}: ViewerProps) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const details = useQuery(assetQuery(assetId));
  const favorite = useSetFavorite();
  const toTrash = useTrash();
  const deleteForever = useDeleteForever();
  const restore = useRestore();
  const remove = inTrash ? deleteForever : toTrash;
  const [info, setInfo] = useState(false);
  const [chrome, setChrome] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [dating, setDating] = useState(false);
  const [adding, setAdding] = useState(false);
  const [locating, setLocating] = useState(false);
  const rotate = useRotate();
  const compact = useMediaQuery('(max-width: 767px)');
  const touch = useMediaQuery('(pointer: coarse)');
  const keyOf = (combo: Combo) => (touch ? {} : { shortcut: comboLabel(combo) });

  // The month holding this asset: from the grid's cache, else from the asset's own date.
  const monthIndex = useMemo(() => {
    const cached = months.findIndex((m) =>
      client.getQueryData(monthQuery(m.month, filter).queryKey)?.some((a) => a.id === assetId),
    );
    if (cached >= 0) return cached;
    const taken = details.data?.takenAt.slice(0, 7);
    return taken ? months.findIndex((m) => m.month.startsWith(taken)) : -1;
  }, [months, client, assetId, details.data, filter]);

  // Previous, current and next month, so arrows keep working across month boundaries.
  const around = sequence || monthIndex < 0 ? [] : months.slice(Math.max(0, monthIndex - 1), monthIndex + 2);
  const monthData = useQueries({ queries: around.map((m) => monthQuery(m.month, filter)) });
  const ordered = sequence ?? monthData.flatMap((q) => q.data ?? []);
  const position = ordered.findIndex((a) => a.id === assetId);
  const current: TimelineAsset | undefined = ordered[position];
  const previous = position > 0 ? ordered[position - 1] : undefined;
  const next = position >= 0 ? ordered[position + 1] : undefined;

  const isFavorite = details.data?.isFavorite ?? current?.isFavorite ?? false;
  const kind = details.data?.kind ?? current?.kind ?? 'image';

  // Warm up the neighbours so the next swipe is instant.
  useEffect(() => {
    for (const neighbour of [previous, next]) {
      if (neighbour?.kind === 'image')
        new Image().src = immich.assetThumbnailUrl(neighbour.id, 'preview', neighbour.thumbhash);
    }
  }, [previous, next]);

  const go = (target: TimelineAsset | undefined) => target && onNavigate(target.id);
  const toggleFavorite = () => favorite.mutate({ ids: [assetId], isFavorite: !isFavorite });
  const download = () => void downloadOriginals([assetId], details.data?.fileName ?? '');
  /** Trash (library) or delete for good (trash), or restore: then on to a neighbour. */
  const leave = async (action: typeof remove | typeof restore) => {
    const after = next ?? previous;
    await action.mutateAsync([assetId]);
    setConfirming(false);
    if (after) onNavigate(after.id);
    else onClose();
  };

  const owner = !guest && !inTrash;
  const isImage = kind === 'image';
  const turn = (by: 90 | -90) => rotate.mutate({ ids: [assetId], by });

  // Faces: the one hovered in the info panel is outlined on the photo; P draws a new one.
  const editFaces = owner && isImage;
  const [highlight, setHighlight] = useState<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const faces = useQuery({ ...facesQuery(assetId), enabled: editFaces && (info || drawing) });
  const [drawn, setDrawn] = useState<Face['box'] | null>(null);
  const addFace = useAddFace(assetId);
  const createPerson = useCreatePerson();
  const draw = useCallback(() => {
    setChrome(true);
    setDrawing(true);
  }, []);
  const stopDrawing = useCallback(() => setDrawing(false), []);
  const faceEdit = useMemo(() => ({ highlight, setHighlight, draw }), [highlight, draw]);

  // Keys (`lib/shortcuts.ts`): arrows walk, I info, F favourite, A album, D date, R / ⇧R turn,
  // ⇧D download, Delete trash; Escape closes (the dialog does it).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (confirming || dating || adding || locating || drawing || drawn) return;
      if ((e.target as HTMLElement | null)?.closest('input, textarea, [role="menu"]')) return;
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
      let action: (() => void) | undefined;
      if (plain && e.key === 'ArrowLeft') action = () => go(previous);
      else if (plain && e.key === 'ArrowRight') action = () => go(next);
      else if (matches(e, KEYS.info)) action = () => setInfo((v) => !v);
      else if (matches(e, KEYS.download) && (!guest || guest.allowDownload)) action = download;
      else if (guest) return;
      else if (inTrash && matches(e, KEYS.restore)) action = () => void leave(restore);
      else if (matches(e, KEYS.trash)) action = () => setConfirming(true);
      else if (!owner) return;
      else if (matches(e, KEYS.favorite)) action = toggleFavorite;
      else if (matches(e, KEYS.addToAlbum)) action = () => setAdding(true);
      else if (matches(e, KEYS.date) && takenAt) action = () => setDating(true);
      else if (matches(e, KEYS.location)) action = () => setLocating(true);
      else if (matches(e, KEYS.rotate) && isImage) action = () => turn(90);
      else if (matches(e, KEYS.rotateLeft) && isImage) action = () => turn(-90);
      else if (matches(e, KEYS.addFace) && editFaces) action = draw;
      if (!action) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const takenAt = details.data?.takenAt ?? current?.takenAt;
  const place = current ? placeOf(current) : (details.data?.city ?? details.data?.country ?? null);

  const actions = guest ? (
    <>
      <IconButton
        label={info ? t('viewer.hideInfo') : t('viewer.info')}
        icon={<Info />}
        pressed={info}
        onClick={() => setInfo((v) => !v)}
      />
      {guest.allowDownload && (
        <IconButton label={t('viewer.download')} icon={<Download />} onClick={download} />
      )}
    </>
  ) : inTrash ? (
    <>
      <IconButton
        label={t('trash.restore')}
        icon={<RotateCcw />}
        disabled={restore.isPending}
        onClick={() => void leave(restore)}
      />
      <IconButton
        label={info ? t('viewer.hideInfo') : t('viewer.info')}
        icon={<Info />}
        pressed={info}
        onClick={() => setInfo((v) => !v)}
      />
      <Menu>
        <MenuTrigger asChild>
          <IconButton label={t('viewer.more')} icon={<MoreHorizontal />} tooltip={false} />
        </MenuTrigger>
        <MenuContent inset={compact ? 4 : 0}>
          <MenuItem icon={<Download />} onSelect={download}>
            {t('viewer.download')}
          </MenuItem>
          <MenuItem icon={<Trash2 />} destructive onSelect={() => setConfirming(true)}>
            {t('trash.deleteForever')}
          </MenuItem>
        </MenuContent>
      </Menu>
    </>
  ) : (
    <>
      <IconButton
        label={isFavorite ? t('viewer.unfavorite') : t('viewer.favorite')}
        icon={<Heart fill={isFavorite ? 'currentColor' : 'none'} />}
        pressed={isFavorite}
        onClick={toggleFavorite}
      />
      <IconButton
        label={info ? t('viewer.hideInfo') : t('viewer.info')}
        icon={<Info />}
        pressed={info}
        onClick={() => setInfo((v) => !v)}
      />
      <Menu>
        <MenuTrigger asChild>
          <IconButton label={t('viewer.more')} icon={<MoreHorizontal />} tooltip={false} />
        </MenuTrigger>
        {/* In the phone capsule the button sits 4px (--space-1) inside it: line up with the capsule. */}
        <MenuContent inset={compact ? 4 : 0}>
          {editFaces && (
            <MenuItem icon={<ScanFace />} onSelect={draw} {...keyOf(KEYS.addFace)}>
              {t('faces.add')}
            </MenuItem>
          )}
          <MenuItem icon={<FolderPlus />} onSelect={() => setAdding(true)} {...keyOf(KEYS.addToAlbum)}>
            {t('addToAlbum.menu')}
          </MenuItem>
          <MenuItem
            icon={<CalendarClock />}
            onSelect={() => setDating(true)}
            disabled={!takenAt}
            {...keyOf(KEYS.date)}
          >
            {t('date.menu')}
          </MenuItem>
          <MenuItem icon={<MapPin />} onSelect={() => setLocating(true)} {...keyOf(KEYS.location)}>
            {t('location.menu')}
          </MenuItem>
          {isImage && (
            <>
              <MenuItem
                icon={<RotateCwSquare />}
                onSelect={() => turn(90)}
                disabled={rotate.isPending}
                {...keyOf(KEYS.rotate)}
              >
                {rotate.isPending ? t('rotate.busy') : t('rotate.right')}
              </MenuItem>
              <MenuItem
                icon={<RotateCcwSquare />}
                onSelect={() => turn(-90)}
                disabled={rotate.isPending}
                {...keyOf(KEYS.rotateLeft)}
              >
                {t('rotate.left')}
              </MenuItem>
            </>
          )}
          <MenuItem icon={<Download />} onSelect={download} {...keyOf(KEYS.download)}>
            {t('viewer.download')}
          </MenuItem>
          <MenuItem icon={<Trash2 />} destructive onSelect={() => setConfirming(true)} {...keyOf(KEYS.trash)}>
            {t('viewer.trash')}
          </MenuItem>
        </MenuContent>
      </Menu>
    </>
  );

  return (
    <Dialog
      open
      onOpenChange={(open) =>
        !open && !confirming && !dating && !adding && !locating && !drawing && !drawn && onClose()
      }
    >
      <DialogFullscreen title={t('viewer.title')} className={styles.viewer}>
        <Stage
          key={assetId}
          assetId={assetId}
          kind={kind}
          thumbhash={details.data?.thumbhash ?? current?.thumbhash ?? null}
          alt={takenAt ? dayLabel(takenAt, i18n.language) : ''}
          onPrevious={previous ? () => go(previous) : undefined}
          onNext={next ? () => go(next) : undefined}
          onDismiss={onClose}
          onTap={() => setChrome((v) => !v)}
          ratio={details.data?.width && details.data.height ? details.data.width / details.data.height : null}
          overlay={
            editFaces && (drawing || highlight || drawn) ? (
              <FaceLayer
                faces={faces.data ?? []}
                highlight={highlight}
                drawing={drawing}
                pending={drawn}
                onCancel={stopDrawing}
                onDrawn={(box) => {
                  setDrawing(false);
                  setDrawn(box);
                }}
              />
            ) : null
          }
        />

        <div className={cx(styles.chrome, !chrome && styles.hidden)}>
          <Glass level="regular" radius="pill" className={styles.toolbar}>
            <IconButton label={t('viewer.back')} icon={<ChevronLeft />} onClick={onClose} />
            <div className={styles.title}>
              {takenAt && (
                <Text variant="callout" as="span" className={styles.date}>
                  {dayLabel(takenAt, i18n.language)}
                </Text>
              )}
              <Text variant="caption" tone="secondary" as="span">
                {[place, takenAt && timeLabel(takenAt, i18n.language)].filter(Boolean).join(' · ')}
              </Text>
            </div>
            {compact ? <span aria-hidden /> : <div className={styles.actions}>{actions}</div>}
          </Glass>

          {/* On a phone the title gets the whole top bar; the actions move to a bar at the bottom. */}
          {compact && (
            <Glass level="regular" radius="pill" className={styles.bottomBar}>
              {actions}
            </Glass>
          )}

          {previous && (
            <IconButton
              variant="glass"
              size="lg"
              className={cx(styles.arrow, styles.arrowLeft)}
              label={t('viewer.previous')}
              icon={<ChevronLeft />}
              onClick={() => go(previous)}
            />
          )}
          {next && (
            <IconButton
              variant="glass"
              size="lg"
              className={cx(styles.arrow, styles.arrowRight)}
              label={t('viewer.next')}
              icon={<ChevronRight />}
              onClick={() => go(next)}
            />
          )}
        </div>

        {info && (
          <Glass level="thick" className={cx(styles.info, compact && chrome && styles.infoAboveBar)}>
            {details.isPending && <Spinner label={t('viewer.loading')} />}
            {details.isError && <Text tone="secondary">{t('viewer.error')}</Text>}
            {details.data && (
              <FaceEditContext value={editFaces ? faceEdit : null}>
                <InfoPanel asset={details.data} editFaces={editFaces} />
              </FaceEditContext>
            )}
          </Glass>
        )}

        {adding && <AddToAlbumDialog ids={[assetId]} onClose={() => setAdding(false)} />}
        {locating && <LocationDialog ids={[assetId]} onClose={() => setLocating(false)} />}
        {drawn && details.data?.width && details.data.height && (
          <PickPersonDialog
            title={t('faces.addTitle')}
            confirmLabel={t('faces.assignConfirm')}
            onCreate={async (name) => (await createPerson.mutateAsync(name)).id}
            onPick={async (personId) => {
              const image = { width: details.data?.width ?? 0, height: details.data?.height ?? 0 };
              await addFace.mutateAsync({ personId, box: drawn, image });
              setInfo(true);
            }}
            onClose={() => setDrawn(null)}
          />
        )}
        {dating && takenAt && (
          <DateDialog photos={[{ id: assetId, takenAt }]} onClose={() => setDating(false)} />
        )}
        <Dialog open={confirming} onOpenChange={setConfirming}>
          <DialogContent
            title={inTrash ? t('trash.deleteTitle', { count: 1 }) : t('viewer.trashTitle')}
            description={inTrash ? t('trash.deleteDescription') : t('selection.trashDescription')}
            actions={
              <>
                <DialogClose asChild>
                  <Button variant="secondary">{t('selection.cancel')}</Button>
                </DialogClose>
                <Button variant="danger" disabled={remove.isPending} onClick={() => void leave(remove)}>
                  {inTrash ? t('trash.deleteConfirm') : t('selection.trashConfirm')}
                </Button>
              </>
            }
          />
        </Dialog>
      </DialogFullscreen>
    </Dialog>
  );
}
