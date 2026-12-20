import type { Person } from '@obscura/immich-adapter';
import {
  Button,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  Dialog,
  DialogClose,
  DialogContent,
  TextField,
} from '@obscura/ui';
import { useNavigate } from '@tanstack/react-router';
import { CircleCheck, Images, Merge, Pencil, UserX } from 'lucide-react';
import { useId, useState, type FormEvent, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { KEYS, comboLabel } from '../../lib/shortcuts';
import { PickPersonDialog } from './PickPersonDialog';
import { useMergePeople, useRenamePerson } from './queries';

/**
 * Right-click on a face: see their photos, select, rename, merge with someone, or remove. On a face of
 * a larger selection it acts on all of them.
 */
export function PersonContextMenu({
  person,
  people,
  selected,
  onSelect,
  onRename,
  onMerge,
  onRemove,
  children,
}: {
  person: Person;
  /** Everyone, to know whether anyone else is there to merge with. */
  people: Person[];
  selected: Person[];
  onSelect: () => void;
  onRename: (person: Person) => void;
  onMerge: (people: Person[]) => void;
  onRemove: (people: Person[]) => void;
  children: ReactElement;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isSelected = selected.includes(person);
  const many = isSelected && selected.length > 1;
  const acted = many ? selected : [person];

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        {!many && (
          <>
            <ContextMenuItem
              icon={<Images />}
              onSelect={() => void navigate({ to: '/people', search: { id: person.id } })}
            >
              {t('context.openPerson')}
            </ContextMenuItem>
            {!isSelected && (
              <ContextMenuItem icon={<CircleCheck />} onSelect={onSelect}>
                {t('context.select')}
              </ContextMenuItem>
            )}
            <ContextMenuItem
              icon={<Pencil />}
              onSelect={() => onRename(person)}
              shortcut={comboLabel(KEYS.rename)}
            >
              {t('context.rename')}
            </ContextMenuItem>
          </>
        )}
        <ContextMenuItem
          icon={<Merge />}
          onSelect={() => onMerge(acted)}
          disabled={people.length < 2}
          shortcut={comboLabel(KEYS.merge)}
        >
          {many ? t('people.mergeMany', { count: selected.length }) : t('context.merge')}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          icon={<UserX />}
          destructive
          onSelect={() => onRemove(acted)}
          shortcut={comboLabel(KEYS.trash)}
        >
          {many ? t('people.removeMany', { count: selected.length }) : t('people.remove')}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export function RenamePersonDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const { t } = useTranslation();
  const formId = useId();
  const rename = useRenamePerson();
  const [value, setValue] = useState(person.name);
  const name = value.trim().replace(/\s+/g, ' ');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (name && name !== person.name) await rename.mutateAsync({ id: person.id, name });
    onClose();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !rename.isPending && onClose()}>
      <DialogContent
        title={t('context.renameTitle')}
        actions={
          <>
            <DialogClose asChild>
              <Button variant="secondary">{t('selection.cancel')}</Button>
            </DialogClose>
            <Button variant="primary" type="submit" form={formId} disabled={!name || rename.isPending}>
              {t('context.renameConfirm')}
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={submit} noValidate>
          <TextField
            label={t('people.nameLabel')}
            placeholder={t('people.namePlaceholder')}
            value={value}
            autoFocus
            onChange={(e) => setValue(e.target.value)}
          />
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Merges people into one chosen person (one of them or anyone else): one person, all their faces. */
export function MergePeopleDialog({ people, onClose }: { people: Person[]; onClose: () => void }) {
  const { t } = useTranslation();
  const merge = useMergePeople();
  const [first] = people;
  const title =
    people.length === 1
      ? t('context.mergeTitle', { name: first?.name || t('people.unnamed') })
      : t('people.mergeManyTitle', { count: people.length });
  return (
    <PickPersonDialog
      title={title}
      description={t('context.mergeDescription')}
      confirmLabel={t('context.mergeConfirm')}
      exclude={people.length === 1 && first ? [first.id] : []}
      onPick={async (into) => {
        const others = people.map((p) => p.id).filter((id) => id !== into);
        if (others.length > 0) await merge.mutateAsync({ into, others });
      }}
      onClose={onClose}
    />
  );
}
