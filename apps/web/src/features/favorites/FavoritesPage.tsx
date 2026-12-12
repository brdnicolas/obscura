import type { TimelineFilter } from '@obscura/immich-adapter';
import { Text } from '@obscura/ui';
import { useTranslation } from 'react-i18next';
import { PhotoLibrary } from '../photos/PhotoLibrary';

const FAVORITES: TimelineFilter = { isFavorite: true };

/** `/favorites`: every photo marked with a heart, in the library's grid and viewer. */
export function FavoritesPage() {
  const { t } = useTranslation();
  return (
    <PhotoLibrary
      filter={FAVORITES}
      title={t('favorites.title')}
      empty={<Text tone="secondary">{t('favorites.empty')}</Text>}
    />
  );
}
