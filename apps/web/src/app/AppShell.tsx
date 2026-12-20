import { Glass, TabBar, TabBarItem, Tooltip, cx } from '@obscura/ui';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import {
  CopyCheck,
  Folder,
  Heart,
  Image,
  ImageSparkles,
  Keyboard,
  LogOut,
  Map as MapIcon,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { SearchContext } from '../features/search/context';
import { SearchOverlay } from '../features/search/SearchOverlay';
import { useUpload } from '../features/upload/context';
import { UploadProvider } from '../features/upload/UploadProvider';
import { useTranslation } from 'react-i18next';
import { useLogout } from '../features/auth/queries';
import { keyIsTaken } from '../lib/keys';
import { KEYS, matches } from '../lib/shortcuts';
import { useOnline } from '../lib/pwa';
import { ShortcutsDialog } from './ShortcutsDialog';
import styles from './AppShell.module.css';

/**
 * Owner layout. On a computer, a narrow rail of icons on the left (names in tooltips); on phones, a
 * floating glass tab bar with the search.
 */
export function AppShell() {
  const { t } = useTranslation();
  const logout = useLogout();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // ⌘K (Ctrl+K elsewhere) opens the search over the current screen, and closes it again.
  // "?" lists every shortcut.
  const [searchOpen, setSearchOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setSearchOpen((open) => !open);
      } else if (event.key === '/' && !event.metaKey && !event.ctrlKey && !keyIsTaken(event)) {
        event.preventDefault();
        setSearchOpen(true);
      } else if (event.key === '?' && !event.metaKey && !event.ctrlKey && !keyIsTaken(event)) {
        event.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const openSearch = useCallback(() => setSearchOpen(true), []);

  const items = [
    { to: '/', icon: <Image />, label: t('nav.photos') },
    { to: '/albums', icon: <Folder />, label: t('nav.albums') },
    { to: '/memories', icon: <ImageSparkles />, label: t('nav.memories') },
    { to: '/people', icon: <Users />, label: t('nav.people') },
    { to: '/favorites', icon: <Heart />, label: t('nav.favorites') },
    { to: '/map', icon: <MapIcon />, label: t('nav.map') },
  ] as const;
  /** Phone: icons for Photos, Albums and Memories at the bottom left, search filling the rest of the
   * bar (thumb reach); people are one tap away from the search. */
  const tabs = items.filter((item) => item.to === '/' || item.to === '/albums' || item.to === '/memories');
  const online = useOnline();
  const signOut = () => logout.mutate(undefined, { onSuccess: () => navigate({ to: '/login' }) });

  return (
    <SearchContext value={openSearch}>
      <UploadProvider>
        <UploadKey />
        <div className={styles.shell}>
          {!online && (
            <Glass radius="pill" className={styles.offline} role="status">
              {t('app.offline')}
            </Glass>
          )}
          <nav className={styles.rail} aria-label={t('nav.main')}>
            <Link to="/" className={styles.brand} aria-label={t('app.name')}>
              <img src="/favicon.svg" alt="" width={32} height={32} />
            </Link>
            <ul className={styles.railItems}>
              {items.map((item) => {
                const active = pathname === item.to;
                return (
                  <li key={item.to}>
                    <Tooltip content={item.label} side="right">
                      <Link
                        to={item.to}
                        aria-label={item.label}
                        aria-current={active ? 'page' : undefined}
                        className={cx(styles.railItem, active && styles.railActive)}
                      >
                        {item.icon}
                      </Link>
                    </Tooltip>
                  </li>
                );
              })}
            </ul>
            <div className={styles.railEnd}>
              <Tooltip content={t('nav.duplicates')} side="right">
                <Link
                  to="/duplicates"
                  aria-label={t('nav.duplicates')}
                  aria-current={pathname === '/duplicates' ? 'page' : undefined}
                  className={cx(styles.railItem, pathname === '/duplicates' && styles.railActive)}
                >
                  <CopyCheck />
                </Link>
              </Tooltip>
              <Tooltip content={t('nav.trash')} side="right">
                <Link
                  to="/trash"
                  aria-label={t('nav.trash')}
                  aria-current={pathname === '/trash' ? 'page' : undefined}
                  className={cx(styles.railItem, pathname === '/trash' && styles.railActive)}
                >
                  <Trash2 />
                </Link>
              </Tooltip>
              <RailImport />
              <Tooltip content={`${t('shortcuts.open')} (?)`} side="right">
                <button
                  type="button"
                  className={styles.railItem}
                  aria-label={t('shortcuts.open')}
                  onClick={() => setShortcutsOpen(true)}
                >
                  <Keyboard />
                </button>
              </Tooltip>
              <Tooltip content={t('auth.logout')} side="right">
                <button
                  type="button"
                  className={styles.railItem}
                  aria-label={t('auth.logout')}
                  onClick={signOut}
                >
                  <LogOut />
                </button>
              </Tooltip>
            </div>
          </nav>

          <main className={styles.main}>
            <Outlet />
          </main>

          <div className={styles.dock}>
            <TabBar className={styles.tabBar} aria-label={t('nav.main')}>
              {tabs.map((item) => (
                <TabBarItem
                  key={item.to}
                  icon={item.icon}
                  label={item.label}
                  active={pathname === item.to}
                  iconOnly
                >
                  <Link to={item.to} />
                </TabBarItem>
              ))}
            </TabBar>
            <button type="button" className={styles.searchBar} onClick={openSearch}>
              <Search aria-hidden />
              <span className={styles.searchLabel}>{t('nav.search')}</span>
            </button>
          </div>
          <SearchOverlay open={searchOpen} onOpenChange={setSearchOpen} />
          <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
        </div>
      </UploadProvider>
    </SearchContext>
  );
}

/** Importing from the rail (dropping files anywhere does the same); phones use the page menu. */
function RailImport() {
  const { t } = useTranslation();
  const { pick } = useUpload();
  return (
    <Tooltip content={t('upload.open')} side="right">
      <button type="button" className={styles.railItem} aria-label={t('upload.open')} onClick={pick}>
        <Upload />
      </button>
    </Tooltip>
  );
}

/** U opens the file picker, on any owner page (the upload queue lives under the shell). */
function UploadKey() {
  const { pick } = useUpload();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyIsTaken(event) || !matches(event, KEYS.upload)) return;
      event.preventDefault();
      pick();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pick]);
  return null;
}
