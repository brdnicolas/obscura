import { Skeleton, SkeletonGroup, Spinner } from '@obscura/ui';
import { Demo, DocPage, DocSection, DoDont, ImportLine, PropsTable } from '../../doc/Doc';
import s from '../pages.module.css';

export default function SkeletonDoc() {
  return (
    <DocPage
      title="Skeleton"
      lead="Pendant un chargement, la page montre déjà sa forme : des blocs gris à la place des photos, des albums ou des visages, balayés d’une lueur douce. Rien ne saute quand le contenu arrive."
      meta={<ImportLine names="Skeleton, SkeletonGroup" />}
    >
      <DocSection id="grille" title="Une grille de photos">
        <Demo
          layout="column"
          code={`<SkeletonGroup as="ul" label="Chargement des photos" className={styles.grid}>
  {tiles.map((i) => <li key={i}><Skeleton className={styles.tile} /></li>)}
</SkeletonGroup>`}
        >
          <SkeletonGroup as="ul" label="Chargement des photos" className={s.skeletonGrid}>
            {Array.from({ length: 8 }, (_, i) => (
              <li key={i}>
                <Skeleton className={s.skeletonSquare} />
              </li>
            ))}
          </SkeletonGroup>
        </Demo>
      </DocSection>

      <DocSection id="visages" title="Des visages">
        <Demo code={`<Skeleton circle className={styles.avatar} />\n<Skeleton className={styles.name} />`}>
          <SkeletonGroup label="Chargement des personnes" className={s.skeletonPeople}>
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className={s.skeletonPerson}>
                <Skeleton circle className={s.skeletonAvatar} />
                <Skeleton className={s.skeletonName} />
              </div>
            ))}
          </SkeletonGroup>
        </Demo>
      </DocSection>

      <DocSection id="usage" title="Quand l’utiliser">
        <DoDont
          do={{
            preview: (
              <div className={s.skeletonPreview}>
                <Skeleton className={s.skeletonSquare} />
                <Skeleton className={s.skeletonSquare} />
                <Skeleton className={s.skeletonSquare} />
              </div>
            ),
            caption: 'Des blocs à la taille et dans la grille du vrai contenu.',
          }}
          dont={{
            preview: <Spinner label="Chargement" size={32} />,
            caption: 'Un spinner seul pour une page entière : elle saute à l’arrivée des données.',
          }}
        />
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            { name: 'circle', type: 'boolean', default: 'false', description: 'Skeleton : rond (avatar).' },
            { name: 'className', type: 'string', description: 'Taille et coins : ceux du contenu remplacé.' },
            {
              name: 'label',
              type: 'string',
              required: true,
              description: 'SkeletonGroup : annoncé une fois aux lecteurs d’écran.',
            },
            { name: 'as', type: "'div' | 'ul'", default: "'div'", description: 'SkeletonGroup : balise.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
