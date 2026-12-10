import { Button, ProgressBar, Spinner, Text } from '@obscura/ui';
import { useState } from 'react';
import { Demo, DocPage, DocSection, ImportLine, PropsTable } from '../../doc/Doc';
import s from '../pages.module.css';

export default function ProgressDoc() {
  const [progress, setProgress] = useState(0.42);
  return (
    <DocPage
      title="ProgressBar et Spinner"
      lead="Une barre fine et blanche quand on sait combien il reste, une barre animée ou un spinner quand on ne le sait pas."
      meta={<ImportLine names="ProgressBar, Spinner" />}
    >
      <DocSection id="determinee" title="Progression connue">
        <Demo layout="column" code={`<ProgressBar label="Envoi de 100 photos" value={0.42} />`}>
          <div className={s.progressRow}>
            <ProgressBar label="Envoi de 100 photos" value={progress} />
            <Text variant="caption" tone="secondary">
              {Math.round(progress * 100)} % · {Math.round(progress * 100)} sur 100
            </Text>
          </div>
          <Button size="sm" onClick={() => setProgress((p) => (p >= 1 ? 0 : Math.min(1, p + 0.2)))}>
            Avancer
          </Button>
        </Demo>
      </DocSection>

      <DocSection id="indeterminee" title="Durée inconnue">
        <Demo
          code={`<ProgressBar label="Analyse en cours" />
<Spinner label="Chargement" />`}
        >
          <div className={s.progressRow}>
            <ProgressBar label="Analyse en cours" />
          </div>
          <Spinner label="Chargement" />
          <Spinner label="Chargement" size={32} />
        </Demo>
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            {
              name: 'label',
              type: 'string',
              required: true,
              description: 'Nom accessible (ProgressBar et Spinner).',
            },
            { name: 'value', type: 'number', description: 'ProgressBar : de 0 à 1 ; absent = indéterminé.' },
            { name: 'size', type: 'number', default: '20', description: 'Spinner : diamètre en px.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
