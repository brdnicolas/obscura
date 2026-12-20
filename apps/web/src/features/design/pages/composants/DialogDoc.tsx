import { Button, Dialog, DialogClose, DialogContent, DialogTrigger } from '@obscura/ui';
import { Trash2 } from 'lucide-react';
import { Demo, DocPage, DocSection, ImportLine, PropsTable, SpecList, Kbd } from '../../doc/Doc';

export default function DialogDoc() {
  return (
    <DocPage
      title="Dialog"
      lead="Une fenêtre centrée sur un voile sombre, pour confirmer une action ou saisir une information courte."
      meta={<ImportLine names="Dialog, DialogTrigger, DialogContent, DialogClose" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          code={`<Dialog>
  <DialogTrigger asChild>
    <Button variant="danger" icon={<Trash2 />}>Mettre à la corbeille…</Button>
  </DialogTrigger>
  <DialogContent
    title="Mettre 3 photos à la corbeille ?"
    description="Elles restent récupérables pendant 30 jours."
    actions={
      <>
        <DialogClose asChild><Button variant="ghost">Annuler</Button></DialogClose>
        <DialogClose asChild><Button variant="danger">Mettre à la corbeille</Button></DialogClose>
      </>
    }
  />
</Dialog>`}
        >
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="danger" icon={<Trash2 />}>
                Mettre à la corbeille…
              </Button>
            </DialogTrigger>
            <DialogContent
              title="Mettre 3 photos à la corbeille ?"
              description="Elles restent récupérables dans la corbeille d’Immich pendant 30 jours."
              actions={
                <>
                  <DialogClose asChild>
                    <Button variant="ghost">Annuler</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button variant="danger">Mettre à la corbeille</Button>
                  </DialogClose>
                </>
              }
            />
          </Dialog>
        </Demo>
      </DocSection>

      <DocSection
        id="plein-ecran"
        title="Plein écran"
        description="DialogFullscreen : une scène noire bord à bord, pour la visionneuse. Mêmes garanties que DialogContent."
      >
        <SpecList
          items={[
            {
              term: 'Usage',
              detail:
                'Ouvert par la visionneuse de photos (jalon 3). Son habillage (barres, panneaux) est à la charge de l’écran.',
            },
            {
              term: 'Focus',
              detail:
                'Donné à la scène elle-même, pas au premier bouton : aucune info-bulle ne s’ouvre et Échap ferme tout de suite.',
            },
            { term: 'Accessibilité', detail: 'title est lu par les lecteurs d’écran sans être affiché.' },
          ]}
        />
      </DocSection>

      <DocSection id="regles" title="Règles">
        <SpecList
          items={[
            {
              term: 'Titre',
              detail: 'Une question qui nomme l’action et son objet : « Supprimer l’album Japon ? ».',
            },
            { term: 'Boutons', detail: 'À droite ; le bouton d’action répète le verbe du titre.' },
            { term: <Kbd>Échap</Kbd>, detail: 'Ferme la fenêtre ; le focus revient au déclencheur.' },
            { term: 'Focus', detail: 'Piégé dans la fenêtre tant qu’elle est ouverte.' },
          ]}
        />
      </DocSection>

      <DocSection id="props" title="Props de DialogContent">
        <PropsTable
          rows={[
            { name: 'title', type: 'string', required: true, description: 'Titre, annoncé à l’ouverture.' },
            { name: 'description', type: 'ReactNode', description: 'Précision sous le titre.' },
            { name: 'actions', type: 'ReactNode', description: 'Boutons, alignés à droite.' },
            { name: 'children', type: 'ReactNode', description: 'Contenu libre (champs…).' },
            {
              name: 'size',
              type: "'md' | 'lg' | 'xl'",
              default: "'md'",
              description:
                'md : 420 px, une confirmation. lg : 600 px, une palette. xl : 720 px, une fiche (raccourcis).',
            },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
