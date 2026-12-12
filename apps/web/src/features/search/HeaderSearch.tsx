import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { shortcutLabel } from '../../lib/platform';
import { useOpenSearch } from './context';
import styles from './Search.module.css';

/** Computer: search in the header row, centred between the title and the buttons (⌘K does the same). */
export function HeaderSearch() {
  const { t } = useTranslation();
  const open = useOpenSearch();
  return (
    <button type="button" className={styles.headerSearch} onClick={open}>
      <Search aria-hidden />
      <span className={styles.headerSearchLabel}>{t('nav.search')}</span>
      <kbd className={styles.headerSearchKey} aria-hidden>
        {shortcutLabel('K')}
      </kbd>
    </button>
  );
}
