import { Avatar, Button, Text } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { PageMenu } from '../../app/PageMenu';
import { PhotoLibrary } from '../photos/PhotoLibrary';
import { HeaderSearch } from '../search/HeaderSearch';
import page from '../photos/PhotosPage.module.css';
import { GridSkeleton } from '../photos/GridSkeleton';
import styles from './People.module.css';
import { PeopleGrid } from './PeopleGrid';
import { PersonName } from './PersonName';
import { peopleQuery } from './queries';

/** `/people`: every recognised face; `?id=<person>` that person's photos. */
export function PeoplePage() {
  const { t } = useTranslation();
  const { id } = useSearch({ strict: false }) as { id?: string };
  const people = useQuery(peopleQuery);
  const [selection, setSelection] = useState<ReadonlySet<string> | null>(null);

  if (people.isError) return <Text tone="danger">{t('people.failed')}</Text>;
  // A person's page while the list loads: their photos are coming, not a list of faces.
  if (id && people.isPending)
    return (
      <section className={page.page}>
        <GridSkeleton
          label={t('people.loading')}
          className={page.skeletonGrid}
          tileClassName={page.skeletonTile}
          count={32}
        />
      </section>
    );

  const person = id && people.data ? people.data.find((p) => p.id === id) : undefined;
  if (person)
    return (
      <PhotoLibrary
        key={person.id}
        filter={{ personId: person.id }}
        eyebrow={
          <Link to="/people" search={{}} className={styles.back}>
            {t('people.title')}
          </Link>
        }
        title={
          <span className={styles.personTitle}>
            <Avatar name={person.name} src={immich.personThumbnailUrl(person.id)} size="lg" />
            <PersonName person={person} />
          </span>
        }
      />
    );

  return (
    <section className={page.page}>
      <header className={page.top}>
        <div className={page.heading}>
          <Text variant="largeTitle" as="h1" className={page.title}>
            {t('people.title')}
          </Text>
        </div>
        <HeaderSearch />
        <div className={page.actions}>
          <PageMenu />
          {people.data && people.data.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              {...(selection ? {} : { 'aria-label': t('photos.select') })}
              onClick={() => setSelection(selection ? null : new Set())}
            >
              {selection ? t('photos.done') : t('photos.selectShort')}
            </Button>
          )}
        </div>
      </header>
      {people.isPending ? (
        <GridSkeleton
          label={t('people.loading')}
          className={styles.grid}
          tileClassName={styles.avatarSkeleton}
          caption={styles.nameSkeleton}
          circle
          count={12}
        />
      ) : people.data.length === 0 ? (
        <Text tone="secondary" className={styles.empty}>
          {t('people.empty')}
        </Text>
      ) : (
        <PeopleGrid people={people.data} selection={selection} onSelectionChange={setSelection} />
      )}
    </section>
  );
}
