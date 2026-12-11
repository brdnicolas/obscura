import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import { ImageUp } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { albumsQuery } from '../albums/queries';
import { UploadContext } from './context';
import { createUploadQueue, isFinished } from './queue';
import { sendWithProgress, sha1 } from './transport';
import styles from './Upload.module.css';
import { UploadPanel } from './UploadPanel';

const ACCEPT = 'image/*,video/*';
const isMedia = (file: File) =>
  /^(image|video)\//.test(file.type) || /\.(heic|heif|dng|raw|cr2|nef|arw)$/i.test(file.name);
const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false;

/**
 * Importing photos from anywhere in the owner zone: the header button opens the file picker,
 * files dropped on the window are sent too. On an album's page they go into that album.
 */
export function UploadProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const queue = useMemo(
    () =>
      createUploadQueue({
        hash: sha1,
        check: (files) => immich.checkUploads(files),
        send: (file, onProgress, signal) => sendWithProgress(immich.uploadUrl(), file, onProgress, signal),
        addToAlbum: (albumId, ids) => immich.addToAlbum(albumId, ids),
        onSettled: () => {
          immich.uploaded();
          void queryClient.invalidateQueries({ queryKey: ['timeline'] });
          void queryClient.invalidateQueries({ queryKey: ['albums'] });
        },
      }),
    [queryClient],
  );
  const items = useSyncExternalStore(queue.subscribe, queue.getSnapshot);
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  // The album on screen, if the page shows one: imports go into it.
  const { pathname, path } = useRouterState({
    select: (s) => ({ pathname: s.location.pathname, path: (s.location.search as { path?: string }).path }),
  });
  const albums = useQuery({ ...albumsQuery, enabled: pathname === '/albums' && Boolean(path) });
  const album = pathname === '/albums' && path ? albums.data?.find((a) => a.name === path) : undefined;
  const target = useRef(album);
  useEffect(() => {
    target.current = album;
  }, [album]);

  const send = (files: File[]) => {
    const media = files.filter(isMedia);
    if (media.length) queue.add(media, target.current?.id);
  };

  // Drop anywhere on the window. A counter, because dragenter/leave fire for every child.
  useEffect(() => {
    let depth = 0;
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      send([...(e.dataTransfer?.files ?? [])]);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
    // `send` reads the target through a ref: the listeners never go stale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue]);

  // Leaving the page would stop the transfers: ask first.
  const busy = items.some((i) => !isFinished(i));
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  const api = useMemo(() => ({ pick: () => input.current?.click() }), []);

  return (
    <UploadContext value={api}>
      {children}
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        hidden
        aria-hidden
        data-testid="upload-input"
        onChange={(e) => {
          send([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      {dragging && (
        <div className={styles.dropScrim} aria-hidden>
          <div className={styles.dropCard}>
            <ImageUp />
            <span className={styles.dropTitle}>{t('upload.drop')}</span>
            {album && (
              <span className={styles.dropDetail}>
                {t('upload.dropInto', { name: album.name.split('/').join(' › ') })}
              </span>
            )}
          </div>
        </div>
      )}
      <UploadPanel queue={queue} items={items} />
    </UploadContext>
  );
}
