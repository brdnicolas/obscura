/**
 * /design — documentation site of the design system: cover, foundations, components, patterns.
 * Open in development, owner-only in production. Internal tooling: French only, outside i18n.
 */
import { Dialog, DialogContent, IconButton, Spinner } from '@obscura/ui';
import { shortcutLabel } from '../../lib/platform';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { Menu as MenuIcon, Search } from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { DOCS, type DocEntry, docsIn, SECTIONS, searchDocs } from './registry';
import styles from './DesignLayout.module.css';

function Brand() {
  return (
    <Link to="/design" className={styles.brand}>
      {/* A camera obscura: a dark box with a pinhole. */}
      <span className={styles.mark} aria-hidden>
        <span />
      </span>
      <span className={styles.brandText}>
        <span className={styles.brandName}>Obscura</span>
        <span className={styles.brandSub}>Design system</span>
      </span>
    </Link>
  );
}

function SearchButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className={styles.searchButton} onClick={onClick}>
      <Search aria-hidden />
      <span>Rechercher</span>
      <kbd>{shortcutLabel('K')}</kbd>
    </button>
  );
}

function DocNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className={styles.nav} aria-label="Documentation">
      <Link
        to="/design"
        activeOptions={{ exact: true }}
        className={styles.navItem}
        activeProps={{ className: styles.navActive, 'aria-current': 'page' }}
        onClick={onNavigate}
      >
        Vue d’ensemble
      </Link>
      {SECTIONS.map((section) => (
        <div key={section.id} className={styles.navGroup}>
          <span className={styles.navGroupTitle}>{section.title}</span>
          {docsIn(section.id).map((entry) => (
            <Link
              key={entry.slug}
              to="/design/$section/$slug"
              params={{ section: entry.section, slug: entry.slug }}
              className={styles.navItem}
              activeProps={{ className: styles.navActive, 'aria-current': 'page' }}
              onClick={onNavigate}
            >
              {entry.title}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

function SearchPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const results = searchDocs(query);
  const listRef = useRef<HTMLUListElement>(null);

  const go = (entry: DocEntry | undefined) => {
    if (!entry) return;
    onOpenChange(false);
    setQuery('');
    void navigate({ to: '/design/$section/$slug', params: { section: entry.section, slug: entry.slug } });
  };

  const section = (entry: DocEntry) => SECTIONS.find((s) => s.id === entry.section)?.title;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setQuery('');
      }}
    >
      <DialogContent title="Rechercher dans le design system" size="lg">
        <div className={styles.palette}>
          <label className={styles.paletteField}>
            <Search aria-hidden />
            <input
              autoFocus
              value={query}
              placeholder="Couleurs, bouton, verre…"
              aria-label="Rechercher une page"
              aria-controls="design-search-results"
              aria-activedescendant={results[active] ? `result-${results[active].slug}` : undefined}
              role="combobox"
              aria-expanded
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  setActive((i) => Math.min(results.length - 1, i + 1));
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault();
                  setActive((i) => Math.max(0, i - 1));
                } else if (event.key === 'Enter') {
                  event.preventDefault();
                  go(results[active]);
                }
              }}
            />
          </label>
          <ul id="design-search-results" role="listbox" className={styles.results} ref={listRef}>
            {results.length === 0 && <li className={styles.empty}>Aucune page ne correspond.</li>}
            {results.map((entry, index) => (
              <li
                key={`${entry.section}-${entry.slug}`}
                id={`result-${entry.slug}`}
                role="option"
                aria-selected={index === active}
                className={styles.result}
                onMouseEnter={() => setActive(index)}
                onClick={() => go(entry)}
              >
                <span className={styles.resultTitle}>{entry.title}</span>
                <span className={styles.resultSummary}>{entry.summary}</span>
                <span className={styles.resultSection}>{section(entry)}</span>
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DesignLayout() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Each page starts at the top.
  useEffect(() => {
    window.scrollTo?.({ top: 0 });
  }, [pathname]);

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar}>
        <Brand />
        <SearchButton onClick={() => setSearchOpen(true)} />
        <DocNav />
        <p className={styles.sidebarFooter}>{DOCS.length} pages · tokens et composants de packages/ui</p>
      </aside>

      <header className={styles.mobileHeader}>
        <Brand />
        <div className={styles.mobileActions}>
          <IconButton label="Rechercher" icon={<Search />} onClick={() => setSearchOpen(true)} />
          <IconButton label="Sommaire" icon={<MenuIcon />} onClick={() => setNavOpen(true)} />
        </div>
      </header>

      <main className={styles.main}>
        <Suspense
          fallback={
            <div className={styles.loading}>
              <Spinner label="Chargement de la page" />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      <SearchPalette open={searchOpen} onOpenChange={setSearchOpen} />
      <Dialog open={navOpen} onOpenChange={setNavOpen}>
        <DialogContent title="Sommaire">
          <DocNav onNavigate={() => setNavOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
