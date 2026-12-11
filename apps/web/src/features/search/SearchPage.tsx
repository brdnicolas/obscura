import type { AssetKind, TimelineFilter } from '@obscura/immich-adapter';
import { Avatar, Chip, Menu, MenuContent, MenuItem, MenuTrigger, SearchField, Text } from '@obscura/ui';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Heart, Image, MapPin, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { peopleQuery } from '../people/queries';
import { AccountButton } from '../auth/AccountButton';
import page from '../photos/PhotosPage.module.css';
import { SearchResults } from './SearchResults';
import styles from './Search.module.css';

export interface SearchParams {
  q?: string;
  /** Person ids, comma separated: photos showing all of them. */
  people?: string;
  city?: string;
  kind?: AssetKind;
  fav?: boolean;
}

const citiesQuery = queryOptions({
  queryKey: ['cities'],
  queryFn: () => immich.listCities(),
  staleTime: 5 * 60_000,
});

/** Typing settles for this long before the search runs. */
const TYPING_MS = 400;

/** `/search`: natural-language search (Immich CLIP) combined with people, place, type and favourites. */
export function SearchPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useSearch({ strict: false }) as SearchParams;
  const people = useQuery(peopleQuery);
  const cities = useQuery(citiesQuery);
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(params.q ?? '');

  const selected = params.people?.split(',').filter(Boolean) ?? [];
  const update = (patch: { [K in keyof SearchParams]?: SearchParams[K] | undefined }) =>
    void navigate({
      to: '/search',
      replace: true,
      search: (prev: SearchParams & { asset?: string }) => {
        const next = { ...prev, ...patch };
        return Object.fromEntries(
          Object.entries(next).filter(([, v]) => v !== undefined && v !== '' && v !== false),
        );
      },
    });

  // The query follows the field once typing settles.
  const committed = params.q ?? '';
  useEffect(() => {
    if (text.trim() === committed) return;
    const timer = setTimeout(() => update({ q: text.trim() || undefined }), TYPING_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, committed]);

  // ⌘K / Ctrl+K anywhere on this page puts the cursor back in the field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        field.current?.focus();
        field.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const togglePerson = (id: string) => {
    const next = selected.includes(id) ? selected.filter((p) => p !== id) : [...selected, id];
    update({ people: next.join(',') || undefined });
  };

  const hasCriteria = Boolean(params.q || selected.length || params.city || params.kind || params.fav);
  const filter: TimelineFilter = {
    ...(params.q ? { query: params.q } : {}),
    ...(selected.length ? { personIds: selected } : {}),
    ...(params.city ? { city: params.city } : {}),
    ...(params.kind ? { kind: params.kind } : {}),
    ...(params.fav ? { isFavorite: true } : {}),
  };

  const controls = (
    <div className={styles.controls}>
      <SearchField
        ref={field}
        label={t('search.placeholder')}
        shortcut="⌘K"
        className={styles.field}
        value={text}
        autoFocus
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') update({ q: text.trim() || undefined });
        }}
      />
      <div className={styles.chips} role="group" aria-label={t('search.filters')}>
        <Chip
          icon={<Image />}
          selected={params.kind === 'image'}
          onClick={() => update({ kind: params.kind === 'image' ? undefined : 'image' })}
        >
          {t('search.photos')}
        </Chip>
        <Chip
          icon={<Video />}
          selected={params.kind === 'video'}
          onClick={() => update({ kind: params.kind === 'video' ? undefined : 'video' })}
        >
          {t('search.videos')}
        </Chip>
        <Chip icon={<Heart />} selected={Boolean(params.fav)} onClick={() => update({ fav: !params.fav })}>
          {t('search.favorites')}
        </Chip>
        {params.city ? (
          <Chip icon={<MapPin />} selected onClick={() => update({ city: undefined })}>
            {params.city}
          </Chip>
        ) : (
          (cities.data?.length ?? 0) > 0 && (
            <Menu>
              <MenuTrigger asChild>
                <Chip icon={<MapPin />} onClick={() => undefined}>
                  {t('search.place')}
                </Chip>
              </MenuTrigger>
              <MenuContent>
                {cities.data?.map((city) => (
                  <MenuItem key={city} onSelect={() => update({ city })}>
                    {city}
                  </MenuItem>
                ))}
              </MenuContent>
            </Menu>
          )
        )}
      </div>
      {(people.data?.length ?? 0) > 0 && (
        <ul className={styles.people} aria-label={t('search.people')}>
          {people.data?.map((p) => {
            const on = selected.includes(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={styles.person}
                  aria-pressed={on}
                  aria-label={p.name || t('people.unnamed')}
                  onClick={() => togglePerson(p.id)}
                >
                  <Avatar name={p.name} src={immich.personThumbnailUrl(p.id)} size="lg" selected={on} />
                  <span className={p.name ? styles.personName : `${styles.personName} ${styles.unnamed}`}>
                    {p.name || t('people.unnamed')}
                  </span>
                </button>
              </li>
            );
          })}
          <li>
            <Link to="/people" search={{}} className={styles.allPeople}>
              {t('search.allPeople')}
            </Link>
          </li>
        </ul>
      )}
    </div>
  );

  return (
    <section className={page.page}>
      <header className={page.top}>
        <div className={page.heading}>
          <Text variant="largeTitle" as="h1" className={page.title}>
            {t('search.title')}
          </Text>
        </div>
        <div className={page.actions}>
          <AccountButton />
        </div>
      </header>
      {controls}
      {hasCriteria ? (
        <SearchResults filter={filter} />
      ) : (
        <Text tone="secondary" className={styles.hint}>
          {t('search.hint')}
        </Text>
      )}
    </section>
  );
}
