import type { Album, Person, SearchField, Tag, TimelineFilter } from '@obscura/immich-adapter';

/**
 * One search criterion, shown as a token in the search field. Words typed in the field go to the
 * natural-language search; every criterion narrows it (or replaces it when the field is empty).
 */
export type Criterion =
  | { kind: 'person'; id: string; label: string }
  | { kind: 'place'; field: 'city' | 'state' | 'country'; value: string }
  | { kind: 'camera'; field: 'make' | 'model' | 'lensModel'; value: string }
  | { kind: 'album'; ids: string[]; label: string }
  | { kind: 'tag'; id: string; label: string }
  | { kind: 'date'; after: string; before: string; label: string }
  | { kind: 'type'; value: 'image' | 'video' | 'motion' | 'favorite' }
  | { kind: 'text'; value: string }
  | { kind: 'file'; value: string };

/** What the library knows, to suggest from. Missing sources simply suggest nothing. */
export interface SuggestionSources {
  people?: Person[];
  albums?: Album[];
  tags?: Tag[];
  values?: Partial<Record<SearchField, string[]>>;
}

export type SuggestionGroup =
  'people' | 'places' | 'albums' | 'dates' | 'cameras' | 'tags' | 'types' | 'inPhotos';

export interface Suggestion {
  group: SuggestionGroup;
  criterion: Criterion;
}

/** Case- and accent-insensitive form ("sao" finds São Paulo). */
export const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Two criteria that fill the same slot: the new one replaces the old one. */
function sameSlot(a: Criterion, b: Criterion): boolean {
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'person':
      return a.id === (b as typeof a).id;
    case 'tag':
      return a.id === (b as typeof a).id;
    case 'album':
      return a.label === (b as typeof a).label;
    case 'place':
    case 'camera':
      return a.field === (b as typeof a).field;
    case 'type': {
      const other = (b as typeof a).value;
      // Photos and videos exclude each other; favourites and Live Photos stack.
      const media = (v: string) => v === 'image' || v === 'video';
      return a.value === other || (media(a.value) && media(other));
    }
    default:
      return true; // one date, one text, one file name
  }
}

/** Adds a criterion, replacing whatever held the same slot. */
export function addCriterion(list: Criterion[], next: Criterion): Criterion[] {
  return [...list.filter((c) => !sameSlot(c, next)), next];
}

export function hasCriterion(list: Criterion[], probe: Criterion): boolean {
  return list.some((c) => sameSlot(c, probe) && JSON.stringify(c) === JSON.stringify(probe));
}

/** Adds the criterion, or removes it when it is already there (filter chips, faces). */
export function toggleCriterion(list: Criterion[], probe: Criterion): Criterion[] {
  return hasCriterion(list, probe)
    ? list.filter((c) => JSON.stringify(c) !== JSON.stringify(probe))
    : addCriterion(list, probe);
}

export function toFilter(criteria: Criterion[], query: string): TimelineFilter {
  const filter: TimelineFilter = {};
  const people: string[] = [];
  const albums: string[] = [];
  const tags: string[] = [];
  for (const c of criteria) {
    switch (c.kind) {
      case 'person':
        people.push(c.id);
        break;
      case 'album':
        albums.push(...c.ids);
        break;
      case 'tag':
        tags.push(c.id);
        break;
      case 'place':
      case 'camera':
        filter[c.field] = c.value;
        break;
      case 'date':
        filter.takenAfter = c.after;
        filter.takenBefore = c.before;
        break;
      case 'type':
        if (c.value === 'favorite') filter.isFavorite = true;
        else if (c.value === 'motion') filter.isMotion = true;
        else filter.kind = c.value;
        break;
      case 'text':
        filter.text = c.value;
        break;
      case 'file':
        filter.fileName = c.value;
        break;
    }
  }
  if (people.length) filter.personIds = people;
  if (albums.length) filter.albumIds = [...new Set(albums)];
  if (tags.length) filter.tagIds = tags;
  if (query.trim()) filter.query = query.trim();
  return filter;
}

const MONTHS: Record<string, string[]> = {
  fr: [
    'janvier',
    'février',
    'mars',
    'avril',
    'mai',
    'juin',
    'juillet',
    'août',
    'septembre',
    'octobre',
    'novembre',
    'décembre',
  ],
  en: [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ],
};

const monthNames = (lang: string): string[] => MONTHS[lang] ?? MONTHS.fr ?? [];
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const localStart = (year: number, month: number) => new Date(year, month, 1).toISOString();

