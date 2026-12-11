import type { TimelineAsset, TimelineFilter } from '@obscura/immich-adapter';
import { Button, Spinner, Text, Thumbnail } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import { Suspense, lazy, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { dayLabel, formatDuration, placeOf } from '../photos/format';
import { searchResultsQuery } from './queries';
import styles from './Search.module.css';

const Viewer = lazy(() => import('../photos/viewer/Viewer'));
/** Tiles rendered at a time; "Afficher plus" adds as many. */
const PAGE = 120;

/** Results in their own order (best match first for words), opening the viewer on `?asset=`. */
export function SearchResults({ filter }: { filter: TimelineFilter }) {
  const { t, i18n } = useTranslation();
  const results = useQuery(searchResultsQuery(filter));
  const navigate = useNavigate();
  const router = useRouter();
  const { asset: open } = useSearch({ strict: false }) as { asset?: string };
  const [shown, setShown] = useState(PAGE);
  const openedHere = useRef(false);

  if (results.isPending)
    return (
      <div className={styles.pending}>
        <Spinner label={t('search.searching')} />
      </div>
    );
  if (results.isError) return <Text tone="danger">{t('search.failed')}</Text>;
  if (results.data.length === 0) return <Text tone="secondary">{t('search.noResult')}</Text>;

  const label = (a: TimelineAsset) => {
    const details = [dayLabel(a.takenAt, i18n.language), placeOf(a)].filter(Boolean).join(', ');
    return t(a.kind === 'video' ? 'photos.altVideo' : 'photos.altPhoto', { details });
  };
  const close = () => {
    if (openedHere.current) {
      openedHere.current = false;
      router.history.back();
    } else void navigate({ to: '.', search: ({ asset: _closed, ...prev }) => prev, replace: true });
  };

  return (
    <>
      <Text variant="callout" tone="secondary" className={styles.count}>
        {/* Words always find their nearest photos: a count would only be the cap. */}
        {filter.query ? t('search.best') : t('search.count', { count: results.data.length })}
      </Text>
      <ul className={styles.results} aria-label={t('search.results')}>
        {results.data.slice(0, shown).map((a) => (
          <li key={a.id}>
            <Thumbnail
              src={immich.assetThumbnailUrl(a.id)}
              alt={label(a)}
              favorite={a.isFavorite}
              ratio={a.ratio}
              {...(a.durationMs !== null && a.kind === 'video'
                ? { duration: formatDuration(a.durationMs) }
                : {})}
              onClick={() => {
                openedHere.current = true;
                void navigate({ to: '.', search: (prev) => ({ ...prev, asset: a.id }) });
              }}
            />
          </li>
        ))}
      </ul>
      {results.data.length > shown && (
        <div className={styles.more}>
          <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
            {t('search.more')}
          </Button>
        </div>
      )}
      {open && (
        <Suspense fallback={null}>
          <Viewer
            assetId={open}
            sequence={results.data}
            filter={filter}
            onClose={close}
            onNavigate={(id) =>
              void navigate({ to: '.', search: (prev) => ({ ...prev, asset: id }), replace: true })
            }
          />
        </Suspense>
      )}
    </>
  );
}
