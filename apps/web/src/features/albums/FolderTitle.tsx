import { planRename, splitPath, type TreeNode } from '@obscura/album-tree';
import type { Album } from '@obscura/immich-adapter';
import { Tooltip } from '@obscura/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './AlbumsPage.module.css';
import { useRenameAlbums } from './queries';

/**
 * A folder's title, renamed in place: a click turns it into a field in the same type, Enter renames
 * the folder and its sub-albums, Escape or leaving the field cancels.
 */
export function FolderTitle({
  node,
  albums,
  onRenamed,
}: {
  node: TreeNode<Album>;
  albums: Album[];
  onRenamed: (path: string[]) => void;
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  if (!editing)
    return (
      <Tooltip content={t('albums.renameClick')} side="right">
        <button type="button" className={styles.titleButton} onClick={() => setEditing(true)}>
          {node.name}
        </button>
      </Tooltip>
    );
  return (
    <TitleField
      node={node}
      albums={albums}
      onDone={(path) => {
        setEditing(false);
        if (path) onRenamed(path);
      }}
    />
  );
}

function TitleField({
  node,
  albums,
  onDone,
}: {
  node: TreeNode<Album>;
  albums: Album[];
  onDone: (path?: string[]) => void;
}) {
  const { t } = useTranslation();
  const rename = useRenameAlbums();
  const [value, setValue] = useState(node.name);
  const segments = splitPath(value);
  const target = [...node.path.slice(0, -1), ...segments];
  const plan = planRename(albums, node.path, target);
  const conflict = plan.conflicts[0];
  const others = plan.changes.length - node.albums.length;

  const submit = async () => {
    if (segments.length === 0 || plan.changes.length === 0) return onDone();
    if (conflict) return;
    await rename.mutateAsync(plan.changes);
    onDone(target);
  };

  return (
    <span className={styles.titleEdit}>
      <input
        className={styles.titleInput}
        aria-label={t('albums.renameTitle', { name: node.name })}
        aria-invalid={conflict ? true : undefined}
        value={value}
        disabled={rename.isPending}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void submit();
          if (e.key === 'Escape') onDone();
        }}
        onBlur={() => {
          if (!rename.isPending) onDone();
        }}
      />
      <span
        className={conflict || rename.isError ? styles.titleError : styles.titleHint}
        role={conflict || rename.isError ? 'alert' : undefined}
      >
        {conflict
          ? t('albums.conflict', { name: conflict })
          : rename.isError
            ? t('albums.failed', { done: rename.done, total: plan.changes.length })
            : others > 0 && plan.changes.length > 0
              ? t('albums.alsoRenames', { count: others })
              : t('albums.renameInPlaceHint')}
      </span>
    </span>
  );
}
