import { IconButton, ProgressBar, Text, cx } from '@obscura/ui';
import { Check, ChevronDown, ChevronUp, RotateCw, X } from 'lucide-react';
import { useState } from 'react';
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

  const summary = [
    t('upload.progress', { done: finished, total: items.length }),
    duplicates ? t('upload.duplicates', { count: duplicates }) : '',
    unsupported ? t('upload.unsupportedCount', { count: unsupported }) : '',
    failed ? t('upload.failedCount', { count: failed }) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const status = (item: UploadItem) => {
    switch (item.status) {
      case 'waiting':
        return t('upload.status.waiting');
      case 'hashing':
        return t('upload.status.checking');
      case 'uploading':
        return `${Math.round(item.progress * 100)} %`;
      case 'duplicate':
        return item.inTrash ? t('upload.status.inTrash') : t('upload.status.duplicate');
      case 'unsupported':
        return t('upload.status.unsupported');
      case 'failed':
        return t('upload.status.failed');
      case 'done':
        return '';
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
            <li key={item.id} className={styles.file}>
              <span className={styles.fileName}>{item.name}</span>
              <span className={cx(styles.fileStatus, item.status === 'failed' && styles.fileFailed)}>
                {item.status === 'done' ? <Check aria-label={t('upload.status.done')} /> : status(item)}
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
