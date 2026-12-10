import { IconButton, Sidebar, SidebarItem, SidebarSection, TabBar, TabBarItem, Text } from '@obscura/ui';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { Folder, Image, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useLogout } from '../features/auth/queries';
import styles from './AppShell.module.css';

/** Owner layout: sidebar on desktop, floating glass tab bar on phones. */
export function AppShell() {
  const { t } = useTranslation();
  const logout = useLogout();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const items = [
    { to: '/', icon: <Image />, label: t('nav.photos') },
    { to: '/albums', icon: <Folder />, label: t('nav.albums') },
  ] as const;
  const signOut = () => logout.mutate(undefined, { onSuccess: () => navigate({ to: '/login' }) });

  return (
    <div className={styles.shell}>
      <Sidebar className={styles.sidebar} aria-label={t('nav.main')}>
        <Text variant="headline" as="span" className={styles.brand}>
          {t('app.name')}
        </Text>
        <SidebarSection title={t('nav.library')}>
          {items.map((item) => (
            <SidebarItem key={item.to} icon={item.icon} label={item.label} active={pathname === item.to}>
              <Link to={item.to} />
            </SidebarItem>
          ))}
        </SidebarSection>
        <div className={styles.sidebarFooter}>
          <IconButton label={t('auth.logout')} icon={<LogOut />} onClick={signOut} />
        </div>
      </Sidebar>

      <main className={styles.main}>
        <div className={styles.mobileHeader}>
          <IconButton label={t('auth.logout')} icon={<LogOut />} onClick={signOut} />
        </div>
        <Outlet />
      </main>

      <TabBar className={styles.tabBar} aria-label={t('nav.main')}>
        {items.map((item) => (
          <TabBarItem key={item.to} icon={item.icon} label={item.label} active={pathname === item.to}>
            <Link to={item.to} />
          </TabBarItem>
        ))}
      </TabBar>
    </div>
  );
}
