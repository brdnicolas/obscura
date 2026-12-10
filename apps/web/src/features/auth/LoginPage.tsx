import { useNavigate } from '@tanstack/react-router';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthError } from '../../lib/auth-api';
import styles from './LoginPage.module.css';
import { useLogin } from './queries';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const login = useLogin();
  const [password, setPassword] = useState('');

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    login.mutate(password, { onSuccess: () => navigate({ to: '/' }) });
  };

  const reason = login.error instanceof AuthError ? login.error.reason : 'unknown';

  return (
    <main className={styles.page}>
      <form className={styles.card} onSubmit={onSubmit}>
        <h1 className={styles.title}>{t('app.name')}</h1>
        <label className={styles.field}>
          <span className={styles.label}>{t('auth.password')}</span>
          <input
            className={styles.input}
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {login.isError && (
          <p role="alert" className={styles.error}>
            {t(`auth.errors.${reason}`)}
          </p>
        )}
        <button className={styles.button} type="submit" disabled={login.isPending}>
          {login.isPending ? t('auth.submitting') : t('auth.submit')}
        </button>
      </form>
    </main>
  );
}
