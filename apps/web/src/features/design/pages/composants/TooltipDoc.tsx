import { Button, Tooltip } from '@obscura/ui';
import { Demo, DocPage, DocSection, ImportLine, PropsTable } from '../../doc/Doc';

export default function TooltipDoc() {
  return (
    <DocPage
      title="Tooltip"
      lead="Une info-bulle courte au survol et au focus clavier. Les IconButton l’affichent d’eux-mêmes avec leur label."
      meta={<ImportLine names="Tooltip, TooltipProvider" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          code={`<Tooltip content="Une info-bulle discrète">
  <Button variant="ghost">Survolez-moi</Button>
</Tooltip>`}
        >
          {(['top', 'bottom'] as const).map((side) => (
            <Tooltip key={side} content="Une info-bulle discrète" side={side}>
              <Button variant="ghost">{side === 'top' ? 'Au-dessus' : 'En dessous'}</Button>
            </Tooltip>
          ))}
        </Demo>
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            {
              name: 'content',
              type: 'ReactNode',
              required: true,
              description: 'Texte : quelques mots, sans ponctuation finale.',
            },
            {
              name: 'children',
              type: 'ReactElement',
              required: true,
              description: 'Le déclencheur, focalisable.',
            },
            {
              name: 'side',
              type: "'top' | 'right' | 'bottom' | 'left'",
              default: "'bottom'",
              description: 'Côté préféré.',
            },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
