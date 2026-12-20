import type { TimelineAsset, TimelineFilter, TimelineMonth } from '@obscura/immich-adapter';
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
  Heart,
  Info,
  MoreHorizontal,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../../lib/immich';
import { DateDialog } from '../DateDialog';
import { downloadOriginals } from '../download';
import { dayLabel, placeOf, timeLabel } from '../format';
import { assetQuery, monthQuery, useDeleteForever, useRestore, useSetFavorite, useTrash } from '../queries';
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
  const compact = useMediaQuery('(max-width: 767px)');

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
  const kind = current?.kind ?? details.data?.kind ?? 'image';

  // Warm up the neighbours so the next swipe is instant.
  useEffect(() => {
    for (const neighbour of [previous, next]) {
      if (neighbour?.kind === 'image') new Image().src = immich.assetThumbnailUrl(neighbour.id, 'preview');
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (confirming || dating || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest('input, textarea, [role="menu"]')) return;
      if (e.key === 'ArrowLeft') go(previous);
      else if (e.key === 'ArrowRight') go(next);
      else if (e.key === 'i') setInfo((v) => !v);
      else if (e.key === 'f' && !guest && !inTrash) toggleFavorite();
      else if ((e.key === 'Delete' || e.key === 'Backspace') && !guest) setConfirming(true);
      else return;
      e.preventDefault();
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
          <MenuItem icon={<CalendarClock />} onSelect={() => setDating(true)} disabled={!takenAt}>
            {t('date.menu')}
          </MenuItem>
          <MenuItem icon={<Download />} onSelect={download}>
            {t('viewer.download')}
          </MenuItem>
          <MenuItem icon={<Trash2 />} destructive onSelect={() => setConfirming(true)}>
            {t('viewer.trash')}
          </MenuItem>
        </MenuContent>
      </Menu>
    </>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && !confirming && !dating && onClose()}>
      <DialogFullscreen title={t('viewer.title')} className={styles.viewer}>
        <Stage
          key={assetId}
          assetId={assetId}
          kind={kind}
          thumbhash={current?.thumbhash ?? details.data?.thumbhash ?? null}
          alt={takenAt ? dayLabel(takenAt, i18n.language) : ''}
          onPrevious={previous ? () => go(previous) : undefined}
          onNext={next ? () => go(next) : undefined}
          onDismiss={onClose}
          onTap={() => setChrome((v) => !v)}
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
            {details.data && <InfoPanel asset={details.data} />}
          </Glass>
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
