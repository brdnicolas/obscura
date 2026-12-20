import { Button, Dialog, DialogClose, DialogContent, SegmentedControl, Text, TextField } from '@obscura/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './DateDialog.module.css';
import { earliest, minutesBetween, shiftLabel, toInputValue, withOffset } from './dates';
import { fullDateLabel } from './format';
import { useSetDate } from './queries';

type Mode = 'shift' | 'same';

/**
 * Changes when photos were taken. One photo: its new date. Several: the earliest one gets the new
 * date and the others move by as much, keeping their order (like Photos on the Mac), or all get the
 * same date.
 */
export function DateDialog({
  photos,
  onClose,
  onDone,
}: {
  /** The photos and their current wall-clock time (`2024-04-12T10:42:00`). */
  photos: { id: string; takenAt: string }[];
  onClose: () => void;
  onDone?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const setDate = useSetDate();
  const count = photos.length;
  const first = earliest(photos.map((p) => p.takenAt)) ?? new Date().toISOString().slice(0, 19);
  const [value, setValue] = useState(toInputValue(first));
  const [mode, setMode] = useState<Mode>('shift');
  const shift = value ? minutesBetween(first, value) : 0;
  const valid = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value);
  const unchanged = count === 1 || mode === 'shift' ? shift === 0 : false;

  const save = async () => {
    const ids = photos.map((p) => p.id);
    await setDate.mutateAsync({
      ids,
      when: count > 1 && mode === 'shift' ? { shiftMinutes: shift } : { to: withOffset(value) },
    });
    onDone?.();
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !setDate.isPending && onClose()}>
      <DialogContent
        title={t('date.title', { count })}
        description={
          count === 1
            ? t('date.current', { date: fullDateLabel(first, i18n.language) })
            : t('date.earliest', { date: fullDateLabel(first, i18n.language) })
        }
        actions={
          <>
            <DialogClose asChild>
              <Button variant="secondary">{t('selection.cancel')}</Button>
            </DialogClose>
            <Button
              variant="primary"
              disabled={!valid || unchanged || setDate.isPending}
              onClick={() => void save()}
            >
              {t('date.confirm')}
            </Button>
          </>
        }
      >
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            if (valid && !unchanged) void save();
          }}
        >
          {count > 1 && (
            <SegmentedControl
              label={t('date.mode')}
              value={mode}
              onValueChange={setMode}
              segments={[
                { value: 'shift', label: t('date.shift') },
                { value: 'same', label: t('date.same') },
              ]}
            />
          )}
          <TextField
            type="datetime-local"
            label={count > 1 && mode === 'shift' ? t('date.newEarliest') : t('date.new')}
            value={value}
            required
            autoFocus
            onChange={(event) => setValue(event.target.value)}
          />
          {count > 1 && (
            <Text variant="callout" tone="secondary" aria-live="polite">
              {mode === 'shift'
                ? shift === 0
                  ? t('date.noShift')
                  : t('date.shiftAll', { count, shift: shiftLabel(shift, i18n.language) })
                : t('date.sameAll', { count })}
            </Text>
          )}
          {setDate.isError && (
            <Text role="alert" variant="callout" className={styles.error}>
              {t('date.error')}
            </Text>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
