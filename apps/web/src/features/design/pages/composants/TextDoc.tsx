import { Text } from '@obscura/ui';
import { Demo, DocPage, DocSection, ImportLine, PropsTable } from '../../doc/Doc';

export default function TextDoc() {
  return (
    <DocPage
      title="Text"
      lead="Le texte de l’interface, aux styles de l’échelle typographique. Le bon élément HTML est choisi par défaut."
      meta={<ImportLine names="Text" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          layout="column"
          code={`<Text variant="largeTitle">Bibliothèque</Text>
<Text variant="headline">Tokyo, 3 – 8 avril</Text>
<Text tone="secondary">128 photos</Text>`}
        >
          <Text variant="largeTitle">Bibliothèque</Text>
          <Text variant="headline">Tokyo, 3 – 8 avril</Text>
          <Text tone="secondary">128 photos</Text>
          <Text variant="caption" tone="danger">
            Cette date n’existe pas.
          </Text>
        </Demo>
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            {
              name: 'variant',
              type: "'largeTitle' | 'title' | 'title2' | 'headline' | 'body' | 'callout' | 'caption'",
              default: "'body'",
              description: 'Style de l’échelle. Élément par défaut : h1, h1, h2, h3, p, p, span.',
            },
            {
              name: 'tone',
              type: "'primary' | 'secondary' | 'tertiary' | 'accent' | 'danger'",
              default: "'primary'",
              description: 'Couleur du texte.',
            },
            { name: 'as', type: 'ElementType', description: 'Élément rendu, pour la sémantique.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
