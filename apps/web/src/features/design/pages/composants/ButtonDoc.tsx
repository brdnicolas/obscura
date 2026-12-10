import { Button } from '@obscura/ui';
import { Trash2, Upload } from 'lucide-react';
import { Demo, DocPage, DocSection, DoDont, ImportLine, PropsTable, SpecList } from '../../doc/Doc';

export default function ButtonDoc() {
  return (
    <DocPage
      title="Button"
      lead="Une capsule. Blanche pour l’action principale d’un écran, grise pour les autres, transparente pour les actions discrètes."
      meta={<ImportLine names="Button" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          code={`<Button variant="primary" icon={<Upload />}>Importer</Button>
<Button>Nouvel album</Button>
<Button variant="ghost">Annuler</Button>
<Button variant="danger" icon={<Trash2 />}>Supprimer</Button>`}
        >
          <Button variant="primary" icon={<Upload />}>
            Importer
          </Button>
          <Button>Nouvel album</Button>
          <Button variant="ghost">Annuler</Button>
          <Button variant="danger" icon={<Trash2 />}>
            Supprimer
          </Button>
        </Demo>
      </DocSection>

      <DocSection id="variantes" title="Variantes">
        <SpecList
          items={[
            { term: 'primary', detail: 'Capsule blanche, libellé noir. Une seule par écran.' },
            { term: 'secondary', detail: 'Gris, pour les autres actions. Par défaut.' },
            { term: 'ghost', detail: 'Sans fond : Annuler, actions de barre d’outils.' },
            { term: 'danger', detail: 'Rouge sur fond teinté : supprimer, mettre à la corbeille.' },
            { term: 'glass', detail: 'En verre, au-dessus d’une photo.' },
          ]}
        />
        <Demo background="photo" code={`<Button variant="glass">Diaporama</Button>`}>
          <Button variant="glass">Diaporama</Button>
          <Button variant="primary">Partager</Button>
        </Demo>
      </DocSection>

      <DocSection
        id="tailles"
        title="Tailles"
        description="30, 40 et 50 px de haut. La marge horizontale suit le rayon de la capsule."
      >
        <Demo
          code={`<Button size="sm">Petit</Button>
<Button size="md">Moyen</Button>
<Button size="lg" variant="primary">Grand</Button>`}
        >
          <Button size="sm">Petit</Button>
          <Button size="md">Moyen</Button>
          <Button size="lg" variant="primary">
            Grand
          </Button>
        </Demo>
      </DocSection>

      <DocSection id="etats" title="États">
        <Demo>
          <Button variant="primary" disabled>
            Désactivé
          </Button>
          <Button disabled>Désactivé</Button>
        </Demo>
      </DocSection>

      <DocSection id="usage" title="Usage">
        <DoDont
          do={{
            preview: (
              <>
                <Button variant="ghost">Annuler</Button>
                <Button variant="primary">Créer l’album</Button>
              </>
            ),
            caption: 'Une action principale, à droite ; l’alternative en ghost.',
          }}
          dont={{
            preview: (
              <>
                <Button variant="primary">Annuler</Button>
                <Button variant="primary">Créer l’album</Button>
              </>
            ),
            caption: 'Deux boutons principaux côte à côte : plus rien ne ressort.',
          }}
        />
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            {
              name: 'variant',
              type: "'primary' | 'secondary' | 'ghost' | 'danger' | 'glass'",
              default: "'secondary'",
              description: 'Rôle visuel.',
            },
            {
              name: 'size',
              type: "'sm' | 'md' | 'lg'",
              default: "'md'",
              description: 'Hauteur 30, 40 ou 50 px.',
            },
            { name: 'icon', type: 'ReactNode', description: 'Icône avant le libellé.' },
            {
              name: 'asChild',
              type: 'boolean',
              default: 'false',
              description: 'Applique le style à l’enfant, par exemple un Link du routeur.',
            },
            { name: '…', type: 'ButtonHTMLAttributes', description: 'Toutes les props d’un <button>.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
