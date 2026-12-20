import type { Person } from '@obscura/immich-adapter';
import { Button, Dialog, DialogClose, DialogContent, Text } from '@obscura/ui';
import { useTranslation } from 'react-i18next';
import { useRemovePeople } from './queries';

/** Confirms taking one or several people out of Obscura for good (see `useRemovePeople`). */
export function RemovePeopleDialog({
  people,
  onClose,
  onDone,
}: {
  people: Person[];
  onClose: () => void;
  onDone?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const remove = useRemovePeople();
  const [only] = people;
  return (
    <Dialog open onOpenChange={(open) => !open && !remove.isPending && onClose()}>
      <DialogContent
        title={
          people.length === 1
            ? t('people.removeTitle', { name: only?.name || t('people.unnamed') })
            : t('people.removeTitleMany', { count: people.length })
        }
        description={t('people.removeDescription')}
        actions={
          <>
            <DialogClose asChild>
              <Button variant="secondary">{t('selection.cancel')}</Button>
            </DialogClose>
            <Button
              variant="danger"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(
                  people.map((p) => p.id),
                  {
                    onSuccess: () => {
                      onClose();
                      onDone?.();
                    },
                  },
                )
              }
            >
              {t('people.removeConfirm')}
            </Button>
          </>
        }
      >
        {remove.isError && (
          <Text role="alert" tone="danger">
            {t('people.removeFailed')}
          </Text>
        )}
      </DialogContent>
    </Dialog>
  );
}
