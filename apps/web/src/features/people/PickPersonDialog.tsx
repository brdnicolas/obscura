import { Avatar, Button, Dialog, DialogClose, DialogContent, SearchField } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fold } from '../../lib/fold';
import { immich } from '../../lib/immich';
import styles from './People.module.css';
import { peopleQuery } from './queries';

/** The "new person" option, which has no id yet. */
const NEW = '\u0000new';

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
  onCreate,
}: {
  title: string;
  description?: string;
  confirmLabel: string;
  /** People not offered (the person being merged). */
  exclude?: string[];
  onPick: (personId: string) => Promise<void>;
  onClose: () => void;
  /** When set, a typed name nobody has becomes an option: a new person with that name. */
  onCreate?: (name: string) => Promise<string>;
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
  const name = query.trim();
  // Offered when nobody has exactly this name yet.
  const canCreate =
    Boolean(onCreate) && name.length > 0 && !(people.data ?? []).some((p) => fold(p.name) === wanted);
  const creating = chosen === NEW && canCreate;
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
              disabled={!chosen || (chosen === NEW && !canCreate) || busy}
              onClick={async () => {
                if (!chosen) return;
                setBusy(true);
                try {
                  await onPick(creating && onCreate ? await onCreate(name) : chosen);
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
        {people.data && list.length === 0 && !canCreate && (
          <p className={styles.mergeEmpty}>{t('context.mergeNone')}</p>
        )}
        <ul className={styles.mergeList} role="listbox" aria-label={t('people.title')}>
          {canCreate && (
            <li role="option" aria-selected={creating}>
              <button
                type="button"
                className={creating ? `${styles.mergeOption} ${styles.mergeChosen}` : styles.mergeOption}
                onClick={() => setChosen(NEW)}
              >
                <Avatar name={name} size="lg" selected={creating} />
                <span>{t('people.newPerson', { name })}</span>
              </button>
            </li>
          )}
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
