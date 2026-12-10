import { Button, Surface, Text, TextField } from '@obscura/ui';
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
      <Surface level={1} radius="panel" padding="lg" className={styles.card}>
        <form className={styles.form} onSubmit={onSubmit}>
          <Text variant="title" className={styles.title}>
            {t('app.name')}
          </Text>
          <TextField
            label={t('auth.password')}
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            {...(login.isError ? { error: t(`auth.errors.${reason}`) } : {})}
          />
          <Button variant="primary" size="lg" type="submit" disabled={login.isPending}>
            {login.isPending ? t('auth.submitting') : t('auth.submit')}
          </Button>
        </form>
      </Surface>
    </main>
  );
}
