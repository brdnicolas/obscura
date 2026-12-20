import type { TimelineAsset, TimelineFilter } from '@obscura/immich-adapter';
import { Button, Text, Thumbnail } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { dayLabel, formatDuration, placeOf } from '../photos/format';
import { searchResultsQuery } from './queries';
import { GridSkeleton } from '../photos/GridSkeleton';
import styles from './Search.module.css';

/** Tiles rendered at a time; "Afficher plus" adds as many. */
const PAGE = 60;

/** Results in their own order: best match first for words, newest first for filters alone. */
export function SearchResults({ filter, onOpen }: { filter: TimelineFilter; onOpen: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const results = useQuery(searchResultsQuery(filter));
  const [shown, setShown] = useState(PAGE);

  if (results.isPending)
    return (
      <GridSkeleton
        label={t('search.searching')}
        className={styles.results}
        tileClassName={styles.resultSkeleton}
        count={12}
      />
    );
  if (results.isError) return <Text tone="danger">{t('search.failed')}</Text>;
  if (results.data.length === 0) return <Text tone="secondary">{t('search.noResult')}</Text>;

  const label = (a: TimelineAsset) => {
    const details = [dayLabel(a.takenAt, i18n.language), placeOf(a)].filter(Boolean).join(', ');
    return t(a.kind === 'video' ? 'photos.altVideo' : 'photos.altPhoto', { details });
  };

  return (
    <div className={styles.resultsBlock}>
      <Text variant="caption" tone="secondary" className={styles.count}>
        {/* Words always find their nearest photos: a count would only be the cap. */}
        {filter.query ? t('search.best') : t('search.count', { count: results.data.length })}
      </Text>
      <ul className={styles.results} aria-label={t('search.results')}>
        {results.data.slice(0, shown).map((a) => (
          <li key={a.id}>
            <Thumbnail
              src={immich.assetThumbnailUrl(a.id, 'thumbnail', a.thumbhash)}
              alt={label(a)}
              favorite={a.isFavorite}
              ratio={a.ratio}
              {...(a.durationMs !== null && a.kind === 'video'
                ? { duration: formatDuration(a.durationMs) }
                : {})}
              onClick={() => onOpen(a.id)}
            />
          </li>
        ))}
      </ul>
      {results.data.length > shown && (
        <div className={styles.more}>
          <Button variant="secondary" size="sm" onClick={() => setShown((n) => n + PAGE)}>
            {t('search.more')}
          </Button>
        </div>
      )}
    </div>
  );
}
