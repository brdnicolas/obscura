import type { Person } from '@obscura/immich-adapter';
import { Avatar, Glass, IconButton } from '@obscura/ui';
import { Link } from '@tanstack/react-router';
import { CheckCheck, UserX, X } from 'lucide-react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { keyIsTaken } from '../../lib/keys';
import { KEYS, matches } from '../../lib/shortcuts';
import { MarqueeBox } from '../../lib/MarqueeBox';
import { useMarquee } from '../../lib/marquee';
import bar from '../photos/SelectionBar.module.css';
import styles from './People.module.css';
import { MergePeopleDialog, PersonContextMenu, RenamePersonDialog } from './PersonContextMenu';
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
  const [renaming, setRenaming] = useState<Person | null>(null);
  const [merging, setMerging] = useState<Person[] | null>(null);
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

  // Dragging a rectangle with the mouse picks the faces under it.
  const listRef = useRef<HTMLUListElement>(null);
  const marqueeBase = useRef<Set<string>>(new Set());
  const marquee = useMarquee(listRef, {
    enabled: true,
    onStart: (additive) => {
      marqueeBase.current = additive ? new Set(selected.map((p) => p.id)) : new Set();
    },
    onChange: (ids) => onSelectionChange(new Set([...marqueeBase.current, ...ids])),
    onEnd: (ids) => {
      if (marqueeBase.current.size === 0 && ids.size === 0) onSelectionChange(null);
    },
  });

  const selectAll = () => onSelectionChange(new Set(people.map((p) => p.id)));

  // ⌘/Ctrl A selects every face; with a selection, Delete removes it (after confirmation), Escape
  // leaves. A field, menu or dialog keeps its keys (one closing on Escape has already used it).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyIsTaken(event)) return;
      const run = (action: () => void) => {
        event.preventDefault();
        action();
      };
      if (matches(event, KEYS.selectAll) && people.length > 0) run(selectAll);
      else if (!selecting) return;
      else if (matches(event, KEYS.deselectAll) || event.key === 'Escape') run(() => onSelectionChange(null));
      else if (selected.length === 0) return;
      else if (matches(event, KEYS.trash)) run(() => setRemoving(selected));
      else if (matches(event, KEYS.merge) && people.length > 1) run(() => setMerging(selected));
      else if (matches(event, KEYS.rename) && selected.length === 1 && selected[0]) {
        const [one] = selected;
        run(() => setRenaming(one));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <>
      <ul ref={listRef} className={styles.grid} aria-label={t('people.title')}>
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
                onRename={setRenaming}
                onMerge={setMerging}
                onRemove={setRemoving}
              >
                {selecting ? (
                  <button
                    type="button"
                    className={`${styles.person} ${styles.pick}`}
                    aria-pressed={isSelected}
                    aria-label={name}
                    data-select-id={p.id}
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
                      data-select-id={p.id}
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
      <MarqueeBox box={marquee} />
      {renaming && <RenamePersonDialog person={renaming} onClose={() => setRenaming(null)} />}
      {merging && (
        <MergePeopleDialog
          people={merging}
          onClose={() => {
            setMerging(null);
            if (merging.length > 1) clear();
          }}
        />
      )}
      {removing && <RemovePeopleDialog people={removing} onClose={() => setRemoving(null)} onDone={clear} />}
    </>
  );
}
