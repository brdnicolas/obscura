import { Outlet, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useLogout } from '../features/auth/queries';
import styles from './AppShell.module.css';

export function AppShell() {
  const { t } = useTranslation();
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>{t('app.name')}</span>
        <button
          className={styles.link}
          type="button"
          onClick={() => logout.mutate(undefined, { onSuccess: () => navigate({ to: '/login' }) })}
        >
          {t('auth.logout')}
        </button>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
