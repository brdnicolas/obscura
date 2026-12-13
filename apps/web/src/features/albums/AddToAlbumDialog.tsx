import { Button, Dialog, DialogClose, DialogContent, SearchField } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { Check, Folder } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fold } from '../../lib/fold';
import { immich } from '../../lib/immich';
import styles from './AddToAlbumDialog.module.css';
import { albumsQuery, useAddToAlbum } from './queries';

/** Picks an album (searchable, full "Voyages/Japon" names) and adds the photos to it. */
export function AddToAlbumDialog({
  ids,
  onClose,
  onAdded,
}: {
  ids: string[];
  onClose: () => void;
  onAdded?: () => void;
}) {
  const { t } = useTranslation();
  const albums = useQuery(albumsQuery);
  const add = useAddToAlbum();
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const wanted = fold(query.trim());
  const list = (albums.data ?? []).filter((a) => !wanted || fold(a.name).includes(wanted));

  return (
    <Dialog open onOpenChange={(open) => !open && !add.isPending && onClose()}>
      <DialogContent
        size="lg"
        title={t('addToAlbum.title', { count: ids.length })}
        actions={
          <>
            <DialogClose asChild>
              <Button variant="secondary">{t('selection.cancel')}</Button>
            </DialogClose>
            <Button
              variant="primary"
              disabled={!chosen || add.isPending}
              onClick={async () => {
                if (!chosen) return;
                await add.mutateAsync({ albumId: chosen, ids });
                onAdded?.();
                onClose();
              }}
            >
              {t('addToAlbum.confirm')}
            </Button>
          </>
        }
      >
        <SearchField
          label={t('addToAlbum.search')}
          value={query}
          autoFocus
          onChange={(e) => setQuery(e.target.value)}
          className={styles.search}
        />
        {albums.isSuccess && list.length === 0 && <p className={styles.empty}>{t('addToAlbum.none')}</p>}
        <ul className={styles.list} role="listbox" aria-label={t('albums.title')}>
          {list.map((a) => (
            <li key={a.id} role="option" aria-selected={chosen === a.id}>
              <button
                type="button"
                className={chosen === a.id ? `${styles.row} ${styles.chosen}` : styles.row}
                onClick={() => setChosen(a.id)}
                onDoubleClick={async () => {
                  await add.mutateAsync({ albumId: a.id, ids });
                  onAdded?.();
                  onClose();
                }}
              >
                <span className={styles.cover}>
                  {a.coverAssetId ? (
                    <img src={immich.assetThumbnailUrl(a.coverAssetId)} alt="" loading="lazy" />
                  ) : (
                    <Folder aria-hidden />
                  )}
                </span>
                <span className={styles.text}>
                  <span className={styles.name}>{a.name}</span>
                  <span className={styles.meta}>{t('albums.count', { count: a.assetCount })}</span>
                </span>
                {chosen === a.id && <Check aria-hidden className={styles.check} />}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
