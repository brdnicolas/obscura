import { joinPath } from '@obscura/album-tree';
import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './AlbumsPage.module.css';

/** Albums › Voyages › Japon: every level but the current one is a link. */
export function Breadcrumb({ path }: { path: string[] }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('albums.breadcrumb')}>
      <ol className={styles.breadcrumb}>
        <li>
          <Link to="/albums" search={{}}>
            {t('albums.title')}
          </Link>
        </li>
        {path.slice(0, -1).map((segment, i) => (
          <Fragment key={joinPath(path.slice(0, i + 1))}>
            <li aria-hidden className={styles.separator}>
              <ChevronRight />
            </li>
            <li>
              <Link to="/albums" search={{ path: joinPath(path.slice(0, i + 1)) }}>
                {segment}
              </Link>
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
