import {
  type TreeNode,
  buildTree,
  countNested,
  descendantAlbums,
  findNode,
  joinPath,
  planRename,
  splitPath,
} from '@obscura/album-tree';
import type { Album } from '@obscura/immich-adapter';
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
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  cx,
} from '@obscura/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import { Check, CircleCheck, FolderOpen, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { KEYS, comboLabel } from '../../lib/shortcuts';
import styles from './AlbumsPage.module.css';
import { useCreateAlbum, useDeleteAlbums, useRenameAlbums } from './queries';

/**
 * A folder of the tree, immersive: its cover (or the first one below it) fills the tile and the name
 * sits inside it, over a soft shade. "…" in the corner renames it in place or deletes it.
 */
/** Picking tiles on the albums page: clicks select while selecting, or with ⌘ / Shift. */
export interface AlbumSelection {
  selected: ReadonlySet<string> | null;
  /** Returns true when the click picked the tile instead of opening it. */
  onTileClick: (node: TreeNode<Album>, event: React.MouseEvent) => boolean;
  /** Right-click "Sélectionner". */
  onSelect: (node: TreeNode<Album>) => void;
  /** Right-click on a tile of a larger selection: delete them all. */
  onDeleteSelection: () => void;
}

export function AlbumCard({
  node,
  albums,
  selection,
}: {
  node: TreeNode<Album>;
  albums: Album[];
  selection?: AlbumSelection | undefined;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  /** Set when "Renommer" is picked: the menu must not take focus back from the field it opens. */
  const keepFocus = useRef(false);
  const cover = descendantAlbums(node).find((a) => a.coverAssetId)?.coverAssetId;
  const items = node.albums.reduce((sum, a) => sum + a.assetCount, 0);
  const nested = countNested(node);
  const meta = [
    node.albums.length > 0 && t('albums.count', { count: items }),
    nested > 0 && t('albums.albums', { count: nested }),
  ].filter(Boolean);
  const media = cover ? <img src={immich.assetThumbnailUrl(cover)} alt="" loading="lazy" /> : null;
  const selecting = Boolean(selection?.selected);
  const isSelected = selection?.selected?.has(node.key) ?? false;
  const many = isSelected && (selection?.selected?.size ?? 0) > 1;

  return (
    <li className={styles.card}>
      {renaming ? (
        <div className={styles.tile}>
          {media}
          <div className={styles.caption}>
            <InlineRename node={node} albums={albums} onDone={() => setRenaming(false)} />
          </div>
        </div>
      ) : (
        <>
          {/* Right-click: the same actions as "…", plus open. */}
          <ContextMenu>
            <ContextMenuTrigger asChild>
              <Link
                to="/albums"
                search={{ path: joinPath(node.path) }}
                className={cx(
                  styles.tile,
                  selecting && styles.tilePicking,
                  isSelected && styles.tileSelected,
                )}
                data-select-id={node.key}
                {...(selecting ? { 'aria-pressed': isSelected } : {})}
                onClick={(event) => {
                  if (selection?.onTileClick(node, event)) event.preventDefault();
                }}
              >
                {media}
                {selecting && <span className={styles.check}>{isSelected && <Check aria-hidden />}</span>}
                <div className={styles.caption}>
                  <h2 className={styles.name}>{node.name}</h2>
                  <span className={styles.meta}>{meta.join(' · ')}</span>
                </div>
              </Link>
            </ContextMenuTrigger>
            <ContextMenuContent
              onCloseAutoFocus={(event) => {
                if (!keepFocus.current) return;
                keepFocus.current = false;
                event.preventDefault();
              }}
            >
              {many ? (
                <ContextMenuItem
                  icon={<Trash2 />}
                  destructive
                  onSelect={() => selection?.onDeleteSelection()}
                  shortcut={comboLabel(KEYS.trash)}
                >
                  {t('albums.deleteSelection', { count: selection?.selected?.size ?? 0 })}
                </ContextMenuItem>
              ) : (
                <>
                  <ContextMenuItem
                    icon={<FolderOpen />}
                    onSelect={() => void navigate({ to: '/albums', search: { path: joinPath(node.path) } })}
                  >
                    {t('context.openAlbum')}
                  </ContextMenuItem>
                  {selection && !isSelected && (
                    <ContextMenuItem icon={<CircleCheck />} onSelect={() => selection.onSelect(node)}>
                      {t('context.select')}
                    </ContextMenuItem>
                  )}
                  <ContextMenuItem
                    icon={<Pencil />}
                    onSelect={() => {
                      keepFocus.current = true;
                      setRenaming(true);
                    }}
                  >
                    {t('albums.rename')}
                  </ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem icon={<Trash2 />} destructive onSelect={() => setDeleting(true)}>
                    {t('albums.delete')}
                  </ContextMenuItem>
                </>
              )}
            </ContextMenuContent>
          </ContextMenu>
          <div className={cx(styles.cardActions, selecting && styles.hidden)}>
            <Menu>
              <MenuTrigger asChild>
                <IconButton
                  variant="glass"
                  size="sm"
                  label={t('albums.actionsFor', { name: node.name })}
                  icon={<MoreHorizontal />}
                  tooltip={false}
                />
              </MenuTrigger>
              <MenuContent
                onCloseAutoFocus={(event) => {
                  if (!keepFocus.current) return;
                  keepFocus.current = false;
                  event.preventDefault();
                }}
              >
                <MenuItem
                  icon={<Pencil />}
                  onSelect={() => {
                    keepFocus.current = true;
                    setRenaming(true);
                  }}
                >
                  {t('albums.rename')}
                </MenuItem>
                <MenuItem icon={<Trash2 />} destructive onSelect={() => setDeleting(true)}>
                  {t('albums.delete')}
                </MenuItem>
              </MenuContent>
            </Menu>
          </div>
        </>
      )}
      <DeleteAlbumDialog nodes={[node]} open={deleting} onOpenChange={setDeleting} />
    </li>
  );
}

/**
 * Renaming in place: the title becomes the field. Only the folder's own name changes here (moving
 * is in the folder page's menu); sub-albums follow, and the line under the field says how many.
 */
function InlineRename({
  node,
  albums,
  onDone,
}: {
  node: TreeNode<Album>;
  albums: Album[];
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const rename = useRenameAlbums();
  const [value, setValue] = useState(node.name);
  const segments = splitPath(value);
  const target = [...node.path.slice(0, -1), ...segments];
  const plan = planRename(albums, node.path, target);
  // Albums renamed besides the folder's own: its sub-albums.
  const others = plan.changes.length - node.albums.length;
  const conflict = plan.conflicts[0];

  const submit = async () => {
    if (segments.length === 0 || plan.changes.length === 0) return onDone();
    if (conflict) return;
    await rename.mutateAsync(plan.changes);
    onDone();
  };

  return (
    <>
      <input
        className={styles.nameInput}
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
        className={conflict || rename.isError ? styles.metaError : styles.meta}
        role={conflict ? 'alert' : undefined}
      >
        {conflict
          ? t('albums.conflict', { name: conflict })
          : rename.isError
            ? t('albums.failed', { done: rename.done, total: plan.changes.length })
            : others > 0 && plan.changes.length > 0
              ? t('albums.alsoRenames', { count: others })
              : t('albums.renameInPlaceHint')}
      </span>
    </>
  );
}

/** Deletes folders and everything under them, after confirmation. Photos stay in the library. */
export function DeleteAlbumDialog({
  nodes,
  open,
  onOpenChange,
  onDeleted,
}: {
  nodes: TreeNode<Album>[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}) {
  const { t } = useTranslation();
  const remove = useDeleteAlbums();
  const ids = [...new Set(nodes.flatMap((node) => descendantAlbums(node).map((a) => a.id)))];
  const [first] = nodes;
  return (
    <Dialog open={open} onOpenChange={(next) => !remove.isPending && onOpenChange(next)}>
      <DialogContent
        title={
          nodes.length === 1 && first
            ? t('albums.deleteTitle', { name: first.name })
            : t('albums.deleteSelectionTitle', { count: nodes.length })
        }
        description={
          nodes.length > 1
            ? t('albums.deleteSelectionMany', { count: ids.length })
            : ids.length > 1
              ? t('albums.deleteMany', { count: ids.length })
              : t('albums.deleteOne')
        }
        actions={
          <>
            <DialogClose asChild>
              <Button variant="secondary" disabled={remove.isPending}>
                {t('albums.cancel')}
              </Button>
            </DialogClose>
            <Button
              variant="danger"
              disabled={remove.isPending}
              onClick={async () => {
                await remove.mutateAsync(ids);
                onOpenChange(false);
                onDeleted?.();
              }}
            >
              {t('albums.delete')}
            </Button>
          </>
        }
      />
    </Dialog>
  );
}

interface AlbumGridProps {
  /** Tiles can be picked (the top level). */
  selection?: AlbumSelection | undefined;
  ref?: React.Ref<HTMLUListElement>;
  nodes: TreeNode<Album>[];
  /** Every album, for rename plans. */
  albums: Album[];
  label: string;
  /** While open, a last tile creates an album in this folder, named in place. */
  create?: { parent: string[]; open: boolean; onClose: () => void; onCreated: (path: string[]) => void };
}

export function AlbumGrid({ nodes, albums, label, create, selection, ref }: AlbumGridProps) {
  return (
    <ul ref={ref} className={styles.grid} aria-label={label}>
      {nodes.map((node) => (
        <AlbumCard key={node.key} node={node} albums={albums} selection={selection} />
      ))}
      {create?.open && <NewAlbumCard albums={albums} {...create} />}
    </ul>
  );
}

/**
 * The new album, opened from the header button: a tile like the others whose name is typed right
 * where the title goes. Enter creates it, Escape (or leaving it empty) takes it away.
 */
function NewAlbumCard({
  albums,
  parent,
  onClose,
  onCreated,
}: NonNullable<AlbumGridProps['create']> & { albums: Album[] }) {
  const { t } = useTranslation();
  const create = useCreateAlbum();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();
  const label = parent.length > 0 ? t('albums.newSubAlbum') : t('albums.newAlbum');
  const field = useRef<HTMLInputElement>(null);
  // Focused once the menu that opened it has let go of focus (autoFocus would be taken back).
  useEffect(() => {
    const frame = requestAnimationFrame(() => field.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  const submit = async () => {
    const segments = splitPath(name);
    if (segments.length === 0) return onClose();
    const path = [...parent, ...segments];
    if (findNode(buildTree(albums), path)?.albums.length) return setError(t('albums.exists'));
    await create.mutateAsync(joinPath(path));
    onClose();
    onCreated(path);
  };

  return (
    <li className={styles.card}>
      <div className={`${styles.tile} ${styles.tileNew}`}>
        <div className={styles.caption}>
          <input
            className={styles.nameInput}
            aria-label={label}
            aria-invalid={error ? true : undefined}
            ref={field}
            placeholder={t('albums.namePlaceholder')}
            value={name}
            disabled={create.isPending}
            onChange={(e) => {
              setName(e.target.value);
              setError(undefined);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void submit();
              if (e.key === 'Escape') onClose();
            }}
            onBlur={() => {
              if (!create.isPending && splitPath(name).length === 0) onClose();
            }}
          />
          <span className={error ? styles.metaError : styles.meta} role={error ? 'alert' : undefined}>
            {error ?? t('albums.nameHint')}
          </span>
        </div>
      </div>
    </li>
  );
}
