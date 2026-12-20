import { buildTree, descendantAlbums, findNode, joinPath, splitPath } from '@obscura/album-tree';
import type { Album, TimelineFilter } from '@obscura/immich-adapter';
import {
  Button,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  Glass,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Text,
} from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { CheckCheck, FolderPlus, MoreHorizontal, Pencil, Plus, Share, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageMenu } from '../../app/PageMenu';
import { keyIsTaken } from '../../lib/keys';
import { KEYS, comboLabel, matches } from '../../lib/shortcuts';
import { PhotoLibrary } from '../photos/PhotoLibrary';
import { HeaderSearch } from '../search/HeaderSearch';
import page from '../photos/PhotosPage.module.css';
import { type AlbumSelection, AlbumGrid, DeleteAlbumDialog } from './AlbumCard';
import bar from '../photos/SelectionBar.module.css';
import { MarqueeBox } from '../../lib/MarqueeBox';
import { useMarquee } from '../../lib/marquee';
import { RenameDialog } from './AlbumDialogs';
import styles from './AlbumsPage.module.css';
import { Breadcrumb } from './Breadcrumb';
import { FolderTitle } from './FolderTitle';
import { albumsQuery } from './queries';
import { ShareDialog } from './ShareDialog';
import { GridSkeleton } from '../photos/GridSkeleton';

export interface AlbumsSearch {
  /** Folder shown, "Voyages/Japon"; absent for the top level. */
  path?: string;
  /** Include photos of every sub-album ("Tout afficher"). */
  asset?: string;
}

/**
 * `/albums`: the album tree. Names with `/` are folders ("Voyages/Japon/Tokyo"); the top level lists
 * folders, a folder shows its sub-albums above its own photos.
 */
export function AlbumsPage() {
  const { t } = useTranslation();
  const albums = useQuery(albumsQuery);
  const { path = '' } = useSearch({ strict: false }) as AlbumsSearch;
  const segments = splitPath(path);

  if (albums.isPending)
    return (
      <Shell title={t('albums.title')}>
        <GridSkeleton
          label={t('albums.loading')}
          className={styles.grid}
          tileClassName={styles.tileSkeleton}
          count={6}
        />
      </Shell>
    );
  if (albums.isError)
    return (
      <Shell title={t('albums.title')}>
        <Text role="alert" tone="secondary">
          {t('albums.error')}
        </Text>
      </Shell>
    );
  return segments.length === 0 ? (
    <AlbumsRoot albums={albums.data} />
  ) : (
    <AlbumFolder albums={albums.data} segments={segments} />
  );
}

function Shell({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    // Same header as the photo grid, so the title stays put when opening a folder.
    <section className={page.page}>
      <header className={page.top}>
        <div className={page.heading}>
          <Text variant="largeTitle" as="h1" className={page.title}>
            {title}
          </Text>
        </div>
        <HeaderSearch />
        <div className={page.actions}>
          {actions}
          <PageMenu />
        </div>
      </header>
      {children}
    </section>
  );
}

