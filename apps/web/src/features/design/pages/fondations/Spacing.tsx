import { SegmentedControl, Text } from '@obscura/ui';
import { useState } from 'react';
import { DocPage, DocSection, DoDont, Note, SpecList } from '../../doc/Doc';
import s from '../pages.module.css';

const SPACES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 16];
const RADII = [
  ['radius-xs', 'Badges', 6],
  ['radius-thumb', 'Miniatures', 8],
  ['radius-control', 'Contrôles', 12],
  ['radius-card', 'Cartes', 16],
  ['radius-panel', 'Panneaux', 22],
  ['radius-pill', 'Boutons, pastilles', '∞'],
] as const;

function Concentric({ good }: { good: boolean }) {
  return (
    <div className={s.concentricOuter} style={{ borderRadius: 20 }}>
      <div className={s.concentricInner} style={{ borderRadius: good ? 12 : 20 }} />
      <span className={s.concentricLabel}>{good ? '20 = 12 + 8' : '20 et 20'}</span>
    </div>
  );
}

export default function Spacing() {
  const [view, setView] = useState('jours');
  return (
    <DocPage
      title="Espacements et rayons"
      lead="Une grille de 4 px, des arrondis qui s’emboîtent et des marges égales : c’est ce qui rend une interface calme."
    >
      <DocSection
        id="espacements"
        title="Espacements"
        description="Tokens --space-1 à --space-16, multiples de 4 px."
      >
        <div className={s.spaces}>
          {SPACES.map((n) => (
            <div key={n} className={s.spaceItem}>
              <div
                className={s.spaceBar}
                style={{ width: `var(--space-${n})`, height: `var(--space-${n})` }}
              />
              <code>space-{n}</code>
              <span>{n * 4} px</span>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection id="rayons" title="Rayons" description="Plus un élément est grand, plus il est arrondi.">
        <div className={s.radii}>
          {RADII.map(([token, label, value]) => (
            <div key={token} className={s.radiusItem}>
              <div className={s.radiusBox} style={{ borderRadius: `var(--${token})` }} />
              <code>{token}</code>
              <span>
                {label} · {value}
              </span>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection
        id="concentriques"
        title="Arrondis concentriques"
        description="Quand une forme en contient une autre, le rayon intérieur vaut le rayon extérieur moins la marge qui les sépare. Sinon les coins semblent creusés."
      >
        <DoDont
          do={{
            preview: <Concentric good />,
            caption: 'Panneau 20, marge 8, contrôle 12 : les courbes sont parallèles.',
          }}
          dont={{
            preview: <Concentric good={false} />,
            caption: 'Même rayon dedans et dehors : la marge paraît plus large dans les coins.',
          }}
        />
        <div className={s.concentricExample}>
          <div className={s.concentricPanel}>
            <Text variant="caption" tone="secondary" className={s.trimmed}>
              Regrouper par
            </Text>
            <SegmentedControl
              label="Regrouper par"
              value={view}
              onValueChange={setView}
              segments={[
                { value: 'jours', label: 'Jours' },
                { value: 'mois', label: 'Mois' },
                { value: 'annees', label: 'Années' },
              ]}
            />
          </div>
          <Text variant="callout" tone="secondary">
            Panneau 20 px, marge 8 px de chaque côté, sélecteur 12 px, pastille 8 px (12 − 4). Toutes les
            marges sont sur l’échelle de 4 px.
          </Text>
        </div>
      </DocSection>

      <DocSection id="harmonie" title="Harmonie optique">
        <SpecList
          items={[
            { term: 'Même marge partout', detail: 'Un conteneur garde la même marge sur ses quatre côtés.' },
            {
              term: 'Texte rogné',
              detail: (
                <>
                  Un libellé en haut d’un conteneur est rogné à ses glyphes (
                  <code>text-box: trim-both cap alphabetic</code>), sinon son interligne ajoute un vide.
                </>
              ),
            },
            {
              term: 'Pilules',
              detail:
                'Marge horizontale proche du rayon (hauteur ÷ 2). Une icône ou un avatar en tête se cale sur la courbe : moins de marge à gauche.',
            },
            { term: 'Segments', detail: 'Tous de la même largeur, comme sur macOS.' },
          ]}
        />
        <Note title="Vérifier à l’œil.">
          Des valeurs égales ne suffisent pas : on zoome sur une capture avant de valider.
        </Note>
      </DocSection>
    </DocPage>
  );
}
