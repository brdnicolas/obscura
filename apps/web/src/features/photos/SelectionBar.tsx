import { Button, Dialog, DialogClose, DialogContent, Glass, IconButton } from '@obscura/ui';
import { Heart, HeartOff, RotateCcw, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './SelectionBar.module.css';

interface SelectionBarProps {
  count: number;
  allFavorite: boolean;
  onClear: () => void;
  onFavorite: (isFavorite: boolean) => void;
  /** In the library: to the trash. In the trash (`trash`): deleted for good. */
  onTrash: () => Promise<void>;
  /** The trash: restore instead of favourite, and the delete button deletes for good. */
  trash?: { onRestore: () => void };
}

/** Floating glass bar shown while photos are selected: count on the left, actions on the right. */
export function SelectionBar({ count, allFavorite, onClear, onFavorite, onTrash, trash }: SelectionBarProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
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
          disabled={count === 0}
          onClick={trash.onRestore}
        />
      ) : (
        <IconButton
          label={allFavorite ? t('selection.unfavorite') : t('selection.favorite')}
          icon={allFavorite ? <HeartOff /> : <Heart />}
          disabled={count === 0}
          onClick={() => onFavorite(!allFavorite)}
        />
      )}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <IconButton
          label={trash ? t('trash.deleteForever') : t('selection.trash')}
          icon={<Trash2 />}
          disabled={count === 0}
          onClick={() => setConfirming(true)}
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
                    setConfirming(false);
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
    </Glass>
  );
}
