import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  Glass,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@obscura/ui';
import {
  CalendarClock,
  CheckCheck,
  Download,
  FolderMinus,
  FolderPlus,
  Heart,
  HeartOff,
  ImageUp,
  MoreHorizontal,
  RotateCcw,
  RotateCcwSquare,
  RotateCwSquare,
  Trash2,
  X,
  MapPin,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type Combo, KEYS, comboLabel } from '../../lib/shortcuts';
import styles from './SelectionBar.module.css';
import { useMediaQuery } from './viewer/useMediaQuery';

interface SelectionBarProps {
  count: number;
  allFavorite: boolean;
  onClear: () => void;
  onFavorite: (isFavorite: boolean) => void;
  /** In the library: to the trash. In the trash (`trash`): deleted for good. */
  onTrash: () => Promise<void>;
  /** The confirmation before `onTrash`, also opened by the Delete key. */
  confirming: boolean;
  onConfirmingChange: (open: boolean) => void;
  /** The trash: restore instead of favourite, and the delete button deletes for good. */
  trash?: { onRestore: () => void } | undefined;
  /** Selects every photo of the page (hidden once they all are). */
  onSelectAll?: (() => void) | undefined;
  onAddToAlbum?: (() => void) | undefined;
  onEditDate?: (() => void) | undefined;
  onLocate?: (() => void) | undefined;
  onDownload?: (() => void) | undefined;
  /** True while zips are being prepared. */
  downloading?: boolean;
  /** In an album folder: takes the photos out of it. */
  onRemoveFromAlbum?: (() => void) | undefined;
  /** Turns the selected photos a quarter turn. */
  onRotate?: ((by: 90 | -90) => void) | undefined;
  /** True while Immich redraws turned photos. */
  rotating?: boolean;
  /** One photo selected in an album: it becomes the album's cover. */
  onCover?: (() => void) | undefined;
}

/** Floating glass bar shown while photos are selected: count on the left, actions on the right. */
export function SelectionBar({
  count,
  allFavorite,
  onClear,
  onFavorite,
  onTrash,
  confirming,
  onConfirmingChange,
  trash,
  onSelectAll,
  onAddToAlbum,
  onEditDate,
  onLocate,
  onDownload,
  downloading = false,
  onRemoveFromAlbum,
  onRotate,
  rotating = false,
  onCover,
}: SelectionBarProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const none = count === 0;
  // Keyboard hints only where there is a keyboard.
  const touch = useMediaQuery('(pointer: coarse)');
  /** The key next to a menu item, where there is a keyboard. */
  const keyOf = (combo: Combo) => (touch ? {} : { shortcut: comboLabel(combo) });
  return (
    <Glass
      level="regular"
      radius="pill"
      className={styles.bar}
      role="toolbar"
      aria-label={t('selection.toolbar')}
    >
      <IconButton label={t('selection.clear')} icon={<X />} onClick={onClear} />
      <span className={styles.count} aria-live="polite">
        {t('selection.count', { count })}
      </span>
      {trash ? (
        <IconButton
          label={t('trash.restore')}
          icon={<RotateCcw />}
          disabled={none}
          onClick={trash.onRestore}
        />
      ) : (
        <>
          <IconButton
            label={allFavorite ? t('selection.unfavorite') : t('selection.favorite')}
            icon={allFavorite ? <HeartOff /> : <Heart />}
            disabled={none}
            onClick={() => onFavorite(!allFavorite)}
          />
          {onAddToAlbum && (
            <IconButton
              label={t('addToAlbum.menu')}
              icon={<FolderPlus />}
              disabled={none}
              onClick={onAddToAlbum}
            />
          )}
        </>
      )}
      <Dialog open={confirming} onOpenChange={onConfirmingChange}>
        <IconButton
          label={trash ? t('trash.deleteForever') : t('selection.trash')}
          icon={<Trash2 />}
          disabled={none}
          onClick={() => onConfirmingChange(true)}
        />
        <DialogContent
          title={trash ? t('trash.deleteTitle', { count }) : t('selection.trashTitle', { count })}
          description={trash ? t('trash.deleteDescription') : t('selection.trashDescription')}
          actions={
            <>
              <DialogClose asChild>
                <Button variant="secondary">{t('selection.cancel')}</Button>
              </DialogClose>
              <Button
                variant="danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onTrash();
                    onConfirmingChange(false);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {trash ? t('trash.deleteConfirm') : t('selection.trashConfirm')}
              </Button>
            </>
          }
        />
      </Dialog>
      <Menu>
        <MenuTrigger asChild>
          <IconButton label={t('viewer.more')} icon={<MoreHorizontal />} tooltip={false} />
        </MenuTrigger>
        {/* The button sits 4px inside the capsule: line the menu up with the capsule. */}
        <MenuContent inset={4}>
          {onSelectAll && (
            <MenuItem icon={<CheckCheck />} onSelect={onSelectAll} {...keyOf(KEYS.selectAll)}>
              {t('selection.all')}
            </MenuItem>
          )}
          {onEditDate && (
            <MenuItem icon={<CalendarClock />} onSelect={onEditDate} disabled={none} {...keyOf(KEYS.date)}>
              {t('date.menu')}
            </MenuItem>
          )}
          {onLocate && (
            <MenuItem icon={<MapPin />} onSelect={onLocate} disabled={none} {...keyOf(KEYS.location)}>
              {t('location.menu')}
            </MenuItem>
          )}
          {onRotate && (
            <>
              <MenuItem
                icon={<RotateCwSquare />}
                onSelect={() => onRotate(90)}
                disabled={none || rotating}
                {...keyOf(KEYS.rotate)}
              >
                {rotating ? t('rotate.busy') : t('rotate.right')}
              </MenuItem>
              <MenuItem
                icon={<RotateCcwSquare />}
                onSelect={() => onRotate(-90)}
                disabled={none || rotating}
                {...keyOf(KEYS.rotateLeft)}
              >
                {t('rotate.left')}
              </MenuItem>
            </>
          )}
          {onDownload && (
            <MenuItem
              icon={<Download />}
              onSelect={onDownload}
              disabled={none || downloading}
              {...keyOf(KEYS.download)}
            >
              {downloading ? t('selection.downloading') : t('selection.download', { count })}
            </MenuItem>
          )}
          {onCover && (
            <MenuItem icon={<ImageUp />} onSelect={onCover} {...keyOf(KEYS.cover)}>
              {t('albums.setCover')}
            </MenuItem>
          )}
          {onRemoveFromAlbum && (
            <>
              <MenuSeparator />
              <MenuItem
                icon={<FolderMinus />}
                onSelect={onRemoveFromAlbum}
                disabled={none}
                {...keyOf(KEYS.removeFromAlbum)}
              >
                {t('selection.removeFromAlbum')}
              </MenuItem>
            </>
          )}
        </MenuContent>
      </Menu>
    </Glass>
  );
}
