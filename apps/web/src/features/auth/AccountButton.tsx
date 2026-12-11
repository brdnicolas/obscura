import { IconButton } from '@obscura/ui';
import { useNavigate } from '@tanstack/react-router';
import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import styles from './AccountButton.module.css';
import { useLogout } from './queries';

/** Sign-out button for phone page headers (the desktop sidebar has its own). */
export function AccountButton() {
  const { t } = useTranslation();
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <IconButton
      className={styles.button}
      size="sm"
      label={t('auth.logout')}
      icon={<LogOut />}
      onClick={() => logout.mutate(undefined, { onSuccess: () => void navigate({ to: '/login' }) })}
    />
  );
}
