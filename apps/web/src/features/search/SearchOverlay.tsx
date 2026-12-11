import type { AssetKind, TimelineFilter } from '@obscura/immich-adapter';
import {
  Avatar,
  Chip,
  Dialog,
  DialogPalette,
  Menu,
  MenuContent,
  MenuItem,
  MenuNote,
  MenuSearch,
  MenuTrigger,
  Text,
} from '@obscura/ui';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Heart, Image, MapPin, Search, Video } from 'lucide-react';
import { Suspense, lazy, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { peopleQuery } from '../people/queries';
import { searchResultsQuery } from './queries';
import styles from './Search.module.css';
import { SearchResults } from './SearchResults';

const Viewer = lazy(() => import('../photos/viewer/Viewer'));
const citiesQuery = queryOptions({
  queryKey: ['cities'],
  queryFn: () => immich.listCities(),
  staleTime: 5 * 60_000,
});
/** Typing settles for this long before the search runs. */
const TYPING_MS = 350;
/** Case- and accent-insensitive form, to filter places as they are typed ("sao" finds São Paulo). */
const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

interface SearchOverlayProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * ⌘K search, in liquid glass over whatever screen is open: natural-language search (Immich CLIP)
 * combined with people, place, type and favourites. A result opens the viewer above it; closing the
 * viewer comes back to the results.
 */
export function SearchOverlay({ open, onOpenChange }: SearchOverlayProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <DialogPalette title={t('search.title')} className={styles.palette}>
          <SearchPanel onClose={() => onOpenChange(false)} />
        </DialogPalette>
      )}
    </Dialog>
  );
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const people = useQuery(peopleQuery);
  const cities = useQuery(citiesQuery);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [city, setCity] = useState<string | undefined>();
  const [kind, setKind] = useState<AssetKind | undefined>();
  const [favorites, setFavorites] = useState(false);
  const [asset, setAsset] = useState<string | undefined>();
  const [placeOpen, setPlaceOpen] = useState(false);
  const [placeText, setPlaceText] = useState('');
  const places = (cities.data ?? []).filter((c) => fold(c).includes(fold(placeText.trim())));
  const pickPlace = (place: string) => {
    setCity(place);
    setPlaceOpen(false);
  };

  // The query follows the field once typing settles.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), TYPING_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const hasCriteria = Boolean(query || selected.length || city || kind || favorites);
  const filter: TimelineFilter = {
    ...(query ? { query } : {}),
    ...(selected.length ? { personIds: selected } : {}),
    ...(city ? { city } : {}),
    ...(kind ? { kind } : {}),
    ...(favorites ? { isFavorite: true } : {}),
  };
  const results = useQuery({ ...searchResultsQuery(filter), enabled: hasCriteria });
  const togglePerson = (id: string) =>
    setSelected((current) => (current.includes(id) ? current.filter((p) => p !== id) : [...current, id]));

  return (
    <>
      <div className={styles.fieldRow}>
        <Search className={styles.fieldIcon} aria-hidden />
        <input
          type="search"
          className={styles.field}
          aria-label={t('search.placeholder')}
          placeholder={t('search.placeholder')}
          value={text}
          autoFocus
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') setQuery(text.trim());
          }}
        />
        {/* "esc" with a keyboard, "Annuler" on a touch screen (as on iOS). */}
        <button type="button" className={styles.close} aria-label={t('search.close')} onClick={onClose}>
          <span className={styles.esc}>esc</span>
          <span className={styles.cancel}>{t('search.cancel')}</span>
        </button>
      </div>

      <div className={styles.body}>
        <div className={styles.chips} role="group" aria-label={t('search.filters')}>
          <Chip
            icon={<Image />}
            selected={kind === 'image'}
            onClick={() => setKind(kind === 'image' ? undefined : 'image')}
          >
            {t('search.photos')}
          </Chip>
          <Chip
            icon={<Video />}
            selected={kind === 'video'}
            onClick={() => setKind(kind === 'video' ? undefined : 'video')}
          >
            {t('search.videos')}
          </Chip>
          <Chip icon={<Heart />} selected={favorites} onClick={() => setFavorites(!favorites)}>
            {t('search.favorites')}
          </Chip>
          {city ? (
            <Chip icon={<MapPin />} selected onClick={() => setCity(undefined)}>
              {city}
            </Chip>
          ) : (
            (cities.data?.length ?? 0) > 0 && (
              <Menu
                open={placeOpen}
                onOpenChange={(open) => {
                  setPlaceOpen(open);
                  if (open) setPlaceText('');
                }}
              >
                <MenuTrigger asChild>
                  <Chip icon={<MapPin />} onClick={() => undefined}>
                    {t('search.place')}
                  </Chip>
                </MenuTrigger>
                <MenuContent align="start">
                  <MenuSearch
                    label={t('search.findPlace')}
                    value={placeText}
                    onChange={setPlaceText}
                    onEnter={() => places[0] && pickPlace(places[0])}
                  />
                  {places.map((c) => (
                    <MenuItem key={c} onSelect={() => pickPlace(c)}>
                      {c}
                    </MenuItem>
                  ))}
                  {places.length === 0 && <MenuNote>{t('search.noPlace')}</MenuNote>}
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
              <Link to="/people" search={{}} className={styles.allPeople} onClick={onClose}>
                {t('search.allPeople')}
              </Link>
            </li>
          </ul>
        )}

        {hasCriteria ? (
          <SearchResults filter={filter} onOpen={setAsset} />
        ) : (
          <Text tone="secondary" variant="callout" className={styles.hint}>
            {t('search.hint')}
          </Text>
        )}
      </div>

      {asset && results.data && (
        <Suspense fallback={null}>
          <Viewer
            assetId={asset}
            sequence={results.data}
            filter={filter}
            onClose={() => setAsset(undefined)}
            onNavigate={setAsset}
          />
        </Suspense>
      )}
    </>
  );
}
