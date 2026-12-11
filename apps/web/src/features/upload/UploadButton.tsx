import { IconButton } from '@obscura/ui';
import { ImageUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useUpload } from './context';

/** Import, next to search in screen headers (dropping files anywhere does the same). */
export function UploadButton() {
  const { t } = useTranslation();
  const { pick } = useUpload();
  return <IconButton variant="filled" size="sm" label={t('upload.open')} icon={<ImageUp />} onClick={pick} />;
}
