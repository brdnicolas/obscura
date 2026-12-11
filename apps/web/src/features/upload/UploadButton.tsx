import { IconButton } from '@obscura/ui';
import { ImageUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUpload } from './context';
import styles from './Upload.module.css';

/** Import in computer headers (dropping files anywhere does the same). Phones use the page menu. */
export function UploadButton() {
  const { t } = useTranslation();
  const { pick } = useUpload();
  return (
    <IconButton
      className={styles.headerButton}
      variant="filled"
      size="sm"
      label={t('upload.open')}
      icon={<ImageUp />}
      onClick={pick}
    />
  );
}
