import { IconButton } from '@obscura/ui';
import { ChevronLeft, Heart, Info, Plus, Share, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Demo, DocPage, DocSection, ImportLine, PropsTable, SpecList } from '../../doc/Doc';

export default function IconButtonDoc() {
  const [favorite, setFavorite] = useState(true);
  return (
    <DocPage
      title="IconButton"
      lead="Une icône seule dans un cercle. Son nom est obligatoire : il sert aux lecteurs d’écran et s’affiche en info-bulle."
      meta={<ImportLine names="IconButton" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          code={`<IconButton label="Ajouter" icon={<Plus />} />
<IconButton label="Ajouter" icon={<Plus />} variant="filled" />
<IconButton label="Favori" icon={<Heart />} pressed={favorite} onClick={toggle} variant="filled" />`}
        >
          <IconButton label="Ajouter" icon={<Plus />} />
          <IconButton label="Ajouter" icon={<Plus />} variant="filled" />
          <IconButton
            label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            icon={<Heart fill={favorite ? 'currentColor' : 'none'} />}
            pressed={favorite}
            onClick={() => setFavorite((f) => !f)}
            variant="filled"
          />
          <IconButton label="Supprimer" icon={<Trash2 />} disabled />
        </Demo>
      </DocSection>

      <DocSection
        id="verre"
        title="Sur une photo"
        description="La variante glass, dans une barre d’outils de visionneuse."
      >
        <Demo
          background="photo"
          code={`<IconButton label="Retour" icon={<ChevronLeft />} variant="glass" />`}
        >
          <IconButton label="Retour" icon={<ChevronLeft />} variant="glass" />
          <IconButton label="Partager" icon={<Share />} variant="glass" />
          <IconButton label="Informations" icon={<Info />} variant="glass" size="lg" />
        </Demo>
      </DocSection>

      <DocSection id="tailles" title="Tailles">
        <SpecList
          items={[
            { term: 'sm · 28 px', detail: 'Dans une ligne de texte, un champ.' },
            { term: 'md · 36 px', detail: 'Barres d’outils. Par défaut.' },
            { term: 'lg · 44 px', detail: 'Cible tactile sur mobile.' },
          ]}
        />
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            {
              name: 'label',
              type: 'string',
              required: true,
              description: 'Nom accessible, affiché en info-bulle.',
            },
            { name: 'icon', type: 'ReactNode', required: true, description: 'Icône Lucide.' },
            {
              name: 'variant',
              type: "'plain' | 'filled' | 'glass'",
              default: "'plain'",
              description: 'Fond : aucun, gris ou verre.',
            },
            { name: 'size', type: "'sm' | 'md' | 'lg'", default: "'md'", description: '28, 36 ou 44 px.' },
            { name: 'pressed', type: 'boolean', description: 'Bascule (aria-pressed), par exemple favori.' },
            {
              name: 'tooltip',
              type: 'boolean',
              default: 'true',
              description: 'Désactiver dans un déclencheur de menu.',
            },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
