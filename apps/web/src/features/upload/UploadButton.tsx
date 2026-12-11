import { IconButton } from '@obscura/ui';
import { ImageUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUpload } from './context';
import styles from './Upload.module.css';

/** Import in computer headers (dropping files anywhere does the same). Phones use the dock's. */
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

/** Import at the end of the phone dock, within thumb reach. */
export function DockUploadButton({ className }: { className: string | undefined }) {
  const { t } = useTranslation();
  const { pick } = useUpload();
  return (
    <button
      type="button"
      className={className}
      aria-label={t('upload.open')}
      title={t('upload.open')}
      onClick={pick}
    >
      <ImageUp aria-hidden />
    </button>
  );
}
