import { IconButton } from '@obscura/ui';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useOpenSearch } from './context';
import styles from './Search.module.css';

/** Search, at the top right of every screen (⌘K does the same). */
export function SearchButton() {
  const { t } = useTranslation();
  const open = useOpenSearch();
  return (
    <IconButton
      variant="filled"
      size="sm"
      label={t('search.open')}
      icon={<Search />}
      onClick={open}
      className={styles.headerButton}
    />
  );
}
