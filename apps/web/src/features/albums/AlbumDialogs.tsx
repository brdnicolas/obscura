import { type TreeNode, joinPath, planRename, splitPath } from '@obscura/album-tree';
import type { Album } from '@obscura/immich-adapter';
import { Button, Dialog, DialogClose, DialogContent, Text, TextField } from '@obscura/ui';
import { type FormEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './AlbumsPage.module.css';
import { useRenameAlbums } from './queries';

const PREVIEW_LIMIT = 6;

interface RenameDialogProps {
  albums: Album[];
  node: TreeNode<Album>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRenamed: (path: string[]) => void;
}

/** Rename a folder: every album below follows. The preview lists each change before anything is sent. */
export function RenameDialog({ albums, node, open, onOpenChange, onRenamed }: RenameDialogProps) {
  const { t } = useTranslation();
  const formId = useId();
  const rename = useRenameAlbums();
  const [value, setValue] = useState(joinPath(node.path));

  const target = splitPath(value);
  const plan = planRename(albums, node.path, target);
  const conflict = plan.conflicts[0];
  const error =
    target.length === 0
      ? t('albums.required')
      : conflict
        ? t('albums.conflict', { name: conflict })
        : undefined;
  const total = plan.changes.length;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (error || total === 0) return;
    await rename.mutateAsync(plan.changes);
    onOpenChange(false);
    onRenamed(target);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (rename.isPending) return;
        if (next) setValue(joinPath(node.path));
        rename.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent
        title={t('albums.renameTitle', { name: node.name })}
        actions={
          <>
            <DialogClose asChild>
              <Button variant="secondary" disabled={rename.isPending}>
                {t('albums.cancel')}
              </Button>
            </DialogClose>
            <Button
              variant="primary"
              type="submit"
              form={formId}
              disabled={Boolean(error) || total === 0 || rename.isPending}
            >
              {rename.isPending ? t('albums.renaming', { done: rename.done, total }) : t('albums.rename')}
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={submit} noValidate className={styles.renameForm}>
          <TextField
            label={t('albums.newPath')}
            hint={t('albums.renameHint')}
            value={value}
            autoFocus
            onChange={(e) => setValue(e.target.value)}
            {...(error && target.length > 0 ? { error } : {})}
          />
          {rename.isError && (
            <Text role="alert" variant="callout" tone="danger">
              {t('albums.failed', { done: rename.done, total })}
            </Text>
          )}
          <section aria-live="polite" className={styles.preview}>
            <Text variant="callout" tone="secondary" as="h3">
              {total > 0 ? t('albums.preview', { count: total }) : t('albums.nothing')}
            </Text>
            {total > 0 && (
              <ul className={styles.changes}>
                {plan.changes.slice(0, PREVIEW_LIMIT).map((change) => (
                  <li key={change.album.id}>
                    <span className={styles.from}>{change.from}</span>
                    <span aria-hidden> → </span>
                    <span className={styles.to}>{change.to}</span>
                  </li>
                ))}
                {total > PREVIEW_LIMIT && (
                  <li className={styles.more}>{t('albums.previewMore', { count: total - PREVIEW_LIMIT })}</li>
                )}
              </ul>
            )}
          </section>
        </form>
      </DialogContent>
    </Dialog>
  );
}
