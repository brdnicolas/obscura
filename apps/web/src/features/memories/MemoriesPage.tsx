import { Text } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import { Suspense, lazy, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import page from '../photos/PhotosPage.module.css';
import { SearchButton } from '../search/SearchButton';
import { MemoryCard } from './MemoriesRow';
import styles from './Memories.module.css';
import { PageMenu } from '../../app/PageMenu';
import { GridSkeleton } from '../photos/GridSkeleton';
import { memoriesQuery } from './queries';

const StoryPlayer = lazy(() => import('./StoryPlayer'));

/** `/memories`: today's memories as a grid of story cards; `?memory=<id>` plays one. */
export function MemoriesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const router = useRouter();
  const { memory } = useSearch({ strict: false }) as { memory?: string };
  const memories = useQuery(memoriesQuery);
  const openedHere = useRef(false);

  const open = (id: string) => {
    openedHere.current = true;
    void navigate({ to: '/memories', search: { memory: id } });
  };
  const close = () => {
    if (openedHere.current) {
      openedHere.current = false;
      router.history.back();
    } else void navigate({ to: '/memories', search: {}, replace: true });
  };

  return (
    <section className={page.page}>
      <header className={page.top}>
        <div className={page.heading}>
          <Text variant="largeTitle" as="h1" className={page.title}>
            {t('memories.title')}
          </Text>
        </div>
        <div className={page.actions}>
          <SearchButton />
          <PageMenu />
        </div>
      </header>
      {memories.isPending ? (
        <GridSkeleton
          label={t('memories.loading')}
          className={styles.grid}
          tileClassName={styles.cardSkeleton}
          count={4}
        />
      ) : memories.isError ? (
        <Text tone="danger">{t('memories.failed')}</Text>
      ) : memories.data.length === 0 ? (
        <Text tone="secondary">{t('memories.empty')}</Text>
      ) : (
        <ul className={styles.grid} aria-label={t('memories.title')}>
          {memories.data.map((m) => (
            <li key={m.id}>
              <MemoryCard memory={m} onOpen={open} className={styles.gridCard} />
            </li>
          ))}
        </ul>
      )}
      {memory && memories.data && (
        <Suspense fallback={null}>
          <StoryPlayer key={memory} memories={memories.data} startId={memory} onClose={close} />
        </Suspense>
      )}
    </section>
  );
}
