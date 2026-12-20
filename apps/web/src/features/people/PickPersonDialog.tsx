import { Avatar, Button, Dialog, DialogClose, DialogContent, SearchField } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fold } from '../../lib/fold';
import { immich } from '../../lib/immich';
import styles from './People.module.css';
import { peopleQuery } from './queries';

/**
 * Picks one person, searchable by name: whom to merge faces into, or whose face this is on a photo.
 */
export function PickPersonDialog({
  title,
  description,
  confirmLabel,
  exclude = [],
  onPick,
  onClose,
}: {
  title: string;
  description?: string;
  confirmLabel: string;
  /** People not offered (the person being merged). */
  exclude?: string[];
  onPick: (personId: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const people = useQuery(peopleQuery);
  const [chosen, setChosen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const wanted = fold(query.trim());
  const list = (people.data ?? []).filter(
    (p) => !exclude.includes(p.id) && (!wanted || fold(p.name).includes(wanted)),
  );
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        size="lg"
        title={title}
        {...(description ? { description } : {})}
        actions={
          <>
            <DialogClose asChild>
              <Button variant="secondary">{t('selection.cancel')}</Button>
            </DialogClose>
            <Button
              variant="primary"
              disabled={!chosen || busy}
              onClick={async () => {
                if (!chosen) return;
                setBusy(true);
                try {
                  await onPick(chosen);
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
            >
              {confirmLabel}
            </Button>
          </>
        }
      >
        <SearchField
          label={t('context.mergeSearch')}
          value={query}
          autoFocus
          onChange={(e) => setQuery(e.target.value)}
          className={styles.mergeSearch}
        />
        {people.data && list.length === 0 && <p className={styles.mergeEmpty}>{t('context.mergeNone')}</p>}
        <ul className={styles.mergeList} role="listbox" aria-label={t('people.title')}>
          {list.map((p) => (
            <li key={p.id} role="option" aria-selected={chosen === p.id}>
              <button
                type="button"
                className={
                  chosen === p.id ? `${styles.mergeOption} ${styles.mergeChosen}` : styles.mergeOption
                }
                onClick={() => setChosen(p.id)}
              >
                <Avatar
                  name={p.name}
                  src={immich.personThumbnailUrl(p.id)}
                  size="lg"
                  selected={chosen === p.id}
                />
                <span>{p.name || t('people.unnamed')}</span>
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
