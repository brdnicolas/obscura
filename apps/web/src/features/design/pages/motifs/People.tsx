import { Avatar, Chip, Text } from '@obscura/ui';
import { MapPin, X } from 'lucide-react';
import { useState } from 'react';
import t28 from '../../assets/thumb-28.jpg';
import t36 from '../../assets/thumb-36.jpg';
import t39 from '../../assets/thumb-39.jpg';
import { DocPage, DocSection, SpecList } from '../../doc/Doc';
import m from './motifs.module.css';

const PEOPLE: { name: string; src?: string }[] = [
  { name: 'Camille', src: t28 },
  { name: 'Léo', src: t36 },
  { name: 'Inès Moreau' },
  { name: 'Hugo', src: t39 },
  { name: 'Maman' },
  { name: '' },
];

export default function People() {
  const [people, setPeople] = useState<Set<string>>(new Set(['Camille']));
  const toggle = (name: string) =>
    setPeople((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  const active = PEOPLE.filter((p) => people.has(p.name));
  return (
    <DocPage
      title="Personnes"
      lead="Les visages reconnus par Immich deviennent un filtre : une rangée d’avatars, des pastilles pour les filtres actifs. Prévu au jalon 5."
    >
      <DocSection
        id="rangee"
        title="Rangée de personnes"
        description="Cliquez pour ajouter ou retirer une personne du filtre."
      >
        <div className={m.peopleStage}>
          <div className={m.people} role="group" aria-label="Filtrer par personne">
            {PEOPLE.map((person) => {
              const on = people.has(person.name);
              return (
                <button
                  key={person.name || 'sans-nom'}
                  type="button"
                  aria-pressed={on}
                  className={m.person}
                  onClick={() => toggle(person.name)}
                >
                  <Avatar name={person.name} src={person.src} size="lg" selected={on} />
                  <Text variant="caption" tone={on ? 'primary' : 'secondary'}>
                    {person.name || 'Sans nom'}
                  </Text>
                </button>
              );
            })}
          </div>
          <div className={m.filters}>
            <Text variant="caption" tone="tertiary">
              Filtres
            </Text>
            {active.map((person) => (
              <Chip
                key={person.name}
                icon={<Avatar name={person.name} src={person.src} size="sm" />}
                selected
                onClick={() => toggle(person.name)}
              >
                {person.name || 'Sans nom'} <X className={m.chipClose} aria-hidden />
              </Chip>
            ))}
            <Chip icon={<MapPin />}>Japon</Chip>
          </div>
        </div>
      </DocSection>

      <DocSection id="regles" title="Règles">
        <SpecList
          items={[
            { term: 'Source', detail: 'GET /people et /people/:id/thumbnail (Immich v3.4.2), via le BFF.' },
            {
              term: 'Filtre',
              detail: 'Plusieurs personnes = photos où elles apparaissent ensemble (personIds).',
            },
            { term: 'Sans nom', detail: 'Disque vide ; nommer un visage depuis la page de la personne.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
