import type { SharedLink } from '@obscura/immich-adapter';
import {
  Button,
  Dialog,
  DialogContent,
  IconButton,
  SegmentedControl,
  Spinner,
  Switch,
  Text,
  TextField,
} from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { sharedLinksQuery, useCreateSharedLink, useRemoveSharedLink } from './queries';
import styles from './ShareDialog.module.css';

type Expiry = 'never' | '1' | '7' | '30';

/** Something easy to read out loud and type on a phone: no 0/O, 1/l. */
function suggestPassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]);
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8)].map((g) => g.join('')).join('-');
}

const guestUrl = (key: string) => `${window.location.origin}/s/${key}`;

/**
 * Sharing one album: a link with a password, an optional expiry and download, plus the album's
 * active links to copy or revoke. Guests open /s/<key> (ADR 0012).
 */
export function ShareDialog({
  albumId,
  name,
  hasSubAlbums,
  open,
  onOpenChange,
}: {
  albumId: string;
  name: string;
  hasSubAlbums: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <DialogContent
          size="lg"
          title={t('share.title', { name })}
          description={hasSubAlbums ? t('share.descriptionWithSub') : t('share.description')}
        >
          <ShareBody albumId={albumId} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function ShareBody({ albumId }: { albumId: string }) {
  const { t } = useTranslation();
  const links = useQuery(sharedLinksQuery(albumId));
  const create = useCreateSharedLink(albumId);
  const [password, setPassword] = useState(suggestPassword);
  const [expiry, setExpiry] = useState<Expiry>('30');
  const [allowDownload, setAllowDownload] = useState(false);
  const [copied, setCopied] = useState<string>();

  const copy = async (link: SharedLink) => {
    await navigator.clipboard?.writeText(guestUrl(link.key)).catch(() => undefined);
    setCopied(link.id);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const expiresAt =
      expiry === 'never' ? null : new Date(Date.now() + Number(expiry) * 86_400_000).toISOString();
    create.mutate(
      { password, allowDownload, expiresAt },
      {
        onSuccess: (link) => {
          void copy(link);
          setPassword(suggestPassword());
        },
      },
    );
  };

  return (
    <div className={styles.body}>
      <form className={styles.form} onSubmit={onSubmit}>
        <TextField
          label={t('share.password')}
          hint={t('share.passwordHint')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={4}
          autoComplete="off"
          spellCheck={false}
        />
        <div className={styles.field}>
          <Text variant="caption" tone="secondary" as="span">
            {t('share.expiry')}
          </Text>
          <SegmentedControl<Expiry>
            label={t('share.expiry')}
            value={expiry}
            onValueChange={setExpiry}
            segments={[
              { value: '1', label: t('share.expiries.1') },
              { value: '7', label: t('share.expiries.7') },
              { value: '30', label: t('share.expiries.30') },
              { value: 'never', label: t('share.expiries.never') },
            ]}
          />
        </div>
        <Switch label={t('share.allowDownload')} checked={allowDownload} onCheckedChange={setAllowDownload} />
        {create.isError && (
          <Text role="alert" tone="secondary">
            {t('share.failed')}
          </Text>
        )}
        <Button variant="primary" type="submit" disabled={create.isPending} className={styles.create}>
          {create.isPending ? t('share.creating') : t('share.create')}
        </Button>
      </form>

      <section className={styles.links} aria-label={t('share.active')}>
        <Text variant="headline" as="h3" className={styles.linksTitle}>
          {t('share.active')}
        </Text>
        {links.isPending && <Spinner label={t('share.loading')} />}
        {links.data?.length === 0 && <Text tone="secondary">{t('share.none')}</Text>}
        {links.data && links.data.length > 0 && (
          <ul className={styles.list}>
            {links.data.map((link) => (
              <LinkRow
                key={link.id}
                link={link}
                albumId={albumId}
                copied={copied === link.id}
                onCopy={() => void copy(link)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function LinkRow({
  link,
  albumId,
  copied,
  onCopy,
}: {
  link: SharedLink;
  albumId: string;
  copied: boolean;
  onCopy: () => void;
}) {
  const { t, i18n } = useTranslation();
  const remove = useRemoveSharedLink(albumId);
  const [confirming, setConfirming] = useState(false);
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' });
  const details = [
    link.expiresAt ? t('share.expires', { date: date(link.expiresAt) }) : t('share.noExpiry'),
    link.hasPassword ? t('share.withPassword') : t('share.noPassword'),
    link.allowDownload ? t('share.downloadAllowed') : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <li className={styles.row}>
      <span className={styles.rowText}>
        <span className={styles.url}>{guestUrl(link.key).replace(/^https?:\/\//, '')}</span>
        <Text variant="caption" tone="secondary" as="span" className={styles.details}>
          {details}
        </Text>
      </span>
      {confirming ? (
        <span className={styles.confirm}>
          <Button size="sm" variant="secondary" onClick={() => setConfirming(false)}>
            {t('share.keep')}
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={remove.isPending}
            onClick={() => remove.mutate(link.id)}
          >
            {t('share.revoke')}
          </Button>
        </span>
      ) : (
        <>
          <IconButton
            size="sm"
            label={copied ? t('share.copied') : t('share.copy')}
            icon={copied ? <Check /> : <Copy />}
            onClick={onCopy}
          />
          <IconButton
            size="sm"
            label={t('share.revokeLink')}
            icon={<Trash2 />}
            onClick={() => setConfirming(true)}
          />
        </>
      )}
    </li>
  );
}
