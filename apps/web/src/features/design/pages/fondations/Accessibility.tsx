import { Button, Chip, IconButton, SegmentedControl, Switch, TextField } from '@obscura/ui';
import { Heart, MapPin } from 'lucide-react';
import { useState } from 'react';
import { Demo, DocPage, DocSection, Kbd, Note, SpecList } from '../../doc/Doc';
import s from '../pages.module.css';

export default function Accessibility() {
  const [force, setForce] = useState(true);
  const [view, setView] = useState('jours');
  return (
    <DocPage
      title="Accessibilité"
      lead="Tout se fait au clavier, le focus se voit toujours, les contrastes passent WCAG AA et les animations s’effacent si on le demande."
    >
      <DocSection
        id="focus"
        title="Focus visible"
        description="Un contour blanc de 2 px, décalé de 2 px. C’est un outline, pas une ombre : aucune ombre de composant ne peut le cacher."
      >
        <Switch label="Afficher le focus sur tous les contrôles" checked={force} onCheckedChange={setForce} />
        <Demo className={force ? s.forceFocus : undefined}>
          <Button variant="primary">Importer</Button>
          <IconButton label="Favori" icon={<Heart />} variant="filled" />
          <Chip icon={<MapPin />} onClick={() => undefined}>
            Japon
          </Chip>
          <SegmentedControl
            label="Regrouper par"
            value={view}
            onValueChange={setView}
            segments={[
              { value: 'jours', label: 'Jours' },
              { value: 'mois', label: 'Mois' },
            ]}
          />
          <TextField label="Nom" hideLabel placeholder="Nom de l’album" />
        </Demo>
      </DocSection>

      <DocSection id="clavier" title="Clavier">
        <SpecList
          items={[
            {
              term: (
                <>
                  <Kbd>Tab</Kbd> <Kbd>⇧ Tab</Kbd>
                </>
              ),
              detail: 'Passe d’un contrôle à l’autre, dans l’ordre de lecture.',
            },
            {
              term: (
                <>
                  <Kbd>Espace</Kbd> <Kbd>Entrée</Kbd>
                </>
              ),
              detail: 'Active un bouton, une pastille, un interrupteur.',
            },
            {
              term: (
                <>
                  <Kbd>←</Kbd> <Kbd>→</Kbd>
                </>
              ),
              detail: 'Change de segment dans un sélecteur ; parcourt un menu.',
            },
            {
              term: <Kbd>Échap</Kbd>,
              detail: 'Ferme une fenêtre ou un menu et rend le focus à son déclencheur.',
            },
            { term: <Kbd>⌘K</Kbd>, detail: 'Ouvre la recherche.' },
          ]}
        />
      </DocSection>

      <DocSection id="regles" title="Règles">
        <SpecList
          items={[
            {
              term: 'Contrastes',
              detail: 'Texte ≥ 4,5:1, contrôles ≥ 3:1. Vérifiés par un test unitaire sur tokens.css.',
            },
            { term: 'Noms', detail: 'Tout bouton icône a un label, affiché aussi en info-bulle.' },
            {
              term: 'Images',
              detail: 'Les miniatures ont un texte alternatif généré : « Photo, 3 avril 2024, Tokyo ».',
            },
            { term: 'Mouvement', detail: 'prefers-reduced-motion ramène toutes les durées à 0.' },
            { term: 'Cibles', detail: '30 px de haut au minimum, 44 px sur mobile pour la navigation.' },
          ]}
        />
        <Note>
          Les composants s’appuient sur Radix : rôles ARIA, piège du focus et retour du focus sont gérés.
        </Note>
      </DocSection>
    </DocPage>
  );
}