function AlbumsRoot({ albums }: { albums: Album[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const tree = useMemo(() => buildTree(albums), [albums]);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  const [deleting, setDeleting] = useState(false);
  const anchor = useRef<string | null>(null);
  const gridRef = useRef<HTMLUListElement>(null);
  const marqueeBase = useRef<Set<string>>(new Set());
  const nodes = tree.children;
  const keys = nodes.map((n) => n.key);
  // Folders deleted elsewhere leave the selection.
  const picked = nodes.filter((n) => selected?.has(n.key));

  const update = (next: Set<string>) => setSelected(next.size > 0 ? next : null);
  const clear = () => {
    anchor.current = null;
    setSelected(null);
  };
  const toggle = (key: string) => {
    const next = new Set(picked.map((n) => n.key));
    if (!next.delete(key)) next.add(key);
    anchor.current = key;
    update(next);
  };
  const range = (to: string) => {
    const a = keys.indexOf(anchor.current ?? to);
    const b = keys.indexOf(to);
    anchor.current = to;
    update(
      new Set([...picked.map((n) => n.key), ...keys.slice(Math.min(a < 0 ? b : a, b), Math.max(a, b) + 1)]),
    );
  };
  const selection: AlbumSelection = {
    selected,
    onTileClick: (node, event) => {
      if (event.shiftKey && (selected || anchor.current)) range(node.key);
      else if (selected || event.metaKey || event.ctrlKey) toggle(node.key);
      else return false;
      return true;
    },
    onSelect: (node) => toggle(node.key),
    onDeleteSelection: () => setDeleting(true),
  };

  const marquee = useMarquee(gridRef, {
    enabled: true,
    onStart: (additive) => {
      marqueeBase.current = additive ? new Set(picked.map((n) => n.key)) : new Set();
    },
    onChange: (ids) => setSelected(new Set([...marqueeBase.current, ...ids])),
    onEnd: (ids) => {
      if (marqueeBase.current.size === 0 && ids.size === 0) clear();
    },
  });

  useAlbumKeys({ newAlbum: () => setCreating(true) });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyIsTaken(event)) return;
      const run = (action: () => void) => {
        event.preventDefault();
        action();
      };
      if (matches(event, KEYS.selectAll) && keys.length > 0) run(() => setSelected(new Set(keys)));
      else if (!selected) return;
      else if (matches(event, KEYS.deselectAll) || event.key === 'Escape') run(clear);
      else if (matches(event, KEYS.trash) && picked.length > 0) run(() => setDeleting(true));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <>
      {/* Right-click in the empty space: a new album, as on the Finder's desktop. */}
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div
            className={page.contextArea}
            onContextMenu={(event) => {
              // Dialogs in portals bubble here through React; album tiles have their own menu.
              if (!event.currentTarget.contains(event.target as Node)) event.preventDefault();
            }}
          >
            <Shell
              title={t('albums.title')}
              actions={
                <>
                  <Button variant="secondary" size="sm" icon={<Plus />} onClick={() => setCreating(true)}>
                    {t('albums.newAlbum')}
                  </Button>
                  {nodes.length > 0 && (
                    <Button
                      size="sm"
                      variant="secondary"
                      {...(selected ? {} : { 'aria-label': t('photos.select') })}
                      onClick={() => (selected ? clear() : setSelected(new Set()))}
                    >
                      {selected ? t('photos.done') : t('photos.selectShort')}
                    </Button>
                  )}
                </>
              }
            >
              {nodes.length === 0 && (
                <Text tone="secondary" className={styles.emptyLine}>
                  {t('albums.empty')}
                </Text>
              )}
              <AlbumGrid
                ref={gridRef}
                nodes={nodes}
                label={t('albums.title')}
                albums={albums}
                selection={selection}
                create={{
                  parent: [],
                  open: creating,
                  onClose: () => setCreating(false),
                  onCreated: (path) => void navigate({ to: '/albums', search: { path: joinPath(path) } }),
                }}
              />
            </Shell>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent
          onCloseAutoFocus={(event) => {
            // The new tile's field keeps the focus it took.
            event.preventDefault();
          }}
        >
          <ContextMenuItem
            icon={<Plus />}
            onSelect={() => setCreating(true)}
            shortcut={comboLabel(KEYS.newAlbum)}
          >
            {t('albums.newAlbum')}
          </ContextMenuItem>
          {nodes.length > 0 && (
            <ContextMenuItem
              icon={<CheckCheck />}
              onSelect={() => setSelected(new Set(keys))}
              shortcut={comboLabel(KEYS.selectAll)}
            >
              {t('selection.all')}
            </ContextMenuItem>
          )}
        </ContextMenuContent>
      </ContextMenu>

      {selected && (
        <Glass
          level="regular"
          radius="pill"
          className={bar.bar}
          role="toolbar"
          aria-label={t('selection.toolbar')}
        >
          <IconButton label={t('selection.clear')} icon={<X />} onClick={clear} />
          <span className={bar.count} aria-live="polite">
            {t('albums.selected', { count: picked.length })}
          </span>
          {picked.length < nodes.length && (
            <IconButton
              label={t('selection.all')}
              icon={<CheckCheck />}
              onClick={() => setSelected(new Set(keys))}
            />
          )}
          <IconButton
            label={t('albums.deleteSelection', { count: picked.length })}
            icon={<Trash2 />}
            disabled={picked.length === 0}
            onClick={() => setDeleting(true)}
          />
        </Glass>
      )}
      <MarqueeBox box={marquee} />
      <DeleteAlbumDialog nodes={picked} open={deleting} onOpenChange={setDeleting} onDeleted={clear} />
    </>
  );
}

