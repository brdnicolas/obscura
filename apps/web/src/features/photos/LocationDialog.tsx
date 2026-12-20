import type { Place } from '@obscura/immich-adapter';
import { Button, Dialog, DialogClose, DialogContent, SearchField } from '@obscura/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Check, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import styles from '../albums/AddToAlbumDialog.module.css';
import { ranked } from './places';
import { useSetLocation } from './queries';

/** Waits for typing to pause before asking Immich. */
function useSettled(value: string, ms = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** Places photos in a town found by name (Immich's gazetteer); Immich names the place itself. */
export function LocationDialog({
  ids,
  onClose,
  onDone,
}: {
  ids: string[];
  onClose: () => void;
  onDone?: () => void;
}) {
  const { t } = useTranslation();
  const setLocation = useSetLocation();
  const [query, setQuery] = useState('');
  const name = useSettled(query.trim());
  const places = useQuery({
    queryKey: ['places', name],
    queryFn: () => immich.searchPlaces(name),
    enabled: name.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
  const [chosen, setChosen] = useState<Place | null>(null);
  const list = name ? ranked(places.data ?? [], name) : [];

  const save = async (place: Place) => {
    await setLocation.mutateAsync({ ids, at: { latitude: place.latitude, longitude: place.longitude } });
    onDone?.();
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !setLocation.isPending && onClose()}>
      <DialogContent
        size="lg"
        title={t('location.title', { count: ids.length })}
        actions={
          <>
            <DialogClose asChild>
              <Button variant="secondary">{t('selection.cancel')}</Button>
            </DialogClose>
            <Button
              variant="primary"
              disabled={!chosen || setLocation.isPending}
              onClick={() => chosen && void save(chosen)}
            >
              {t('location.confirm')}
            </Button>
          </>
        }
      >
        <SearchField
          label={t('location.search')}
          placeholder={t('location.placeholder')}
          value={query}
          autoFocus
          onChange={(e) => {
            setQuery(e.target.value);
            setChosen(null);
          }}
          className={styles.search}
        />
        {name && places.isSuccess && list.length === 0 && (
          <p className={styles.empty}>{t('location.none')}</p>
        )}
        <ul className={styles.list} role="listbox" aria-label={t('location.results')}>
          {list.map((place) => {
            const on = chosen === place;
            return (
              <li key={`${place.name}:${place.latitude}:${place.longitude}`} role="option" aria-selected={on}>
                <button
                  type="button"
                  className={on ? `${styles.row} ${styles.chosen}` : styles.row}
                  onClick={() => setChosen(place)}
                  onDoubleClick={() => void save(place)}
                >
                  <span className={styles.cover}>
                    <MapPin aria-hidden />
                  </span>
                  <span className={styles.text}>
                    <span className={styles.name}>{place.name}</span>
                    {place.area && <span className={styles.meta}>{place.area}</span>}
                  </span>
                  {on && <Check aria-hidden className={styles.check} />}
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
