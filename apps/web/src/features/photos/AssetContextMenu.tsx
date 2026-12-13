import type { TimelineAsset, TimelineFilter } from '@obscura/immich-adapter';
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
} from '@obscura/ui';
import { useQueryClient } from '@tanstack/react-query';
import { CircleCheck, Download, Expand, FolderPlus, Heart, HeartOff, RotateCcw, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { AddToAlbumDialog } from '../albums/AddToAlbumDialog';
import { useMediaQuery } from './viewer/useMediaQuery';
import { loadedAssets, useDeleteForever, useRestore, useSetFavorite, useTrash } from './queries';

interface AssetContextMenuProps {
  children: ReactNode;
  filter: TimelineFilter;
  monthKeys: string[];
  /** The trash: restore and delete for good instead of favourite and trash. */
  trash: boolean;
  /** The current selection: a right-click on a selected photo acts on all of them. */
  selected: Set<string>;
  onOpen: (asset: TimelineAsset) => void;
  onSelect: (id: string) => void;
  /** After a selection was trashed, restored or deleted. */
  onDone: () => void;
  /** No menu at all (a guest on a shared link). */
  disabled?: boolean;
  /** Right-click outside a photo (empty space, header): the page's own items (new album, select…). */
  pageItems?: ReactNode | undefined;
  className?: string | undefined;
}

/**
 * Right-click on a photo of the grid (computers only: on touch screens a long press selects).
 * One menu for the whole grid; the photo comes from the tile under the pointer.
 */
export function AssetContextMenu({
  children,
  filter,
  monthKeys,
  trash,
  selected,
  onOpen,
  onSelect,
  onDone,
  disabled = false,
  pageItems,
  className,
}: AssetContextMenuProps) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const touch = useMediaQuery('(pointer: coarse)');
  const favorite = useSetFavorite();
  const toTrash = useTrash();
  const restore = useRestore();
  const deleteForever = useDeleteForever();
  const [target, setTarget] = useState<TimelineAsset | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [adding, setAdding] = useState(false);

  // A right-click on a selected photo acts on the whole selection.
  const ids = target ? (selected.has(target.id) ? [...selected] : [target.id]) : [];
  const count = ids.length;
  const assets = () => loadedAssets(client, monthKeys, filter).filter((a) => ids.includes(a.id));
  const allFavorite = target ? assets().every((a) => a.isFavorite) : false;
  const remove = trash ? deleteForever : toTrash;

  const download = (id: string) => {
    const link = document.createElement('a');
    link.href = immich.assetOriginalUrl(id);
    link.download = '';
    link.click();
  };

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild disabled={touch || disabled}>
          <div
            className={className}
            onContextMenu={(event) => {
              // Dialogs rendered in portals bubble here through React: not this page's space.
              if (!event.currentTarget.contains(event.target as Node)) return event.preventDefault();
              const id = (event.target as HTMLElement).closest<HTMLElement>('[data-asset-id]')?.dataset
                .assetId;
              const asset = id ? loadedAssets(client, monthKeys, filter).find((a) => a.id === id) : undefined;
              if (!asset && !pageItems) return event.preventDefault();
              setTarget(asset ?? null);
            }}
          >
            {children}
          </div>
        </ContextMenuTrigger>
        {!target && pageItems && <ContextMenuContent>{pageItems}</ContextMenuContent>}
        {target && (
          <ContextMenuContent>
            <ContextMenuItem icon={<Expand />} onSelect={() => onOpen(target)}>
              {t('context.open')}
            </ContextMenuItem>
            {!selected.has(target.id) && (
              <ContextMenuItem icon={<CircleCheck />} onSelect={() => onSelect(target.id)}>
                {t('context.select')}
              </ContextMenuItem>
            )}
            {trash ? (
              <ContextMenuItem
                icon={<RotateCcw />}
                onSelect={() => restore.mutate(ids, { onSuccess: onDone })}
              >
                {count > 1 ? t('context.restoreMany', { count }) : t('trash.restore')}
              </ContextMenuItem>
            ) : (
              <>
                <ContextMenuItem
                  icon={allFavorite ? <HeartOff /> : <Heart />}
                  onSelect={() => favorite.mutate({ ids, isFavorite: !allFavorite })}
                >
                  {allFavorite ? t('viewer.unfavorite') : t('viewer.favorite')}
                </ContextMenuItem>
                <ContextMenuItem icon={<FolderPlus />} onSelect={() => setAdding(true)}>
                  {t('addToAlbum.menu')}
                </ContextMenuItem>
                {count === 1 && (
                  <ContextMenuItem icon={<Download />} onSelect={() => download(target.id)}>
                    {t('viewer.download')}
                  </ContextMenuItem>
                )}
              </>
            )}
            <ContextMenuSeparator />
            <ContextMenuItem icon={<Trash2 />} destructive onSelect={() => setConfirming(true)}>
              {trash
                ? t('trash.deleteForever')
                : count > 1
                  ? t('context.trashMany', { count })
                  : t('viewer.trash')}
            </ContextMenuItem>
          </ContextMenuContent>
        )}
      </ContextMenu>

      {adding && <AddToAlbumDialog ids={ids} onClose={() => setAdding(false)} />}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent
          title={trash ? t('trash.deleteTitle', { count }) : t('selection.trashTitle', { count })}
          description={trash ? t('trash.deleteDescription') : t('selection.trashDescription')}
          actions={
            <>
              <DialogClose asChild>
                <Button variant="secondary">{t('selection.cancel')}</Button>
              </DialogClose>
              <Button
                variant="danger"
                disabled={remove.isPending}
                onClick={async () => {
                  await remove.mutateAsync(ids);
                  setConfirming(false);
                  onDone();
                }}
              >
                {trash ? t('trash.deleteConfirm') : t('selection.trashConfirm')}
              </Button>
            </>
          }
        />
      </Dialog>
    </>
  );
}
