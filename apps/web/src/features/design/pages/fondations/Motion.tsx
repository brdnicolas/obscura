import { Button, SegmentedControl, Text } from '@obscura/ui';
import { Play } from 'lucide-react';
import { useState } from 'react';
import { Demo, DocPage, DocSection, Note, SpecList } from '../../doc/Doc';
import { tokenValue } from '../../doc/tokens';
import s from '../pages.module.css';

const CURVES = [
  { token: 'ease-standard', label: 'Standard', use: 'Changements d’état, couleurs' },
  { token: 'ease-out', label: 'Sortie', use: 'Apparitions (menus, fenêtres)' },
  { token: 'ease-spring', label: 'Ressort', use: 'Déplacements : pastille du sélecteur' },
];

export default function Motion() {
  const [moved, setMoved] = useState(false);
  const [segment, setSegment] = useState('jours');
  return (
    <DocPage
      title="Mouvement"
      lead="Des animations simples et efficaces : elles expliquent d’où vient un élément et où il va, puis s’effacent. Jamais de décoration."
    >
      <DocSection
        id="courbes"
        title="Courbes"
        description="Trois courbes, appliquées sur une durée lente pour qu’on les compare."
      >
        <Demo layout="column">
          <div className={s.tracks}>
            {CURVES.map((curve) => (
              <div key={curve.token} className={s.track}>
                <div className={s.trackLabel}>
                  <Text variant="callout">{curve.label}</Text>
                  <code>--{curve.token}</code>
                </div>
                <div className={s.trackRail}>
                  <span
                    className={s.trackDot}
                    style={{
                      transform: moved ? 'translateX(calc(100cqw - 20px))' : 'none',
                      transitionTimingFunction: `var(--${curve.token})`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <Button icon={<Play />} onClick={() => setMoved((m) => !m)}>
            Lancer
          </Button>
        </Demo>
      </DocSection>

      <DocSection id="durees" title="Durées">
        <SpecList
          items={[
            {
              term: <code>--duration-fast · {tokenValue('duration-fast') || '150ms'}</code>,
              detail: 'Survol, couleurs, petits retours.',
            },
            {
              term: <code>--duration-base · {tokenValue('duration-base') || '220ms'}</code>,
              detail: 'Changement d’état d’un contrôle.',
            },
            {
              term: <code>--duration-slow · {tokenValue('duration-slow') || '300ms'}</code>,
              detail: 'Déplacements, ouverture d’un panneau.',
            },
          ]}
        />
      </DocSection>

      <DocSection
        id="exemple"
        title="Exemple de référence"
        description="La pastille du sélecteur glisse vers le segment choisi avec la courbe ressort : un seul mouvement, qui dit ce qui a changé."
      >
        <Demo>
          <SegmentedControl
            label="Regrouper par"
            value={segment}
            onValueChange={setSegment}
            segments={[
              { value: 'jours', label: 'Jours' },
              { value: 'mois', label: 'Mois' },
              { value: 'annees', label: 'Années' },
            ]}
          />
        </Demo>
        <Note title="Moins d’animations.">
          Quand le système demande de réduire les animations, toutes les durées passent à 0 : l’état change
          sans mouvement.
        </Note>
      </DocSection>
    </DocPage>
  );
}
