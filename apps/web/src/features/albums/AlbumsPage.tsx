import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import styles from './AlbumsPage.module.css';
import { albumsQuery } from './queries';

export function AlbumsPage() {
  const { t } = useTranslation();
  const albums = useQuery(albumsQuery);

  return (
    <section className={styles.page}>
      <h1 className={styles.title}>{t('albums.title')}</h1>
      {albums.isPending && <p className={styles.muted}>{t('albums.loading')}</p>}
      {albums.isError && (
        <p role="alert" className={styles.muted}>
          {t('albums.error')}
        </p>
      )}
      {albums.data?.length === 0 && <p className={styles.muted}>{t('albums.empty')}</p>}
      {albums.data && albums.data.length > 0 && (
        <ul className={styles.grid}>
          {albums.data.map((album) => (
            <li key={album.id} className={styles.card}>
              <div className={styles.cover}>
                {album.coverAssetId && (
                  <img src={immich.assetThumbnailUrl(album.coverAssetId)} alt="" loading="lazy" />
                )}
              </div>
              <h2 className={styles.name}>{album.name}</h2>
              <p className={styles.muted}>{t('albums.count', { count: album.assetCount })}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
