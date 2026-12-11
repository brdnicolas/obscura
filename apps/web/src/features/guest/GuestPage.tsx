import { Button, Spinner, Surface, Text, TextField } from '@obscura/ui';
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useParams } from '@tanstack/react-router';
import { type FormEvent, type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchGuestLink, GuestLoginError, loginGuest, type GuestLink } from '../../lib/guest-api';
import { bindGuestClient } from '../../lib/immich';
import { PhotoLibrary } from '../photos/PhotoLibrary';
import styles from './GuestPage.module.css';

/**
 * `/s/:key`: what a guest sees of a shared link. Password first if the link has one, then the album
 * in the same grid and viewer as the owner, without any owner action. Its own query cache, so
 * nothing of an owner session in the same browser can show up here.
 */
export function GuestPage() {
  const { key } = useParams({ strict: false }) as { key: string };
  return <GuestScope key={key} linkKey={key} />;
}

function GuestScope({ linkKey }: { linkKey: string }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } }),
  );
  // Bound before the first render so the grid never asks the owner's client; the effect binds
  // again (StrictMode runs it twice) and puts the owner's client back when the guest leaves.
  useState(() => bindGuestClient(linkKey));
  useEffect(() => bindGuestClient(linkKey), [linkKey]);
  return (
    <QueryClientProvider client={client}>
      <GuestLinkView linkKey={linkKey} />
    </QueryClientProvider>
  );
}

function GuestLinkView({ linkKey }: { linkKey: string }) {
  const { t } = useTranslation();
  const link = useQuery({ queryKey: ['guest-link', linkKey], queryFn: () => fetchGuestLink(linkKey) });

  if (link.isPending)
    return (
      <Centered>
        <Spinner label={t('guest.loading')} />
      </Centered>
    );
  if (link.isError || link.data.state === 'missing')
    return (
      <Centered>
        <Text variant="title" as="h1">
          {t('guest.missingTitle')}
        </Text>
        <Text tone="secondary">{t('guest.missing')}</Text>
      </Centered>
    );
  if (link.data.state === 'password') return <PasswordScreen linkKey={linkKey} />;
  return <SharedAlbum link={link.data.link} />;
}

function SharedAlbum({ link }: { link: GuestLink }) {
  const { t } = useTranslation();
  useEffect(() => {
    const previous = document.title;
    document.title = link.title || t('app.name');
    return () => {
      document.title = previous;
    };
  }, [link.title, t]);
  return (
    <main className={styles.album}>
      <PhotoLibrary
        title={link.title || t('guest.untitled')}
        eyebrow={
          <Text variant="caption" tone="secondary" className={styles.eyebrow}>
            {t('guest.sharedWithYou')}
          </Text>
        }
        filter={link.albumId ? { albumId: link.albumId } : {}}
        guest={{ allowDownload: link.allowDownload }}
      />
    </main>
  );
}

function PasswordScreen({ linkKey }: { linkKey: string }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const queryClient = useQueryClient();
  const login = useMutation({
    mutationFn: () => loginGuest(linkKey, password),
    onSuccess: (link) => queryClient.setQueryData(['guest-link', linkKey], { state: 'open', link }),
  });
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    login.mutate();
  };
  const reason = login.error instanceof GuestLoginError ? login.error.reason : 'unknown';
  return (
    <main className={styles.page}>
      <Surface level={1} radius="panel" padding="lg" className={styles.card}>
        <form className={styles.form} onSubmit={onSubmit}>
          <div className={styles.heading}>
            <Text variant="title" as="h1">
              {t('guest.passwordTitle')}
            </Text>
            <Text tone="secondary">{t('guest.passwordHint')}</Text>
          </div>
          <TextField
            label={t('guest.password')}
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            {...(login.isError ? { error: t(`guest.errors.${reason}`) } : {})}
          />
          <Button variant="primary" size="lg" type="submit" disabled={login.isPending}>
            {login.isPending ? t('guest.opening') : t('guest.open')}
          </Button>
        </form>
      </Surface>
    </main>
  );
}

function Centered({ children }: { children: ReactNode }) {
  return <main className={styles.centered}>{children}</main>;
}
