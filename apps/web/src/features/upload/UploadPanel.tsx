import { IconButton, ProgressBar, Text, cx } from '@obscura/ui';
import { ChevronDown, ChevronUp, ImageOff, RotateCw, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { immich } from '../../lib/immich';
import { useTranslation } from 'react-i18next';
import { isFinished, type UploadItem, type UploadQueue } from './queue';
import styles from './Upload.module.css';

/** Floating glass card with the imports: overall progress, then one line per file. */
export function UploadPanel({ queue, items }: { queue: UploadQueue; items: UploadItem[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(true);
  if (items.length === 0) return null;

  const finished = items.filter(isFinished).length;
  const done = items.every(isFinished);
  const count = (status: UploadItem['status']) => items.filter((i) => i.status === status).length;
  const duplicates = count('duplicate');
  const failed = count('failed');
  const unsupported = count('unsupported');
  // Bytes, not files: one big video weighs more than ten photos.
  const total = items.reduce((sum, i) => sum + i.size, 0) || 1;
  const sent = items.reduce((sum, i) => sum + i.size * (isFinished(i) ? 1 : i.progress), 0);

  // While sending: how far along. Once done: what happened to the files, outcome by outcome.
  const summary = (
    done
      ? [
          count('done') ? t('upload.imported', { count: count('done') }) : '',
          duplicates ? t('upload.alreadyThere', { count: duplicates }) : '',
          unsupported ? t('upload.unsupportedCount', { count: unsupported }) : '',
          failed ? t('upload.failedCount', { count: failed }) : '',
        ]
      : [
          t('upload.progress', { done: finished, total: items.length }),
          duplicates ? t('upload.alreadyThere', { count: duplicates }) : '',
          failed ? t('upload.failedCount', { count: failed }) : '',
        ]
  )
    .filter(Boolean)
    .join(' · ');

  const status = (item: UploadItem) => {
    switch (item.status) {
      case 'waiting':
        return t('upload.status.waiting');
      case 'hashing':
        return t('upload.status.checking');
      case 'uploading':
        return t('upload.status.sending', { percent: Math.round(item.progress * 100) });
      case 'duplicate':
        return item.inTrash ? t('upload.status.inTrash') : t('upload.status.duplicate');
      case 'unsupported':
        return t('upload.status.unsupported');
      case 'failed':
        return t('upload.status.failed');
      case 'done':
        return t('upload.status.done');
    }
  };

  return (
    <section className={styles.panel} aria-label={t('upload.title')}>
      <header className={styles.panelHeader}>
        <div className={styles.panelHeading}>
          <Text variant="headline" as="h2" className={styles.panelTitle}>
            {done ? t('upload.finished') : t('upload.title')}
          </Text>
          <Text variant="caption" tone="secondary" className={styles.panelSummary}>
            {summary}
          </Text>
        </div>
        <IconButton
          size="sm"
          label={open ? t('upload.collapse') : t('upload.expand')}
          icon={open ? <ChevronDown /> : <ChevronUp />}
          onClick={() => setOpen(!open)}
        />
        <IconButton
          size="sm"
          label={done ? t('upload.close') : t('upload.cancel')}
          icon={<X />}
          onClick={() => (done ? queue.clear() : queue.cancel())}
        />
      </header>
      <ProgressBar label={t('upload.title')} value={sent / total} className={styles.overall ?? ''} />
      {failed > 0 && done && (
        <button type="button" className={styles.retryAll} onClick={() => queue.retryFailed()}>
          {t('upload.retryAll')}
        </button>
      )}
      {open && (
        <ul className={styles.files} aria-label={t('upload.files')}>
          {items.map((item) => (
            <li key={item.id} className={cx(styles.file, item.status === 'duplicate' && styles.fileSkipped)}>
              <Preview item={item} file={queue.file(item.id)} />
              <span className={styles.fileText}>
                <span className={styles.fileName}>{item.name}</span>
                <span className={cx(styles.fileStatus, item.status === 'failed' && styles.fileFailed)}>
                  {status(item)}
                </span>
              </span>
              {item.status === 'failed' && (
                <IconButton
                  size="sm"
                  label={t('upload.retry', { name: item.name })}
                  icon={<RotateCw />}
                  onClick={() => queue.retry(item.id)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * The photo itself, so a duplicate shows which picture is already there: Immich's thumbnail once it
 * has the asset, the local file before that, a neutral square when neither can be shown (RAW, video).
 */
function Preview({ item, file }: { item: UploadItem; file: File | undefined }) {
  const [broken, setBroken] = useState(false);
  const remote = item.assetId && !item.inTrash ? immich.assetThumbnailUrl(item.assetId) : undefined;
  const local = useMemo(
    () => (!remote && file?.type.startsWith('image/') ? URL.createObjectURL(file) : undefined),
    [remote, file],
  );
  useEffect(() => () => (local ? URL.revokeObjectURL(local) : undefined), [local]);
  const src = remote ?? local;
  return (
    <span className={styles.preview} aria-hidden>
      {src && !broken ? <img src={src} alt="" onError={() => setBroken(true)} /> : <ImageOff />}
    </span>
  );
}
