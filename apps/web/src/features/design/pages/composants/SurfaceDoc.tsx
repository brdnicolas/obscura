import { Glass, Surface, Text } from '@obscura/ui';
import { Demo, DocPage, DocSection, ImportLine, PropsTable } from '../../doc/Doc';
import s from '../pages.module.css';

export default function SurfaceDoc() {
  return (
    <DocPage
      title="Surface et Glass"
      lead="Les deux fonds de l’interface : Surface, opaque, sur le noir de l’app ; Glass, translucide, au-dessus des photos."
      meta={<ImportLine names="Surface, Glass" />}
    >
      <DocSection id="surface" title="Surface" description="Trois niveaux d’élévation par la teinte.">
        <Demo background="raised" code={`<Surface level={1} radius="panel" padding="lg">…</Surface>`}>
          {([1, 2, 3] as const).map((level) => (
            <Surface key={level} level={level} radius="card" padding="lg" className={s.surfaceSample}>
              <Text variant="headline">Niveau {level}</Text>
              <Text variant="caption" tone="secondary">
                surface-{level}
              </Text>
            </Surface>
          ))}
        </Demo>
      </DocSection>

      <DocSection id="glass" title="Glass" description="Voir la fondation Verre pour les règles d’usage.">
        <Demo background="photo" minHeight={240} code={`<Glass level="regular" radius="panel">…</Glass>`}>
          <Glass level="regular" radius="panel" className={s.glassSample}>
            <Text variant="headline">Informations</Text>
            <Text variant="callout" tone="secondary">
              Sony α7 IV · f/8 · 1/500 s
            </Text>
          </Glass>
        </Demo>
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            { name: 'Surface.level', type: '1 | 2 | 3', default: '1', description: 'Élévation.' },
            {
              name: 'Surface.radius',
              type: "'card' | 'panel'",
              default: "'card'",
              description: '16 ou 22 px.',
            },
            {
              name: 'Surface.padding',
              type: "'none' | 'sm' | 'md' | 'lg'",
              default: "'md'",
              description: 'Marge intérieure.',
            },
            {
              name: 'Glass.level',
              type: "'thin' | 'regular' | 'thick'",
              default: "'regular'",
              description: 'Épaisseur du verre.',
            },
            {
              name: 'Glass.radius',
              type: "'control' | 'panel' | 'pill'",
              default: "'panel'",
              description: '12, 22 px ou pilule.',
            },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
