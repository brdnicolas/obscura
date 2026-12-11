import { useTranslation } from 'react-i18next';
import { PhotoLibrary } from './PhotoLibrary';

/** `/`: the whole library. */
export function PhotosPage() {
  const { t } = useTranslation();
  return <PhotoLibrary title={t('photos.title')} />;
}
