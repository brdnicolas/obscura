import { Spinner, Text } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { AccountButton } from '../auth/AccountButton';
import styles from './AlbumsPage.module.css';
import { albumsQuery } from './queries';

export function AlbumsPage() {
  const { t } = useTranslation();
  const albums = useQuery(albumsQuery);

  return (
    <section className={styles.page}>
      <header className={styles.top}>
        <Text variant="largeTitle" as="h1" className={styles.title}>
          {t('albums.title')}
        </Text>
        <AccountButton />
      </header>
      {albums.isPending && <Spinner label={t('albums.loading')} />}
      {albums.isError && (
        <Text role="alert" tone="secondary">
          {t('albums.error')}
        </Text>
      )}
      {albums.data?.length === 0 && <Text tone="secondary">{t('albums.empty')}</Text>}
      {albums.data && albums.data.length > 0 && (
        <ul className={styles.grid} aria-label={t('albums.title')}>
          {albums.data.map((album) => (
            <li key={album.id} className={styles.card}>
              <div className={styles.cover}>
                {album.coverAssetId && (
                  <img src={immich.assetThumbnailUrl(album.coverAssetId)} alt="" loading="lazy" />
                )}
              </div>
              <Text variant="headline" as="h2" className={styles.name}>
                {album.name}
              </Text>
              <Text variant="callout" tone="secondary">
                {t('albums.count', { count: album.assetCount })}
              </Text>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
