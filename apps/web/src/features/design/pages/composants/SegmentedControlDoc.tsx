import { Glass, SegmentedControl } from '@obscura/ui';
import { LayoutGrid } from 'lucide-react';
import { useState } from 'react';
import { Demo, DocPage, DocSection, ImportLine, PropsTable, SpecList, Kbd } from '../../doc/Doc';
import s from '../pages.module.css';

export default function SegmentedControlDoc() {
  const [view, setView] = useState('jours');
  const [glass, setGlass] = useState('normal');
  return (
    <DocPage
      title="SegmentedControl"
      lead="Un choix exclusif entre quelques options, comme sur macOS. Les segments ont tous la même largeur et une pastille glisse vers celui qui est choisi."
      meta={<ImportLine names="SegmentedControl" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          code={`<SegmentedControl
  label="Regrouper par"
  value={view}
  onValueChange={setView}
  segments={[
    { value: 'grille', label: <LayoutGrid />, ariaLabel: 'Grille' },
    { value: 'jours', label: 'Jours' },
    { value: 'mois', label: 'Mois' },
  ]}
/>`}
        >
          <SegmentedControl
            label="Regrouper par"
            value={view}
            onValueChange={setView}
            segments={[
              { value: 'grille', label: <LayoutGrid />, ariaLabel: 'Grille' },
              { value: 'jours', label: 'Jours' },
              { value: 'mois', label: 'Mois' },
            ]}
          />
        </Demo>
      </DocSection>

      <DocSection
        id="verre"
        title="Sur le verre"
        description="Avec glass : rail sombre en creux, pastille claire avec reflet, libellés blancs. Lisible sur n’importe quelle photo."
      >
        <Demo background="photo" minHeight={220} code={`<SegmentedControl glass label="Épaisseur" … />`}>
          <Glass level="thin" radius="panel" className={s.glassControlPanel}>
            <SegmentedControl
              glass
              label="Épaisseur du verre"
              value={glass}
              onValueChange={setGlass}
              segments={[
                { value: 'fin', label: 'Fin' },
                { value: 'normal', label: 'Normal' },
                { value: 'epais', label: 'Épais' },
              ]}
            />
          </Glass>
        </Demo>
      </DocSection>

      <DocSection id="clavier" title="Clavier">
        <SpecList
          items={[
            { term: <Kbd>Tab</Kbd>, detail: 'Atteint le segment sélectionné.' },
            {
              term: (
                <>
                  <Kbd>←</Kbd> <Kbd>→</Kbd>
                </>
              ),
              detail: 'Sélectionne le segment voisin (en boucle).',
            },
          ]}
        />
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            { name: 'label', type: 'string', required: true, description: 'Nom du groupe (radiogroup).' },
            {
              name: 'segments',
              type: 'Segment<V>[]',
              required: true,
              description: '{ value, label, ariaLabel? } ; ariaLabel obligatoire pour une icône seule.',
            },
            { name: 'value', type: 'V', required: true, description: 'Segment choisi.' },
            {
              name: 'onValueChange',
              type: '(value: V) => void',
              required: true,
              description: 'Appelé au clic et aux flèches.',
            },
            {
              name: 'glass',
              type: 'boolean',
              default: 'false',
              description: 'Variante pour le verre et les photos.',
            },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
