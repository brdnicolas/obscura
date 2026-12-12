import {
  Glass,
  IconButton,
  Sidebar,
  cx,
  SidebarItem,
  SidebarSection,
  TabBar,
  TabBarItem,
  Text,
} from '@obscura/ui';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import {
  Folder,
  Image,
  ImageSparkles,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Upload,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SearchContext } from '../features/search/context';
import { SearchOverlay } from '../features/search/SearchOverlay';
import { useUpload } from '../features/upload/context';
import { UploadProvider } from '../features/upload/UploadProvider';
import { useTranslation } from 'react-i18next';
import { useLogout } from '../features/auth/queries';
import { useOnline } from '../lib/pwa';
import styles from './AppShell.module.css';

const SIDEBAR_KEY = 'obscura.sidebar';
/** Like Arc: a revealed sidebar stays while the pointer is within this distance of its right edge. */
const CLOSE_DISTANCE = 100;

/** Pinned (in the layout) or auto (slides in from the left edge, like Arc), remembered on this device. */
function usePinnedSidebar() {
  const [pinned, setPinned] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === 'pinned';
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setPinned((value) => {
      try {
        localStorage.setItem(SIDEBAR_KEY, value ? 'auto' : 'pinned');
      } catch {
        /* private mode: keep it for this visit only */
      }
      return !value;
    });
  return [pinned, toggle] as const;
}

/**
 * Owner layout. On a computer the sidebar hides and slides in when the pointer reaches the left
 * edge; it can be pinned into the layout (⌘\ toggles). On phones, a floating glass tab bar.
 */
export function AppShell() {
  const { t } = useTranslation();
  const logout = useLogout();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [pinned, togglePinned] = usePinnedSidebar();
  const [revealed, setRevealed] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  // While revealed, close the moment the pointer goes further than CLOSE_DISTANCE past the
  // panel's right edge (or leaves the window): instant, no timer, as in Arc.
  useEffect(() => {
    if (pinned || !revealed) return;
    const onMove = (event: MouseEvent) => {
      const right = panel.current?.getBoundingClientRect().right ?? 0;
      if (event.clientX > right + CLOSE_DISTANCE) setRevealed(false);
    };
    const onLeave = (event: MouseEvent) => {
      if (!event.relatedTarget) setRevealed(false);
    };
    window.addEventListener('mousemove', onMove);
    document.addEventListener('mouseout', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseout', onLeave);
    };
  }, [pinned, revealed]);

  // ⌘\ (Ctrl+\ elsewhere) pins or unpins the sidebar.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === '\\' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        togglePinned();
        setRevealed(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ⌘K (Ctrl+K elsewhere) opens the search over the current screen, and closes it again.
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setSearchOpen((open) => !open);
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
  ] as const;
  /** Phone: icons for Photos, Albums and Memories at the bottom left, search filling the rest of the
   * bar (thumb reach); people are one tap away from the search. */
  const tabs = items.filter((item) => item.to !== '/people');
  const online = useOnline();
  const signOut = () => logout.mutate(undefined, { onSuccess: () => navigate({ to: '/login' }) });

  return (
    <SearchContext value={openSearch}>
      <UploadProvider>
        <div className={styles.shell}>
          {!online && (
            <Glass radius="pill" className={styles.offline} role="status">
              {t('app.offline')}
            </Glass>
          )}
          {!pinned && <div className={styles.edge} aria-hidden onMouseEnter={() => setRevealed(true)} />}
          <div
            ref={panel}
            className={cx(styles.sidebarWrap, !pinned && styles.floating, revealed && styles.revealed)}
          >
            <Sidebar glass={!pinned} className={styles.sidebar} aria-label={t('nav.main')}>
              <div className={styles.brandRow}>
                <Text variant="headline" as="span" className={styles.brand}>
                  {t('app.name')}
                </Text>
                <IconButton
                  size="sm"
                  label={pinned ? t('nav.unpin') : t('nav.pin')}
                  icon={pinned ? <PanelLeftClose /> : <PanelLeftOpen />}
                  onClick={() => {
                    togglePinned();
                    setRevealed(false);
                  }}
                />
              </div>
              <SidebarSection title={t('nav.library')}>
                {items.map((item) => (
                  <SidebarItem
                    key={item.to}
                    icon={item.icon}
                    label={item.label}
                    active={pathname === item.to}
                  >
                    <Link to={item.to} />
                  </SidebarItem>
                ))}
                <SidebarItem icon={<Search />} label={t('nav.search')}>
                  <button type="button" onClick={openSearch} />
                </SidebarItem>
                <SidebarImport />
              </SidebarSection>
              <div className={styles.sidebarFooter}>
                <IconButton label={t('auth.logout')} icon={<LogOut />} onClick={signOut} />
              </div>
            </Sidebar>
          </div>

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
              <kbd className={styles.searchKey} aria-hidden>
                ⌘K
              </kbd>
            </button>
          </div>
          <SearchOverlay open={searchOpen} onOpenChange={setSearchOpen} />
        </div>
      </UploadProvider>
    </SearchContext>
  );
}

/** Importing from the sidebar (dropping files anywhere does the same); phones use the page menu. */
function SidebarImport() {
  const { t } = useTranslation();
  const { pick } = useUpload();
  return (
    <SidebarItem icon={<Upload />} label={t('upload.open')}>
      <button type="button" onClick={pick} />
    </SidebarItem>
  );
}
