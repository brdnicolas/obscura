import type { Person } from '@obscura/immich-adapter';
import { Avatar, Spinner, Text } from '@obscura/ui';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { immich } from '../../lib/immich';
import { AccountButton } from '../auth/AccountButton';
import { SearchButton } from '../search/SearchButton';
import { PhotoLibrary } from '../photos/PhotoLibrary';
import page from '../photos/PhotosPage.module.css';
import styles from './People.module.css';
import { PersonName } from './PersonName';
import { peopleQuery } from './queries';

/** `/people`: every recognised face; `?id=<person>` that person's photos. */
export function PeoplePage() {
  const { t } = useTranslation();
  const { id } = useSearch({ strict: false }) as { id?: string };
  const people = useQuery(peopleQuery);

  if (people.isPending)
    return (
      <div className={styles.loading}>
        <Spinner label={t('people.loading')} />
      </div>
    );
  if (people.isError) return <Text tone="danger">{t('people.failed')}</Text>;

  const person = id ? people.data.find((p) => p.id === id) : undefined;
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
        <div className={page.actions}>
          <SearchButton />
          <AccountButton />
        </div>
      </header>
      {people.data.length === 0 ? (
        <Text tone="secondary" className={styles.empty}>
          {t('people.empty')}
        </Text>
      ) : (
        <PeopleGrid people={people.data} />
      )}
    </section>
  );
}

function PeopleGrid({ people }: { people: Person[] }) {
  const { t } = useTranslation();
  return (
    <ul className={styles.grid} aria-label={t('people.title')}>
      {people.map((p) => (
        <li key={p.id}>
          <Link to="/people" search={{ id: p.id }} className={styles.person}>
            <Avatar
              name={p.name}
              src={immich.personThumbnailUrl(p.id)}
              size="xl"
              className={styles.avatar ?? ''}
            />
            <span className={p.name ? styles.name : `${styles.name} ${styles.unnamed}`}>
              {p.name || t('people.unnamed')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