function AlbumFolder({ albums, segments }: { albums: Album[]; segments: string[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const tree = useMemo(() => buildTree(albums), [albums]);
  const node = findNode(tree, segments);
  const [renaming, setRenaming] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sharing, setSharing] = useState(false);
  /** The menu must not take focus back from the new tile's field. */
  const keepFocus = useRef(false);

  // A folder shows its own photos and every sub-album's, each photo once.
  const ids = node ? descendantAlbums(node).map((a) => a.id) : [];
  // A new object only when this folder re-renders (not on scroll, which stays inside PhotoLibrary).
  const filter: TimelineFilter = { albumIds: ids };

  const own = node?.albums.length === 1 ? node.albums[0] : undefined;
  // N new sub-album, E rename, S share (a folder that is an album).
  useAlbumKeys(
    node
      ? {
          newAlbum: () => {
            keepFocus.current = true;
            setCreating(true);
          },
          rename: () => setRenaming(true),
          ...(own ? { share: () => setSharing(true) } : {}),
        }
      : {},
  );

  if (!node)
    return (
      <Shell title={segments[segments.length - 1] ?? t('albums.title')}>
        <Text tone="secondary">{t('albums.notFound')}</Text>
        <Link to="/albums" search={{}} className={styles.back}>
          {t('albums.backToAlbums')}
        </Link>
      </Shell>
    );

  const here = joinPath(node.path);
  const folderItems = (
    <>
      <MenuItem
        icon={<FolderPlus />}
        onSelect={() => {
          keepFocus.current = true;
          setCreating(true);
        }}
        shortcut={comboLabel(KEYS.newAlbum)}
      >
        {t('albums.newSubAlbum')}
      </MenuItem>
      <MenuItem icon={<Pencil />} onSelect={() => setRenaming(true)} shortcut={comboLabel(KEYS.rename)}>
        {t('albums.rename')}
      </MenuItem>
      {/* A link shares one Immich album: only a folder that is an album itself. */}
      {own && (
        <MenuItem icon={<Share />} onSelect={() => setSharing(true)} shortcut={comboLabel(KEYS.share)}>
          {t('share.menu')}
        </MenuItem>
      )}
    </>
  );
  const closeFocus = (event: Event) => {
    if (!keepFocus.current) return;
    keepFocus.current = false;
    event.preventDefault();
  };
  return (
    <>
      <PhotoLibrary
        key={here}
        filter={filter}
        coverAlbumId={own?.id}
        title={
          <FolderTitle
            key={here}
            node={node}
            albums={albums}
            onRenamed={(path) => void navigate({ to: '/albums', search: { path: joinPath(path) } })}
          />
        }
        eyebrow={<Breadcrumb path={node.path} />}
        menuItems={folderItems}
        onMenuCloseAutoFocus={closeFocus}
        actions={
          <Menu>
            <MenuTrigger asChild>
              <IconButton variant="filled" size="sm" label={t('albums.actions')} icon={<MoreHorizontal />} />
            </MenuTrigger>
            <MenuContent onCloseAutoFocus={closeFocus}>{folderItems}</MenuContent>
          </Menu>
        }
        hideFitButton
        contextItems={
          <ContextMenuItem
            icon={<FolderPlus />}
            onSelect={() => {
              keepFocus.current = true;
              setCreating(true);
            }}
          >
            {t('albums.newSubAlbum')}
          </ContextMenuItem>
        }
        trailing={
          <IconButton
            variant="filled"
            size="sm"
            label={t('albums.newSubAlbum')}
            icon={<Plus />}
            onClick={() => setCreating(true)}
          />
        }
        before={
          <>
            {(node.children.length > 0 || creating) && (
              <section className={styles.subAlbums}>
                <AlbumGrid
                  nodes={node.children}
                  label={t('albums.sub')}
                  albums={albums}
                  create={{
                    parent: node.path,
                    open: creating,
                    onClose: () => setCreating(false),
                    onCreated: (path) => void navigate({ to: '/albums', search: { path: joinPath(path) } }),
                  }}
                />
              </section>
            )}
          </>
        }
        empty={node.children.length === 0 && <Text tone="secondary">{t('albums.emptyNode')}</Text>}
      />
      {own && (
        <ShareDialog
          albumId={own.id}
          name={node.name}
          hasSubAlbums={node.children.length > 0}
          open={sharing}
          onOpenChange={setSharing}
        />
      )}
      <RenameDialog
        key={`rename-${here}`}
        albums={albums}
        node={node}
        open={renaming}
        onOpenChange={setRenaming}
        onRenamed={(path) =>
          void navigate({
            to: '/albums',
            search: { path: joinPath(path) },
          })
        }
      />
    </>
  );
}

/** The album pages' own keys (`lib/shortcuts.ts`); a field, dialog or menu keeps its keys. */
function useAlbumKeys(actions: { newAlbum?: () => void; rename?: () => void; share?: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyIsTaken(event)) return;
      const action = matches(event, KEYS.newAlbum)
        ? actions.newAlbum
        : matches(event, KEYS.rename)
          ? actions.rename
          : matches(event, KEYS.share)
            ? actions.share
            : undefined;
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
}
