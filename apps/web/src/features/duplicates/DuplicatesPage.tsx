import type { AssetDetails, DuplicateGroup } from '@obscura/immich-adapter';
import { Button, Dialog, DialogClose, DialogContent, MenuItem, Text, cx } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import { Check, Trash2 } from 'lucide-react';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageMenu } from '../../app/PageMenu';
import { desktopOnly } from '../../app/responsive';
import { immich } from '../../lib/immich';
import { keyIsTaken } from '../../lib/keys';
import { KEYS, matches } from '../../lib/shortcuts';
import { GridSkeleton } from '../photos/GridSkeleton';
import { formatBytes, fullDateLabel } from '../photos/format';
import page from '../photos/PhotosPage.module.css';
import { HeaderSearch } from '../search/HeaderSearch';
import styles from './DuplicatesPage.module.css';
import { duplicatesQuery, useResolveAllDuplicates, useResolveDuplicate } from './queries';

const Viewer = lazy(() => import('../photos/viewer/Viewer'));

const asAsset = (a: AssetDetails) => ({
  id: a.id,
  kind: a.kind,
  ratio: a.width && a.height ? a.width / a.height : 1,
  thumbhash: a.thumbhash,
  takenAt: a.takenAt,
  isFavorite: a.isFavorite,
  durationMs: a.durationMs,
  city: a.city,
  country: a.country,
  isLivePhoto: false,
});

/**
 * `/duplicates`: the photos Immich found twice or more. Each group starts with Immich's pick kept
 * (the largest file, the richest metadata); clicks change what stays, the rest goes to the trash.
 * Keys: Enter keeps the choice of the first group, ⇧Enter says they are not duplicates, ⌘⌫ deletes
 * every duplicate (after confirmation).
 */
