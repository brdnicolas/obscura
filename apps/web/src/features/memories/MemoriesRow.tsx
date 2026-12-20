import type { Memory } from '@obscura/immich-adapter';
import { Text } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import styles from './Memories.module.css';
import { memoriesQuery, yearsAgo } from './queries';

/** Today's memories as story cards above the grid; nothing at all when there are none. */
export function MemoriesRow({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const memories = useQuery(memoriesQuery);
  if (!memories.data?.length) return null;
  return (
    <section className={styles.row} aria-label={t('memories.title')}>
      <Text variant="headline" as="h2" className={styles.heading}>
        {t('memories.title')}
      </Text>
      <ul className={styles.cards}>
        {memories.data.map((memory) => (
          <li key={memory.id}>
            <MemoryCard memory={memory} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A memory as a portrait story card: cover, "N years ago", the year. */
export function MemoryCard({
  memory,
  onOpen,
  className,
}: {
  memory: Memory;
  onOpen: (id: string) => void;
  className?: string | undefined;
}) {
  const { t } = useTranslation();
  const cover = memory.assets[0];
  return (
    <button
      type="button"
      className={className ? `${styles.card} ${className}` : styles.card}
      data-seen={memory.seen || undefined}
      onClick={() => onOpen(memory.id)}
    >
      {cover && (
        <img src={immich.assetThumbnailUrl(cover.id, 'preview', cover.thumbhash)} alt="" loading="lazy" />
      )}
      <span className={styles.caption}>
        <span className={styles.ago}>{t('memories.yearsAgo', { count: yearsAgo(memory) })}</span>
        <span className={styles.year}>{memory.year}</span>
      </span>
    </button>
  );
}
