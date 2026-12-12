import type { TimelineFilter } from '@obscura/immich-adapter';
import { Button, Dialog, DialogClose, DialogContent, MenuItem, Text } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PhotoLibrary } from '../photos/PhotoLibrary';
import { monthsQuery, trashDaysQuery, useTrashAll } from '../photos/queries';
import styles from './Trash.module.css';

const TRASH: TimelineFilter = { isTrashed: true };

/**
 * `/trash`: what was put in the trash, until Immich deletes it after its delay. Restore or delete
 * for good, one by one (selection, viewer) or all at once (header).
 */
export function TrashPage() {
  const { t } = useTranslation();
  const months = useQuery(monthsQuery(TRASH));
  const days = useQuery(trashDaysQuery);
  const all = useTrashAll();
  const [confirm, setConfirm] = useState<'restore' | 'empty' | null>(null);
  const total = months.data?.reduce((sum, m) => sum + m.count, 0) ?? 0;

  const run = async (action: 'restore' | 'empty') => {
    await all.mutateAsync(action);
    setConfirm(null);
  };

  return (
    <>
      <PhotoLibrary
        filter={TRASH}
        trash
        title={t('trash.title')}
        actions={
          total > 0 && (
            <>
              <Button
                variant="secondary"
                size="sm"
                icon={<RotateCcw />}
                onClick={() => setConfirm('restore')}
              >
                {t('trash.restoreAll')}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Trash2 />}
                className={styles.danger}
                onClick={() => setConfirm('empty')}
              >
                {t('trash.empty')}
              </Button>
            </>
          )
        }
        menuItems={
          total > 0 && (
            <>
              <MenuItem icon={<RotateCcw />} onSelect={() => setConfirm('restore')}>
                {t('trash.restoreAll')}
              </MenuItem>
              <MenuItem icon={<Trash2 />} destructive onSelect={() => setConfirm('empty')}>
                {t('trash.empty')}
              </MenuItem>
            </>
          )
        }
        before={
          days.data !== undefined &&
          total > 0 && (
            <Text variant="callout" tone="secondary" className={styles.note}>
              {t('trash.note', { count: days.data })}
            </Text>
          )
        }
        empty={<Text tone="secondary">{t('trash.emptyState')}</Text>}
      />
      <Dialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <DialogContent
          title={
            confirm === 'empty'
              ? t('trash.emptyTitle', { count: total })
              : t('trash.restoreAllTitle', { count: total })
          }
          description={confirm === 'empty' ? t('trash.deleteDescription') : t('trash.restoreAllDescription')}
          actions={
            <>
              <DialogClose asChild>
                <Button variant="secondary">{t('selection.cancel')}</Button>
              </DialogClose>
              <Button
                variant={confirm === 'empty' ? 'danger' : 'primary'}
                disabled={all.isPending}
                onClick={() => confirm && void run(confirm)}
              >
                {confirm === 'empty' ? t('trash.deleteConfirm') : t('trash.restoreAll')}
              </Button>
            </>
          }
        />
      </Dialog>
    </>
  );
}
