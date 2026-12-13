import type { SearchField } from '@obscura/immich-adapter';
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
  cx,
} from '@obscura/ui';
import { queryOptions, useQueries, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  Aperture,
  ArrowRight,
  Calendar,
  Camera,
  CirclePlay,
  FileText,
  Folder,
  Heart,
  Image,
  MapPin,
  ScanText,
  Search,
  Tag,
  Video,
  X,
} from 'lucide-react';
import { Suspense, lazy, useEffect, useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { albumsQuery } from '../albums/queries';
import { peopleQuery } from '../people/queries';
import {
  addCriterion,
  fold,
  hasCriterion,
  suggest,
  toFilter,
  toggleCriterion,
  type Criterion,
} from './criteria';
import { searchResultsQuery } from './queries';
import styles from './Search.module.css';
import { SearchResults } from './SearchResults';

const Viewer = lazy(() => import('../photos/viewer/Viewer'));
/** Typing settles for this long before the search runs. */
const TYPING_MS = 350;
const FIELDS: SearchField[] = ['city', 'state', 'country', 'make', 'model', 'lensModel'];
const valuesQuery = (field: SearchField) =>
  queryOptions({
    queryKey: ['search-values', field],
    queryFn: () => immich.listValues(field),
    staleTime: 5 * 60_000,
  });
const tagsQuery = queryOptions({
  queryKey: ['tags'],
  queryFn: () => immich.listTags(),
  staleTime: 5 * 60_000,
});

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
  const { t, i18n } = useTranslation();
  const people = useQuery(peopleQuery);
  const albums = useQuery(albumsQuery);
  const tags = useQuery(tagsQuery);
  const valueQueries = useQueries({ queries: FIELDS.map(valuesQuery) });
  const values = Object.fromEntries(FIELDS.map((f, i) => [f, valueQueries[i]?.data ?? []])) as Record<
    SearchField,
    string[]
  >;
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [active, setActive] = useState(-1);
  const [asset, setAsset] = useState<string | undefined>();
  const [placeOpen, setPlaceOpen] = useState(false);
  const [placeText, setPlaceText] = useState('');
  const listId = useId();

  // The words follow the field once typing settles.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), TYPING_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const suggestions = suggest(
    text,
    {
      ...(people.data ? { people: people.data } : {}),
      ...(albums.data ? { albums: albums.data } : {}),
      ...(tags.data ? { tags: tags.data } : {}),
      values,
    },
    i18n.language,
  ).filter((s) => !hasCriterion(criteria, s.criterion));
  const places = values.city.filter((c) => fold(c).includes(fold(placeText)));
  const filter = toFilter(criteria, query);
  const hasCriteria = Object.keys(filter).length > 0;
  const results = useQuery({ ...searchResultsQuery(filter), enabled: hasCriteria });

  const pick = (criterion: Criterion) => {
    setCriteria((list) => addCriterion(list, criterion));
    // The words became a criterion: they no longer search on their own.
    setText('');
    setQuery('');
    setActive(-1);
  };
  const toggle = (criterion: Criterion) => setCriteria((list) => toggleCriterion(list, criterion));
  const remove = (criterion: Criterion) => setCriteria((list) => list.filter((c) => c !== criterion));
  const on = (criterion: Criterion) => hasCriterion(criteria, criterion);
  // Types and the place live in the filter row under the field; everything else is a token in it.
  const inRow = (c: Criterion) => c.kind === 'type' || c.kind === 'place';
  const tokens = criteria.filter((c) => !inRow(c));
  const pickedAlbums = criteria.filter((c): c is Extract<Criterion, { kind: 'album' }> => c.kind === 'album');
  const album = pickedAlbums.length === 1 ? pickedAlbums[0] : undefined;
  const place = criteria.find((c): c is Extract<Criterion, { kind: 'place' }> => c.kind === 'place');

  const typeLabel = (value: Extract<Criterion, { kind: 'type' }>['value']) => t(`search.type.${value}`);
  const label = (c: Criterion): string => {
    switch (c.kind) {
      case 'place':
      case 'camera':
        return c.value;
      case 'type':
        return typeLabel(c.value);
      case 'text':
      case 'file':
        return `« ${c.value} »`;
      case 'album':
        // A path reads better with chevrons: "Voyages › Japon › Tokyo".
        return c.label.split('/').join(' › ');
      default:
        return c.label;
    }
  };
  const detail = (c: Criterion): string => {
    switch (c.kind) {
      case 'person':
        return t('search.kind.person');
      case 'place':
        return t(`search.kind.${c.field}`);
      case 'camera':
        return t(`search.kind.${c.field}`);
      case 'album':
        return t('search.kind.album');
      case 'tag':
        return t('search.kind.tag');
      case 'date':
        return t('search.kind.date');
      case 'type':
        return t('search.kind.type');
      case 'text':
        return t('search.kind.text');
      case 'file':
        return t('search.kind.file');
    }
  };
  const icon = (c: Criterion, size: 'sm' | 'md' = 'sm'): ReactNode => {
    switch (c.kind) {
      case 'person':
        return <Avatar name={c.label} src={immich.personThumbnailUrl(c.id)} size={size} />;
      case 'place':
        return <MapPin />;
      case 'camera':
        return c.field === 'lensModel' ? <Aperture /> : <Camera />;
      case 'album':
        return <Folder />;
      case 'tag':
        return <Tag />;
      case 'date':
        return <Calendar />;
      case 'type':
        return { image: <Image />, video: <Video />, favorite: <Heart />, motion: <CirclePlay /> }[c.value];
      case 'text':
        return <ScanText />;
      case 'file':
        return <FileText />;
    }
  };

  return (
    <>
      <div className={styles.fieldRow}>
        <Search className={styles.fieldIcon} aria-hidden />
        <div className={styles.tokens}>
          {tokens.map((c) => (
            <Chip key={JSON.stringify(c)} selected icon={icon(c)} className={styles.token}>
              {label(c)}
              <button
                type="button"
                className={styles.tokenRemove}
                aria-label={t('search.remove', { name: label(c) })}
                onClick={() => remove(c)}
              >
                <X aria-hidden />
              </button>
            </Chip>
          ))}
          <input
            type="search"
            role="combobox"
            className={styles.field}
            aria-label={t('search.placeholder')}
            aria-expanded={suggestions.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            {...(active >= 0 ? { 'aria-activedescendant': `${listId}-${active}` } : {})}
            placeholder={tokens.length ? '' : t('search.placeholder')}
            value={text}
            autoFocus
            onChange={(e) => {
              setText(e.target.value);
              setActive(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && suggestions.length) {
                e.preventDefault();
                setActive((i) => (i + 1) % suggestions.length);
              } else if (e.key === 'ArrowUp' && suggestions.length) {
                e.preventDefault();
                setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const chosen = suggestions[active];
                if (chosen) pick(chosen.criterion);
                else setQuery(text.trim());
              } else if (e.key === 'Backspace' && text === '' && tokens.length) {
                const last = tokens[tokens.length - 1];
                if (last) remove(last);
              }
            }}
          />
        </div>
        {/* One album picked: a way into it, not just its photos here. */}
        {album && (
          <Link
            to="/albums"
            search={{ path: album.label }}
            className={styles.openAlbum}
            aria-label={t('search.openAlbumNamed', { name: album.label })}
            onClick={onClose}
          >
            {t('search.openAlbum')}
            <ArrowRight aria-hidden />
          </Link>
        )}
        {/* "esc" with a keyboard, "Annuler" on a touch screen (as on iOS). */}
        <button type="button" className={styles.close} aria-label={t('search.close')} onClick={onClose}>
          <span className={styles.esc}>esc</span>
          <span className={styles.cancel}>{t('search.cancel')}</span>
        </button>
      </div>

      <div className={styles.body}>
        {suggestions.length > 0 && (
          <ul id={listId} role="listbox" className={styles.suggestions} aria-label={t('search.suggestions')}>
            {suggestions.map((s, index) => (
              <li
                key={JSON.stringify(s.criterion)}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={cx(styles.suggestion, index === active && styles.activeSuggestion)}
                // Keep the focus in the field.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => pick(s.criterion)}
              >
                <span className={styles.suggestionIcon}>{icon(s.criterion, 'sm')}</span>
                <span className={styles.suggestionLabel}>{label(s.criterion)}</span>
                <span className={styles.suggestionDetail}>{detail(s.criterion)}</span>
              </li>
            ))}
          </ul>
        )}

        <div className={styles.chips} role="group" aria-label={t('search.filters')}>
          {(['image', 'video', 'motion', 'favorite'] as const).map((value) => {
            const c: Criterion = { kind: 'type', value };
            return (
              <Chip key={value} icon={icon(c)} selected={on(c)} onClick={() => toggle(c)}>
                {typeLabel(value)}
              </Chip>
            );
          })}
          {place ? (
            <Chip
              icon={<MapPin />}
              selected
              aria-label={t('search.remove', { name: place.value })}
              onClick={() => remove(place)}
            >
              {place.value}
            </Chip>
          ) : (
            values.city.length > 0 && (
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
                    onEnter={() => {
                      const first = places[0];
                      if (first) {
                        pick({ kind: 'place', field: 'city', value: first });
                        setPlaceOpen(false);
                      }
                    }}
                  />
                  {places.map((c) => (
                    <MenuItem key={c} onSelect={() => pick({ kind: 'place', field: 'city', value: c })}>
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
              const c: Criterion = { kind: 'person', id: p.id, label: p.name || t('people.unnamed') };
              const selected = on(c);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    className={styles.person}
                    aria-pressed={selected}
                    aria-label={c.label}
                    onClick={() => toggle(c)}
                  >
                    <Avatar
                      name={p.name}
                      src={immich.personThumbnailUrl(p.id)}
                      size="lg"
                      selected={selected}
                    />
                    <span className={p.name ? styles.personName : `${styles.personName} ${styles.unnamed}`}>
                      {c.label}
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