export function DuplicatesPage() {
  const { t, i18n } = useTranslation();
  const groups = useQuery(duplicatesQuery);
  const resolve = useResolveDuplicate();
  const navigate = useNavigate();
  const router = useRouter();
  const { asset: openAsset } = useSearch({ strict: false }) as { asset?: string };
  const openedHere = useRef(false);
  const [first] = groups.data ?? [];
  const [keep, setKeep] = useState<Record<string, string[]>>({});
  const kept = (g: DuplicateGroup) =>
    keep[g.id] ?? (g.suggestedKeep.length > 0 ? g.suggestedKeep : g.assets.slice(0, 1).map((a) => a.id));

  // "Delete every duplicate": each group as chosen on screen; a group with nothing kept is left alone.
  const plan = (groups.data ?? [])
    .map((g) => {
      const stay = kept(g);
      return { id: g.id, keep: stay, trash: g.assets.map((a) => a.id).filter((id) => !stay.includes(id)) };
    })
    .filter((g) => g.keep.length > 0 && g.trash.length > 0);
  const planned = plan.reduce((sum, g) => sum + g.trash.length, 0);
  const [confirmAll, setConfirmAll] = useState(false);
  const resolveAll = useResolveAllDuplicates();

  const apply = (g: DuplicateGroup) => {
    const stay = kept(g);
    resolve.mutate({
      id: g.id,
      keep: stay,
      trash: g.assets.map((a) => a.id).filter((id) => !stay.includes(id)),
    });
  };
  const dismiss = (g: DuplicateGroup) => resolve.mutate({ id: g.id, dismiss: true });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (openAsset || keyIsTaken(event)) return;
      if (matches(event, KEYS.deleteDuplicates) && planned > 0) {
        event.preventDefault();
        setConfirmAll(true);
        return;
      }
      if (!first || event.key !== 'Enter' || resolve.isPending) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      if (event.shiftKey) dismiss(first);
      else apply(first);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const viewing = groups.data?.find((g) => g.assets.some((a) => a.id === openAsset));

  return (
    <section className={page.page}>
      <header className={page.top}>
        <div className={page.heading}>
          <Text variant="largeTitle" as="h1" className={page.title}>
            {t('duplicates.title')}
          </Text>
          {groups.data && groups.data.length > 0 && (
            <Text variant="callout" tone="secondary">
              {t('duplicates.count', { count: groups.data.length })}
            </Text>
          )}
        </div>
        <HeaderSearch />
        <div className={page.actions}>
          {planned > 0 && (
            <Button
              variant="secondary"
              size="sm"
              icon={<Trash2 />}
              className={cx(styles.danger, desktopOnly)}
              onClick={() => setConfirmAll(true)}
            >
              {t('duplicates.deleteAll')}
            </Button>
          )}
          <PageMenu>
            {planned > 0 && (
              <MenuItem icon={<Trash2 />} destructive onSelect={() => setConfirmAll(true)}>
                {t('duplicates.deleteAll')}
              </MenuItem>
            )}
          </PageMenu>
        </div>
      </header>

      {groups.isPending && (
        <GridSkeleton
          label={t('duplicates.loading')}
          className={styles.skeleton}
          tileClassName={styles.skeletonTile}
          count={8}
        />
      )}
      {groups.isError && (
        <Text role="alert" tone="secondary">
          {t('duplicates.error')}
        </Text>
      )}
      {groups.data?.length === 0 && <Text tone="secondary">{t('duplicates.empty')}</Text>}

      <ol className={styles.groups}>
        {groups.data?.map((g, index) => {
          const stay = kept(g);
          const gone = g.assets.length - stay.length;
          return (
            <li
              key={g.id}
              className={styles.group}
              aria-label={t('duplicates.group', { count: g.assets.length })}
            >
              <ul className={styles.assets}>
                {g.assets.map((a) => {
                  const keeping = stay.includes(a.id);
                  return (
                    <li key={a.id} className={cx(styles.asset, !keeping && styles.leaving)}>
                      <button
                        type="button"
                        className={styles.pick}
                        aria-pressed={keeping}
                        aria-label={t(keeping ? 'duplicates.keeping' : 'duplicates.trashing', {
                          name: a.fileName,
                        })}
                        onClick={() =>
                          setKeep((all) => {
                            const next = keeping ? stay.filter((id) => id !== a.id) : [...stay, a.id];
                            return { ...all, [g.id]: next };
                          })
                        }
                      >
                        <img
                          src={immich.assetThumbnailUrl(a.id, 'preview', a.thumbhash)}
                          alt=""
                          loading="lazy"
                        />
                        <span className={styles.check}>{keeping && <Check aria-hidden />}</span>
                      </button>
                      <button
                        type="button"
                        className={styles.name}
                        onClick={() => {
                          openedHere.current = true;
                          void navigate({ to: '.', search: { asset: a.id } });
                        }}
                      >
                        {a.fileName}
                      </button>
                      <span className={styles.meta}>
                        {[
                          a.width && a.height ? `${a.width} × ${a.height}` : null,
                          a.fileSize ? formatBytes(a.fileSize, i18n.language) : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                      <span className={styles.meta}>{fullDateLabel(a.takenAt, i18n.language)}</span>
                    </li>
                  );
                })}
              </ul>
              <div className={styles.actions}>
                <Text variant="callout" tone="secondary">
                  {stay.length === 0
                    ? t('duplicates.keepOne')
                    : t('duplicates.summary', { kept: stay.length, count: gone })}
                </Text>
                <Button variant="secondary" size="sm" disabled={resolve.isPending} onClick={() => dismiss(g)}>
                  {t('duplicates.dismiss')}
                  {index === 0 && <kbd className={styles.kbd}>⇧↩</kbd>}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={resolve.isPending || stay.length === 0}
                  onClick={() => apply(g)}
                >
                  {gone === 0 ? t('duplicates.keepAll') : t('duplicates.apply', { count: gone })}
                  {index === 0 && <kbd className={styles.kbd}>↩</kbd>}
                </Button>
              </div>
            </li>
          );
        })}
      </ol>

      <Dialog
        open={confirmAll}
        onOpenChange={(open) => !open && !resolveAll.isPending && setConfirmAll(false)}
      >
        <DialogContent
          title={t('duplicates.deleteAllTitle', { count: planned })}
          description={t('duplicates.deleteAllDescription', { count: plan.length })}
          actions={
            <>
              <DialogClose asChild>
                <Button variant="secondary" disabled={resolveAll.isPending}>
                  {t('selection.cancel')}
                </Button>
              </DialogClose>
              <Button
                variant="danger"
                disabled={resolveAll.isPending}
                onClick={async () => {
                  await resolveAll.mutateAsync(plan);
                  setConfirmAll(false);
                }}
              >
                {t('duplicates.deleteAllConfirm', { count: planned })}
              </Button>
            </>
          }
        />
      </Dialog>

      {openAsset && viewing && (
        <Suspense fallback={null}>
          <Viewer
            assetId={openAsset}
            sequence={viewing.assets.map(asAsset)}
            onClose={() => {
              if (openedHere.current) {
                openedHere.current = false;
                router.history.back();
              } else void navigate({ to: '.', search: {}, replace: true });
            }}
            onNavigate={(id) => void navigate({ to: '.', search: { asset: id }, replace: true })}
          />
        </Suspense>
      )}
    </section>
  );
}
