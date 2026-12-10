import { Button, Chip, Text } from '@obscura/ui';
import { Heart, MapPin } from 'lucide-react';
import { DocPage, DocSection, DoDont, Note, Swatch, SwatchGrid } from '../../doc/Doc';
import t16 from '../../assets/thumb-16.jpg';
import s from '../pages.module.css';

export default function Colors() {
  return (
    <DocPage
      title="Couleurs"
      lead="Un noir profond, les gris neutres d’Apple et aucun accent coloré : le blanc tient le rôle de la couleur. Les photos apportent le reste."
    >
      <DocSection
        id="surfaces"
        title="Surfaces"
        description="L’élévation se lit à la teinte, jamais à une bordure. Plus un élément est proche de l’utilisateur, plus il est clair."
      >
        <SwatchGrid>
          <Swatch token="surface-0" note="Fond de l’app, derrière les photos" />
          <Swatch token="surface-1" note="Barre latérale, cartes" />
          <Swatch token="surface-2" note="Contrôles, champs" />
          <Swatch token="surface-3" note="Survol, élément actif" />
          <Swatch token="surface-4" note="Pressé" />
          <Swatch token="control-selected" note="Segment sélectionné" />
        </SwatchGrid>
        <div className={s.elevation} aria-hidden>
          <div style={{ background: 'var(--surface-1)' }}>
            <span>surface-1</span>
            <div style={{ background: 'var(--surface-2)' }}>
              <span>surface-2</span>
              <div style={{ background: 'var(--surface-3)' }}>
                <span>surface-3</span>
              </div>
            </div>
          </div>
        </div>
      </DocSection>

      <DocSection
        id="texte"
        title="Texte"
        description="Les couleurs de libellé d’Apple, opaques pour que le contraste soit prévisible. Le ratio affiché est mesuré sur surface-1 ; tous passent WCAG AA (4,5:1)."
      >
        <SwatchGrid>
          <Swatch token="text-primary" on="surface-1" note="Titres, contenu" />
          <Swatch token="text-secondary" on="surface-1" note="Métadonnées" />
          <Swatch token="text-tertiary" on="surface-1" note="Indications, libellés de section" />
          <Swatch token="text-disabled" note="Désactivé (non lu comme du texte)" />
        </SwatchGrid>
      </DocSection>

      <DocSection
        id="action"
        title="Action et sélection"
        description="Une capsule blanche au libellé noir porte l’action principale. Le même blanc marque la sélection, l’état actif et le focus."
      >
        <SwatchGrid>
          <Swatch token="primary" note="Bouton principal" />
          <Swatch token="primary-pressed" note="Pressé" />
          <Swatch token="text-on-primary" note="Libellé sur blanc" />
          <Swatch token="accent" note="Sélection, interrupteur, progression" />
          <Swatch token="accent-soft" note="Fond léger de sélection" />
        </SwatchGrid>
      </DocSection>

      <DocSection
        id="etats"
        title="États"
        description="Les deux seules teintes de l’interface, réservées à leur sens : supprimer et réussir."
      >
        <SwatchGrid>
          <Swatch token="danger" on="surface-1" note="Suppression, erreur" />
          <Swatch token="success" on="surface-1" note="Succès, envoi terminé" />
        </SwatchGrid>
        <Note title="Pas d’autre couleur.">
          Pas de bleu système, pas de pastilles colorées par catégorie. Une couleur dans l’interface
          concurrence les photos.
        </Note>
      </DocSection>

      <DocSection id="usage" title="Usage">
        <DoDont
          do={{
            preview: (
              <div className={s.photoCard}>
                <img src={t16} alt="" />
                <div>
                  <Text variant="headline">Bretagne</Text>
                  <Chip icon={<MapPin />}>Crozon</Chip>
                </div>
              </div>
            ),
            caption: 'Laisser la photo porter la couleur ; l’interface reste en gris et blanc.',
          }}
          dont={{
            preview: (
              <>
                <Button style={{ background: '#0a84ff', color: '#fff' }}>Partager</Button>
                <Chip icon={<Heart />} style={{ background: 'rgb(255 55 95 / 0.18)', color: '#ff6482' }}>
                  Favori
                </Chip>
              </>
            ),
            caption: 'Colorer des boutons ou des pastilles pour les distinguer.',
          }}
        />
      </DocSection>
    </DocPage>
  );
}
