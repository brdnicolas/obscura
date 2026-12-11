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
        {memories.data.map((memory) => {
          const cover = memory.assets[0];
          return (
            <li key={memory.id}>
              <button
                type="button"
                className={styles.card}
                data-seen={memory.seen || undefined}
                onClick={() => onOpen(memory.id)}
              >
                {cover && <img src={immich.assetThumbnailUrl(cover.id, 'preview')} alt="" loading="lazy" />}
                <span className={styles.caption}>
                  <span className={styles.ago}>{t('memories.yearsAgo', { count: yearsAgo(memory) })}</span>
                  <span className={styles.year}>{memory.year}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
