import { Text, type TextVariant } from '@obscura/ui';
import { DocPage, DocSection, DoDont, Note, SpecList } from '../../doc/Doc';
import s from '../pages.module.css';

const SCALE: {
  variant: TextVariant;
  token: string;
  size: string;
  weight: string;
  sample: string;
  use: string;
}[] = [
  {
    variant: 'largeTitle',
    token: 'text-large-title',
    size: '34',
    weight: 'Gras',
    sample: 'Bibliothèque',
    use: 'Titre d’écran',
  },
  {
    variant: 'title',
    token: 'text-title',
    size: '28',
    weight: 'Gras',
    sample: 'Voyages',
    use: 'Titre d’album',
  },
  {
    variant: 'title2',
    token: 'text-title-2',
    size: '22',
    weight: 'Gras',
    sample: 'Japon 2024',
    use: 'Section',
  },
  {
    variant: 'headline',
    token: 'text-headline',
    size: '17',
    weight: 'Semi-gras',
    sample: 'Tokyo, 3 – 8 avril',
    use: 'En-tête de groupe',
  },
  {
    variant: 'body',
    token: 'text-body',
    size: '15',
    weight: 'Normal',
    sample: 'Les photos sont la vedette.',
    use: 'Texte courant',
  },
  {
    variant: 'callout',
    token: 'text-callout',
    size: '14',
    weight: 'Normal',
    sample: '128 photos, 4 vidéos',
    use: 'Métadonnées',
  },
  {
    variant: 'caption',
    token: 'text-caption',
    size: '12',
    weight: 'Normal',
    sample: 'Modifié il y a 2 jours',
    use: 'Légendes',
  },
];

export default function Typography() {
  return (
    <DocPage
      title="Typographie"
      lead="La police du système : SF Pro sur les appareils Apple, Inter ailleurs. Une échelle courte, des titres gras et serrés, beaucoup d’air."
    >
      <DocSection
        id="echelle"
        title="Échelle"
        description="Sept niveaux, calqués sur les styles dynamiques d’iOS."
      >
        <div className={s.typeTable}>
          {SCALE.map((row) => (
            <div key={row.variant} className={s.typeRow}>
              <div className={s.typeMeta}>
                <code>{row.variant}</code>
                <span>
                  {row.size} px · {row.weight} · {row.use}
                </span>
              </div>
              <Text variant={row.variant} as="p">
                {row.sample}
              </Text>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection
        id="chiffres"
        title="Chiffres"
        description="Les grands nombres se composent en très gras et resserrés, comme chez Trade Republic. Chiffres tabulaires pour les compteurs qui bougent."
      >
        <div className={s.numbers}>
          <div>
            <span className={s.bigNumber}>12 482</span>
            <Text tone="secondary">photos</Text>
          </div>
          <div>
            <span className={s.bigNumber}>36</span>
            <Text tone="secondary">albums</Text>
          </div>
          <div>
            <span className={s.bigNumber}>2019</span>
            <Text tone="secondary">premier souvenir</Text>
          </div>
        </div>
      </DocSection>

      <DocSection
        id="tons"
        title="Tons"
        description="Trois niveaux de texte suffisent à hiérarchiser une page."
      >
        <div className={s.tones}>
          <Text variant="headline">Japon 2024</Text>
          <Text tone="secondary">128 photos · 3 – 15 avril</Text>
          <Text variant="caption" tone="tertiary">
            Partagé avec Camille
          </Text>
        </div>
      </DocSection>

      <DocSection id="regles" title="Règles">
        <SpecList
          items={[
            {
              term: 'Polices',
              detail: (
                <>
                  <code>--font-sans</code> pour tout, <code>--font-mono</code> pour le code et les valeurs
                  techniques.
                </>
              ),
            },
            {
              term: 'Interlettrage',
              detail: 'Négatif sur les titres (−0,02 à −0,035 em), neutre en dessous de 17 px.',
            },
            { term: 'Longueur de ligne', detail: '60 à 70 caractères au plus pour un paragraphe.' },
            { term: 'Majuscules', detail: 'Réservées aux sur-titres courts, interlettrage +0,06 em.' },
          ]}
        />
        <Note>Jamais de texte en dessous de 12 px.</Note>
        <DoDont
          do={{
            preview: (
              <div className={s.tones}>
                <Text variant="title2">Kyoto</Text>
                <Text variant="callout" tone="secondary">
                  11 photos · avril 2024
                </Text>
              </div>
            ),
            caption: 'Un titre fort, une ligne secondaire en gris.',
          }}
          dont={{
            preview: (
              <div className={s.tones}>
                <Text variant="headline">KYOTO</Text>
                <Text variant="headline">11 photos · avril 2024</Text>
              </div>
            ),
            caption: 'Tout au même poids, ou des titres entiers en capitales.',
          }}
        />
      </DocSection>
    </DocPage>
  );
}
