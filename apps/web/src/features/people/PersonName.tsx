import type { Person } from '@obscura/immich-adapter';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './People.module.css';
import { useRenamePerson } from './queries';

/** The page title, which is also where a face gets its name: click, type, Enter. */
export function PersonName({ person }: { person: Person }) {
  const { t } = useTranslation();
  const rename = useRenamePerson();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(person.name);

  if (!editing)
    return (
      <button
        type="button"
        className={person.name ? styles.title : `${styles.title} ${styles.unnamed}`}
        onClick={() => {
          setValue(person.name);
          setEditing(true);
        }}
        title={t('people.rename')}
      >
        {person.name || t('people.addName')}
      </button>
    );

  const save = async () => {
    const name = value.trim().replace(/\s+/g, ' ');
    if (name && name !== person.name) await rename.mutateAsync({ id: person.id, name });
    setEditing(false);
  };
  return (
    <input
      className={styles.titleInput}
      aria-label={t('people.nameLabel')}
      placeholder={t('people.namePlaceholder')}
      value={value}
      disabled={rename.isPending}
      autoFocus
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') void save();
        if (e.key === 'Escape') setEditing(false);
      }}
      onBlur={() => !rename.isPending && setEditing(false)}
    />
  );
}

/** Under a face in the grid: click the name to rename it there (Enter saves, Escape cancels). */
export function GridName({ person }: { person: Person }) {
  const { t } = useTranslation();
  const rename = useRenamePerson();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(person.name);
  const label = person.name || t('people.addName');

  if (!editing)
    return (
      <button
        type="button"
        className={person.name ? styles.gridName : `${styles.gridName} ${styles.unnamed}`}
        onClick={() => {
          setValue(person.name);
          setEditing(true);
        }}
        title={t('people.rename')}
        aria-label={t('people.renameNamed', { name: person.name || t('people.unnamed') })}
      >
        {label}
      </button>
    );

  const save = async () => {
    const name = value.trim().replace(/\s+/g, ' ');
    if (name && name !== person.name) await rename.mutateAsync({ id: person.id, name });
    setEditing(false);
  };
  return (
    <input
      className={styles.gridNameInput}
      aria-label={t('people.nameLabel')}
      placeholder={t('people.namePlaceholder')}
      value={value}
      disabled={rename.isPending}
      autoFocus
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') void save();
        if (e.key === 'Escape') setEditing(false);
      }}
      onBlur={() => void save()}
    />
  );
}
