import { Button, Dialog, DialogClose, DialogContent, Glass, IconButton } from '@obscura/ui';
import { Heart, HeartOff, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './SelectionBar.module.css';

interface SelectionBarProps {
  count: number;
  allFavorite: boolean;
  onClear: () => void;
  onFavorite: (isFavorite: boolean) => void;
  onTrash: () => Promise<void>;
}

/** Floating glass bar shown while photos are selected: count on the left, actions on the right. */
export function SelectionBar({ count, allFavorite, onClear, onFavorite, onTrash }: SelectionBarProps) {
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
      <IconButton
        label={allFavorite ? t('selection.unfavorite') : t('selection.favorite')}
        icon={allFavorite ? <HeartOff /> : <Heart />}
        disabled={count === 0}
        onClick={() => onFavorite(!allFavorite)}
      />
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <IconButton
          label={t('selection.trash')}
          icon={<Trash2 />}
          disabled={count === 0}
          onClick={() => setConfirming(true)}
        />
        <DialogContent
          title={t('selection.trashTitle', { count })}
          description={t('selection.trashDescription')}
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
                {t('selection.trashConfirm')}
              </Button>
            </>
          }
        />
      </Dialog>
    </Glass>
  );
}
