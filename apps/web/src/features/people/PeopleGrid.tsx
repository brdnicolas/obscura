import type { Person } from '@obscura/immich-adapter';
import { Avatar, Glass, IconButton } from '@obscura/ui';
import { Link } from '@tanstack/react-router';
import { CheckCheck, UserX, X } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { keyIsTaken, withMod } from '../../lib/keys';
import bar from '../photos/SelectionBar.module.css';
import styles from './People.module.css';
import { PersonContextMenu } from './PersonContextMenu';
import { GridName } from './PersonName';
import { RemovePeopleDialog } from './RemovePeopleDialog';

interface PeopleGridProps {
  people: Person[];
  /** Selected person ids, or null outside selection mode. */
  selection: ReadonlySet<string> | null;
  onSelectionChange: (selection: ReadonlySet<string> | null) => void;
}

/**
 * Every face. A click opens the person; while selecting (header button, ⌘-click, right-click) it
 * picks faces instead, shift-click a whole range, as in the photo grid.
 */
export function PeopleGrid({ people, selection, onSelectionChange }: PeopleGridProps) {
  const { t } = useTranslation();
  const [removing, setRemoving] = useState<Person[] | null>(null);
  const anchor = useRef<string | null>(null);
  // From the list: someone who left it (removed, merged) is no longer selected.
  const selecting = selection !== null;
  const selected = people.filter((p) => selection?.has(p.id));

  // Unselecting the last face leaves selection mode.
  const update = (next: ReadonlySet<string>) => onSelectionChange(next.size > 0 ? next : null);
  const clear = () => {
    anchor.current = null;
    onSelectionChange(null);
  };
  const toggle = (id: string) => {
    const next = new Set(selected.map((p) => p.id));
    if (!next.delete(id)) next.add(id);
    anchor.current = id;
    update(next);
  };
  const selectRange = (to: string) => {
    const ids = people.map((p) => p.id);
    const a = ids.indexOf(anchor.current ?? to);
    const b = ids.indexOf(to);
    anchor.current = to;
    update(
      new Set([...selected.map((p) => p.id), ...ids.slice(Math.min(a < 0 ? b : a, b), Math.max(a, b) + 1)]),
    );
  };

  const selectAll = () => onSelectionChange(new Set(people.map((p) => p.id)));

  // ⌘/Ctrl A selects every face; with a selection, Delete removes it (after confirmation), Escape
  // leaves. A field, menu or dialog keeps its keys (one closing on Escape has already used it).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyIsTaken(event) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (withMod(event) && key === 'a' && !event.shiftKey) {
        if (people.length === 0) return;
        event.preventDefault();
        selectAll();
      } else if (!selecting || withMod(event)) {
        return;
      } else if (key === 'escape') {
        onSelectionChange(null);
      } else if ((key === 'delete' || key === 'backspace') && selected.length > 0) {
        event.preventDefault();
        setRemoving(selected);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <>
      <ul className={styles.grid} aria-label={t('people.title')}>
        {people.map((p) => {
          const name = p.name || t('people.unnamed');
          const isSelected = selected.includes(p);
          const avatar = (
            <Avatar
              name={p.name}
              src={immich.personThumbnailUrl(p.id)}
              size="xl"
              selected={isSelected}
              className={styles.avatar ?? ''}
            />
          );
          return (
            <li key={p.id}>
              <PersonContextMenu
                person={p}
                people={people}
                selected={selected}
                onSelect={() => toggle(p.id)}
                onRemove={setRemoving}
              >
                {selecting ? (
                  <button
                    type="button"
                    className={`${styles.person} ${styles.pick}`}
                    aria-pressed={isSelected}
                    aria-label={name}
                    onClick={(event) => (event.shiftKey ? selectRange(p.id) : toggle(p.id))}
                  >
                    {avatar}
                    <span className={p.name ? styles.pickName : `${styles.pickName} ${styles.unnamed}`}>
                      {name}
                    </span>
                  </button>
                ) : (
                  <div className={styles.person}>
                    <Link
                      to="/people"
                      search={{ id: p.id }}
                      className={styles.personLink}
                      aria-label={name}
                      onClick={(event: MouseEvent) => {
                        if (!event.metaKey && !event.ctrlKey) return;
                        event.preventDefault();
                        toggle(p.id);
                      }}
                    >
                      {avatar}
                    </Link>
                    <GridName person={p} />
                  </div>
                )}
              </PersonContextMenu>
            </li>
          );
        })}
      </ul>

      {selecting && (
        <Glass
          level="regular"
          radius="pill"
          className={bar.bar}
          role="toolbar"
          aria-label={t('selection.toolbar')}
        >
          <IconButton label={t('selection.clear')} icon={<X />} onClick={clear} />
          <span className={bar.count} aria-live="polite">
            {t('selection.count', { count: selected.length })}
          </span>
          {selected.length < people.length && (
            <IconButton label={t('selection.all')} icon={<CheckCheck />} onClick={selectAll} />
          )}
          <IconButton
            label={t('people.remove')}
            icon={<UserX />}
            disabled={selected.length === 0}
            onClick={() => setRemoving(selected)}
          />
        </Glass>
      )}
      {removing && <RemovePeopleDialog people={removing} onClose={() => setRemoving(null)} onDone={clear} />}
    </>
  );
}
