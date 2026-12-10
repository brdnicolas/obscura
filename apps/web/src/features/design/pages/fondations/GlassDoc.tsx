import { Glass, Text, type GlassLevel } from '@obscura/ui';
import { Demo, DocPage, DocSection, DoDont, SpecList } from '../../doc/Doc';
import s from '../pages.module.css';

const LEVELS: { level: GlassLevel; title: string; use: string }[] = [
  { level: 'thin', title: 'Fin', use: 'Petits contrôles posés sur une photo.' },
  { level: 'regular', title: 'Normal', use: 'Barres d’outils, barre d’onglets, recherche.' },
  { level: 'thick', title: 'Épais', use: 'Panneaux de texte : infos, menus.' },
];

export default function GlassDoc() {
  return (
    <DocPage
      title="Verre"
      lead="Un matériau translucide et flouté, inspiré de Liquid Glass. Il ne sert qu’à une chose : faire flotter des commandes au-dessus des photos."
    >
      <DocSection
        id="epaisseurs"
        title="Trois épaisseurs"
        description="Plus le contenu est dense, plus le verre est épais, pour que le texte reste lisible sur n’importe quelle image."
      >
        <Demo
          background="photo"
          minHeight={320}
          code={`<Glass level="thin" radius="panel">…</Glass>
<Glass level="regular" radius="panel">…</Glass>
<Glass level="thick" radius="panel">…</Glass>`}
        >
          {LEVELS.map(({ level, title, use }) => (
            <Glass key={level} level={level} radius="panel" className={s.glassSample}>
              <Text variant="headline">{title}</Text>
              <Text variant="callout" tone="secondary">
                {use}
              </Text>
              <code>--glass-{level}-*</code>
            </Glass>
          ))}
        </Demo>
      </DocSection>

      <DocSection id="anatomie" title="Anatomie">
        <SpecList
          items={[
            { term: 'Teinte', detail: 'Un gris sombre à 38 – 72 % d’opacité selon l’épaisseur.' },
            {
              term: 'Flou',
              detail: '16, 28 ou 44 px, avec une saturation de 180 % qui garde la couleur de la photo.',
            },
            { term: 'Liseré', detail: 'Un reflet de 1 px, plus clair en haut, à la place d’une bordure.' },
            { term: 'Ombre', detail: 'Aucune : le flou suffit à détacher le verre.' },
          ]}
        />
      </DocSection>

      <DocSection id="usage" title="Usage">
        <DoDont
          do={{
            background: 'photo',
            preview: (
              <Glass level="regular" radius="pill" className={s.glassPill}>
                12 avril 2024 · Namche Bazar
              </Glass>
            ),
            caption: 'Sur une photo : barre d’outils, recherche, panneau d’infos.',
          }}
          dont={{
            preview: (
              <Glass level="regular" radius="panel" className={s.glassSample}>
                <Text variant="headline">Paramètres</Text>
              </Glass>
            ),
            caption: 'Sur un fond uni : le verre n’a rien à flouter, utilisez une Surface.',
          }}
        />
      </DocSection>
    </DocPage>
  );
}
