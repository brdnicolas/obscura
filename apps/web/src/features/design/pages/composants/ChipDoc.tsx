import { Avatar, Chip } from '@obscura/ui';
import { Calendar, Folder, Heart, MapPin, User } from 'lucide-react';
import { useState } from 'react';
import t28 from '../../assets/thumb-28.jpg';
import { Demo, DocPage, DocSection, DoDont, ImportLine, PropsTable, SpecList } from '../../doc/Doc';

export default function ChipDoc() {
  const [filters, setFilters] = useState<Set<string>>(new Set(['Japon']));
  const toggle = (name: string) =>
    setFilters((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  return (
    <DocPage
      title="Chip"
      lead="Une pastille neutre de 26 px : grise au repos, blanche quand elle est sélectionnée. Pour les filtres et les étiquettes, sans couleur par catégorie."
      meta={<ImportLine names="Chip" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          code={`<Chip icon={<MapPin />}>Kyoto</Chip>
<Chip icon={<Heart />} selected>Favori</Chip>
<Chip>Vidéo</Chip>`}
        >
          <Chip icon={<MapPin />}>Kyoto</Chip>
          <Chip icon={<User />}>Camille</Chip>
          <Chip icon={<Folder />}>Famille</Chip>
          <Chip icon={<Calendar />}>Il y a 3 ans</Chip>
          <Chip icon={<Heart />} selected>
            Favori
          </Chip>
          <Chip>Vidéo</Chip>
        </Demo>
      </DocSection>

      <DocSection
        id="filtres"
        title="Filtres"
        description="Avec onClick, la pastille devient un bouton bascule (aria-pressed). Cliquez pour essayer."
      >
        <Demo code={`<Chip icon={<MapPin />} selected={on} onClick={toggle}>Japon</Chip>`}>
          {['Japon', 'Vidéos', 'Favoris'].map((name) => (
            <Chip
              key={name}
              icon={name === 'Japon' ? <MapPin /> : name === 'Favoris' ? <Heart /> : undefined}
              selected={filters.has(name)}
              onClick={() => toggle(name)}
            >
              {name}
            </Chip>
          ))}
        </Demo>
      </DocSection>

      <DocSection
        id="avatar"
        title="Avec un avatar"
        description="Un avatar de 20 px dans une pastille de 26 px : 3 px tout autour, concentrique."
      >
        <Demo code={`<Chip icon={<Avatar name="Camille Martin" src={src} size="sm" />}>Camille</Chip>`}>
          <Chip icon={<Avatar name="Camille Martin" src={t28} size="sm" />}>Camille</Chip>
          <Chip icon={<Avatar name="Léo Bernard" size="sm" />}>Léo</Chip>
        </Demo>
      </DocSection>

      <DocSection id="anatomie" title="Anatomie">
        <SpecList
          items={[
            { term: 'Hauteur', detail: '26 px, texte 13 px semi-gras.' },
            {
              term: 'Marges',
              detail:
                '12 px de chaque côté (≈ le rayon de 13 px) ; 9 px à gauche devant une icône, 3 px devant un avatar.',
            },
            { term: 'Icône', detail: '13 px, en gris ; noire quand la pastille est sélectionnée.' },
          ]}
        />
      </DocSection>

      <DocSection id="usage" title="Usage">
        <DoDont
          do={{
            preview: (
              <>
                <Chip icon={<MapPin />} selected>
                  Japon
                </Chip>
                <Chip>Vidéos</Chip>
              </>
            ),
            caption: 'La sélection se lit au blanc, pas à la couleur.',
          }}
          dont={{
            preview: (
              <>
                <Chip icon={<MapPin />} style={{ background: 'rgb(48 209 88 / 0.15)', color: '#30d158' }}>
                  Japon
                </Chip>
                <Chip style={{ background: 'rgb(255 159 10 / 0.15)', color: '#ff9f0a' }}>Vidéos</Chip>
              </>
            ),
            caption: 'Une couleur par type de métadonnée.',
          }}
        />
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            { name: 'icon', type: 'ReactNode', description: 'Icône ou Avatar sm en tête.' },
            { name: 'selected', type: 'boolean', description: 'Sélectionnée : fond blanc, texte noir.' },
            { name: 'onClick', type: '() => void', description: 'Fait de la pastille un bouton bascule.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
