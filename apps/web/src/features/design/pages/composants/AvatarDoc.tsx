import { Avatar } from '@obscura/ui';
import t28 from '../../assets/thumb-28.jpg';
import t36 from '../../assets/thumb-36.jpg';
import { Demo, DocPage, DocSection, ImportLine, PropsTable, SpecList } from '../../doc/Doc';

export default function AvatarDoc() {
  return (
    <DocPage
      title="Avatar"
      lead="Le visage d’une personne détectée par Immich, en rond. Les initiales prennent le relais pendant le chargement ou sans photo."
      meta={<ImportLine names="Avatar" />}
    >
      <DocSection id="tailles" title="Tailles">
        <Demo
          code={`<Avatar name="Camille Martin" src={faceUrl} size="xl" />
<Avatar name="Camille Martin" src={faceUrl} size="lg" />
<Avatar name="Camille Martin" src={faceUrl} size="md" />
<Avatar name="Camille Martin" src={faceUrl} size="sm" />`}
        >
          <Avatar name="Camille Martin" src={t28} size="xl" />
          <Avatar name="Camille Martin" src={t28} size="lg" />
          <Avatar name="Camille Martin" src={t28} size="md" />
          <Avatar name="Camille Martin" src={t28} size="sm" />
        </Demo>
        <SpecList
          items={[
            { term: 'xl · 88 px', detail: 'En-tête de la page d’une personne.' },
            { term: 'lg · 56 px', detail: 'Rangée de personnes.' },
            { term: 'md · 32 px', detail: 'Listes, panneau d’infos.' },
            { term: 'sm · 20 px', detail: 'Dans une pastille.' },
          ]}
        />
      </DocSection>

      <DocSection
        id="secours"
        title="Sans photo"
        description="Initiales du premier et du dernier mot ; disque vide pour un visage sans nom."
      >
        <Demo
          code={`<Avatar name="Inès Moreau" size="lg" />
<Avatar name="" size="lg" />`}
        >
          <Avatar name="Inès Moreau" size="lg" />
          <Avatar name="Maman" size="lg" />
          <Avatar name="" size="lg" />
        </Demo>
      </DocSection>

      <DocSection
        id="selection"
        title="Sélection"
        description="Un anneau blanc détaché de 2 px, comme les autres sélections."
      >
        <Demo code={`<Avatar name="Léo" src={faceUrl} size="lg" selected />`}>
          <Avatar name="Léo" src={t36} size="lg" selected />
          <Avatar name="Camille" src={t28} size="lg" />
        </Demo>
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            {
              name: 'name',
              type: 'string',
              required: true,
              description: 'Texte alternatif et initiales. Vide pour un visage sans nom.',
            },
            {
              name: 'src',
              type: 'string',
              description: 'Miniature du visage (Immich /people/:id/thumbnail).',
            },
            {
              name: 'size',
              type: "'sm' | 'md' | 'lg' | 'xl'",
              default: "'md'",
              description: '20, 32, 56 ou 88 px.',
            },
            {
              name: 'selected',
              type: 'boolean',
              description: 'Anneau de sélection, par exemple filtre actif.',
            },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
