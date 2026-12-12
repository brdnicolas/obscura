import type { Person } from '@obscura/immich-adapter';
import {
  Avatar,
  Button,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  Dialog,
  DialogClose,
  DialogContent,
  SearchField,
  TextField,
} from '@obscura/ui';
import { useNavigate } from '@tanstack/react-router';
import { EyeOff, Images, Merge, Pencil, Trash2 } from 'lucide-react';
import { useId, useState, type FormEvent, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import styles from './People.module.css';
import { useDeletePerson, useHidePerson, useMergePeople, useRenamePerson } from './queries';

type Pending = 'rename' | 'merge' | 'delete' | null;

/** Right-click on a face: see their photos, rename, merge with someone, hide, or delete. */
export function PersonContextMenu({
  person,
  people,
  children,
}: {
  person: Person;
  /** Everyone, to pick whom to merge with. */
  people: Person[];
  children: ReactElement;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const hide = useHidePerson();
  const [pending, setPending] = useState<Pending>(null);
  const name = person.name || t('people.unnamed');
  const close = () => setPending(null);

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem
            icon={<Images />}
            onSelect={() => void navigate({ to: '/people', search: { id: person.id } })}
          >
            {t('context.openPerson')}
          </ContextMenuItem>
          <ContextMenuItem icon={<Pencil />} onSelect={() => setPending('rename')}>
            {t('context.rename')}
          </ContextMenuItem>
          <ContextMenuItem icon={<Merge />} onSelect={() => setPending('merge')} disabled={people.length < 2}>
            {t('context.merge')}
          </ContextMenuItem>
          <ContextMenuItem icon={<EyeOff />} onSelect={() => hide.mutate(person.id)}>
            {t('context.hide')}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem icon={<Trash2 />} destructive onSelect={() => setPending('delete')}>
            {t('context.delete')}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {pending === 'rename' && <RenamePersonDialog person={person} onClose={close} />}
      {pending === 'merge' && <MergeDialog person={person} people={people} name={name} onClose={close} />}
      {pending === 'delete' && <DeletePersonDialog person={person} name={name} onClose={close} />}
    </>
  );
}

function RenamePersonDialog({ person, onClose }: { person: Person; onClose: () => void }) {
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

function MergeDialog({
  person,
  people,
  name,
  onClose,
}: {
  person: Person;
  people: Person[];
  name: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const merge = useMergePeople();
  const [into, setInto] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const wanted = fold(query.trim());
  const others = people.filter((p) => p.id !== person.id && (!wanted || fold(p.name).includes(wanted)));
  return (
    <Dialog open onOpenChange={(open) => !open && !merge.isPending && onClose()}>
      <DialogContent
        size="lg"
        title={t('context.mergeTitle', { name })}
        description={t('context.mergeDescription')}
        actions={
          <>
            <DialogClose asChild>
              <Button variant="secondary">{t('selection.cancel')}</Button>
            </DialogClose>
            <Button
              variant="primary"
              disabled={!into || merge.isPending}
              onClick={async () => {
                if (!into) return;
                await merge.mutateAsync({ into, others: [person.id] });
                onClose();
              }}
            >
              {t('context.mergeConfirm')}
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
        {others.length === 0 && <p className={styles.mergeEmpty}>{t('context.mergeNone')}</p>}
        <ul className={styles.mergeList} role="listbox" aria-label={t('people.title')}>
          {others.map((p) => (
            <li key={p.id} role="option" aria-selected={into === p.id}>
              <button
                type="button"
                className={into === p.id ? `${styles.mergeOption} ${styles.mergeChosen}` : styles.mergeOption}
                onClick={() => setInto(p.id)}
              >
                <Avatar
                  name={p.name}
                  src={immich.personThumbnailUrl(p.id)}
                  size="lg"
                  selected={into === p.id}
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

function DeletePersonDialog({
  person,
  name,
  onClose,
}: {
  person: Person;
  name: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const remove = useDeletePerson();
  return (
    <Dialog open onOpenChange={(open) => !open && !remove.isPending && onClose()}>
      <DialogContent
        title={t('context.deleteTitle', { name })}
        description={t('context.deleteDescription')}
        actions={
          <>
            <DialogClose asChild>
              <Button variant="secondary">{t('selection.cancel')}</Button>
            </DialogClose>
            <Button
              variant="danger"
              disabled={remove.isPending}
              onClick={async () => {
                await remove.mutateAsync(person.id);
                onClose();
              }}
            >
              {t('context.deleteConfirm')}
            </Button>
          </>
        }
      />
    </Dialog>
  );
}

/** Case- and accent-insensitive: "lea" finds "Léa". */
function fold(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}