function yearCriterion(year: number): Criterion {
  return { kind: 'date', after: localStart(year, 0), before: localStart(year + 1, 0), label: String(year) };
}
function monthCriterion(year: number, month: number, lang: string): Criterion {
  const name = monthNames(lang)[month] ?? '';
  return {
    kind: 'date',
    after: localStart(year, month),
    before: localStart(year, month + 1),
    label: `${capitalise(name)} ${year}`,
  };
}

/**
 * Dates read from what is typed: "2019", "juin", "juin 2024". A month alone means its last three
 * occurrences (this year's first, if it has started).
 */
export function dateSuggestions(text: string, lang: string, today = new Date()): Criterion[] {
  const words = fold(text).split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 2) return [];
  const year = words.find((w) => /^(19|20)\d{2}$/.test(w));
  const rest = words.filter((w) => w !== year);
  if (rest.length === 0 && year)
    return Number(year) <= today.getFullYear() ? [yearCriterion(Number(year))] : [];
  const word = rest.length === 1 ? rest[0] : undefined;
  if (!word || word.length < 3) return [];
  const month = monthNames(lang)
    .map(fold)
    .findIndex((name) => name.startsWith(word));
  if (month < 0) return [];
  if (year) return [monthCriterion(Number(year), month, lang)];
  const latest = month <= today.getMonth() ? today.getFullYear() : today.getFullYear() - 1;
  return [0, 1, 2].map((back) => monthCriterion(latest - back, month, lang));
}

/** Words that name a kind of media, in French and English. */
const TYPE_WORDS: { value: Extract<Criterion, { kind: 'type' }>['value']; words: string[] }[] = [
  { value: 'image', words: ['photo', 'photos', 'image', 'images'] },
  { value: 'video', words: ['video', 'videos'] },
  { value: 'favorite', words: ['favori', 'favoris', 'favorite', 'favorites', 'favourite', 'favourites'] },
  { value: 'motion', words: ['live', 'live photo', 'live photos'] },
];

const PER_GROUP = 3;

/** Suggestions for the words in the field, every field Immich can search, best groups first. */
export function suggest(
  text: string,
  sources: SuggestionSources,
  lang: string,
  today = new Date(),
): Suggestion[] {
  const q = fold(text);
  if (q.length < 2) return [];
  const matches = (value: string) => fold(value).includes(q);
  // Whole-word or prefix matches first: "Pari" puts Paris before Saint-Paris.
  const rank = (value: string) => (fold(value).startsWith(q) ? 0 : 1);
  const best = <T>(items: T[], key: (item: T) => string) =>
    items
      .filter((item) => matches(key(item)))
      .sort((a, b) => rank(key(a)) - rank(key(b)))
      .slice(0, PER_GROUP);

  const out: Suggestion[] = [];
  const add = (group: SuggestionGroup, criteria: Criterion[]) =>
    out.push(...criteria.map((criterion) => ({ group, criterion })));

  add(
    'people',
    best(
      (sources.people ?? []).filter((p) => p.name),
      (p) => p.name,
    ).map((p) => ({
      kind: 'person' as const,
      id: p.id,
      label: p.name,
    })),
  );
  const places = (['city', 'state', 'country'] as const).flatMap((field) =>
    (sources.values?.[field] ?? []).map((value) => ({ kind: 'place' as const, field, value })),
  );
  add(
    'places',
    best(places, (p) => p.value),
  );
  add(
    'albums',
    best(sources.albums ?? [], (a) => a.name).map((a) => ({
      kind: 'album' as const,
      label: a.name,
      // A folder brings its sub-albums ("Voyages" → "Voyages/Japon/Tokyo").
      ids: (sources.albums ?? [])
        .filter((b) => b.name === a.name || b.name.startsWith(`${a.name}/`))
        .map((b) => b.id),
    })),
  );
  add('dates', dateSuggestions(text, lang, today));
  const cameras = (['make', 'model', 'lensModel'] as const).flatMap((field) =>
    (sources.values?.[field] ?? []).map((value) => ({ kind: 'camera' as const, field, value })),
  );
  add(
    'cameras',
    best(cameras, (c) => c.value),
  );
  add(
    'tags',
    best(sources.tags ?? [], (tag) => tag.name).map((tag) => ({
      kind: 'tag' as const,
      id: tag.id,
      label: tag.name,
    })),
  );
  add(
    'types',
    TYPE_WORDS.filter(({ words }) => words.some((w) => w.startsWith(q))).map(({ value }) => ({
      kind: 'type' as const,
      value,
    })),
  );
  // Always offered: the words as text inside the photos (OCR), or in the file name.
  add('inPhotos', [
    { kind: 'text', value: text.trim() },
    { kind: 'file', value: text.trim() },
  ]);
  return out;
}
