import { IconButton, ProgressBar, Text, cx } from '@obscura/ui';
import { Ban, Check, ChevronDown, ChevronUp, CopyCheck, ImageOff, RotateCw, X } from 'lucide-react';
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

  // While sending: how far along, in words.
  const progress = [
    t('upload.progress', { done: finished, total: items.length }),
    duplicates ? t('upload.alreadyThere', { count: duplicates }) : '',
    failed ? t('upload.failedCount', { count: failed }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  // Once done: one badge per outcome, the same badges as on each file.
  const outcomes = (
    [
      ['failed', failed, t('upload.failedCount', { count: failed })],
      ['unsupported', unsupported, t('upload.unsupportedCount', { count: unsupported })],
      ['duplicate', duplicates, t('upload.alreadyThere', { count: duplicates })],
      ['done', count('done'), t('upload.imported', { count: count('done') })],
    ] as const
  ).filter(([, n]) => n > 0);
  // Problems first once everything is settled; while sending, keep the order files were added in.
  const rows = done ? [...items].sort((a, b) => ORDER[a.status] - ORDER[b.status]) : items;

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
          {done ? (
            <span className={styles.outcomes}>
              {outcomes.map(([kind, n, label]) => (
                <span key={kind} className={styles.outcome} aria-label={label} title={label}>
                  <Badge status={kind} />
                  {n}
                </span>
              ))}
            </span>
          ) : (
            <Text variant="caption" tone="secondary" className={styles.panelSummary}>
              {progress}
            </Text>
          )}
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
          {rows.map((item) => (
            <li key={item.id} className={cx(styles.file, item.status === 'duplicate' && styles.fileSkipped)}>
              <span className={styles.previewWrap}>
                <Preview item={item} file={queue.file(item.id)} />
                {isFinished(item) && <Badge status={item.status} />}
              </span>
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
  const local = useMemo(
    () => (file?.type.startsWith('image/') ? URL.createObjectURL(file) : undefined),
    [file],
  );
  useEffect(() => () => (local ? URL.revokeObjectURL(local) : undefined), [local]);
  const remote = item.assetId && !item.inTrash ? immich.assetThumbnailUrl(item.assetId) : undefined;
  // Immich makes thumbnails in the background: a file just sent has none yet. Retry it a few times.
  const [attempt, setAttempt] = useState(0);
  const [failedAt, setFailedAt] = useState<number>();
  useEffect(() => {
    if (failedAt === undefined || failedAt >= 5) return;
    const timer = setTimeout(() => setAttempt(failedAt + 1), 1000 * 2 ** failedAt);
    return () => clearTimeout(timer);
  }, [failedAt]);
  const [localBroken, setLocalBroken] = useState(false);
  // The local file shows at once (it is what was picked); Immich's thumbnail covers RAW and videos.
  const src =
    local && !localBroken
      ? local
      : remote && (failedAt === undefined || attempt > failedAt)
        ? `${remote}${attempt ? `&retry=${attempt}` : ''}`
        : undefined;
  return (
    <span className={styles.preview} aria-hidden>
      {src ? (
        <img
          key={src}
          src={src}
          alt=""
          onError={() => (src === local ? setLocalBroken(true) : setFailedAt(attempt))}
        />
      ) : (
        <ImageOff />
      )}
    </span>
  );
}

const ORDER: Record<UploadItem['status'], number> = {
  failed: 0,
  unsupported: 1,
  duplicate: 2,
  done: 3,
  uploading: 4,
  hashing: 5,
  waiting: 6,
};

/** Outcome at a glance: white check sent, grey "copy" already there, red for problems. */
function Badge({ status }: { status: UploadItem['status'] }) {
  const icon =
    status === 'done' ? (
      <Check />
    ) : status === 'duplicate' ? (
      <CopyCheck />
    ) : status === 'unsupported' ? (
      <Ban />
    ) : (
      <X />
    );
  return <span className={cx(styles.badge, styles[`badge-${status}`])}>{icon}</span>;
}
