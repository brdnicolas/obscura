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
  MoreHorizontal,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { shortcutLabel } from '../../lib/platform';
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
  trash?: { onRestore: () => void };
  /** Selects every photo of the page (hidden once they all are). */
  onSelectAll?: (() => void) | undefined;
  onAddToAlbum?: (() => void) | undefined;
  onEditDate?: (() => void) | undefined;
  onDownload?: (() => void) | undefined;
  /** True while zips are being prepared. */
  downloading?: boolean;
  /** In an album folder: takes the photos out of it. */
  onRemoveFromAlbum?: (() => void) | undefined;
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
  onDownload,
  downloading = false,
  onRemoveFromAlbum,
}: SelectionBarProps) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const none = count === 0;
  // Keyboard hints only where there is a keyboard.
  const touch = useMediaQuery('(pointer: coarse)');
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
            <MenuItem
              icon={<CheckCheck />}
              onSelect={onSelectAll}
              {...(touch ? {} : { shortcut: shortcutLabel('A') })}
            >
              {t('selection.all')}
            </MenuItem>
          )}
          {onEditDate && (
            <MenuItem icon={<CalendarClock />} onSelect={onEditDate} disabled={none}>
              {t('date.menu')}
            </MenuItem>
          )}
          {onDownload && (
            <MenuItem icon={<Download />} onSelect={onDownload} disabled={none || downloading}>
              {downloading ? t('selection.downloading') : t('selection.download', { count })}
            </MenuItem>
          )}
          {onRemoveFromAlbum && (
            <>
              <MenuSeparator />
              <MenuItem icon={<FolderMinus />} onSelect={onRemoveFromAlbum} disabled={none}>
                {t('selection.removeFromAlbum')}
              </MenuItem>
            </>
          )}
        </MenuContent>
      </Menu>
    </Glass>
  );
}
