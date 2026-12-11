import { Button, Glass, IconButton, Text, Thumbnail } from '@obscura/ui';
import { Download, FolderPlus, Share, Trash2, X } from 'lucide-react';
import { type MouseEvent, useState } from 'react';
import t10 from '../../assets/thumb-10.jpg';
import t16 from '../../assets/thumb-16.jpg';
import t28 from '../../assets/thumb-28.jpg';
import t36 from '../../assets/thumb-36.jpg';
import t37 from '../../assets/thumb-37.jpg';
import t39 from '../../assets/thumb-39.jpg';
import { DocPage, DocSection, SpecList } from '../../doc/Doc';
import m from './motifs.module.css';

const PHOTOS = [t10, t16, t28, t36, t37, t39, t16, t10];

export default function Selection() {
  const [selected, setSelected] = useState<Set<number>>(new Set([1, 4]));
  const [anchor, setAnchor] = useState<number | null>(4);
  const toggle = (i: number) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
    setAnchor(i);
  };
  /** ⇧-click adds every photo between the last clicked one and this one. */
  const onTile = (event: MouseEvent, i: number) => {
    if (event.shiftKey && anchor !== null) {
      const [from, to] = anchor < i ? [anchor, i] : [i, anchor];
      setSelected(
        (current) => new Set([...current, ...Array.from({ length: to - from + 1 }, (_, k) => from + k)]),
      );
      setAnchor(i);
      return;
    }
    toggle(i);
  };
  const count = selected.size;
  return (
    <DocPage
      title="Sélection"
      lead="Choisir plusieurs photos pour agir dessus. La grille passe en mode sélection et une barre d’actions en verre apparaît en bas."
    >
      <DocSection
        id="scene"
        title="Scène"
        description="Cliquez sur une miniature, puis ⇧-clic sur une autre pour sélectionner toute la plage."
      >
        <div className={m.selectionStage}>
          <header className={m.selectionHeader}>
            <Text variant="title2">Japon 2024</Text>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Tout désélectionner
            </Button>
          </header>
          <div className={m.grid}>
            {PHOTOS.map((src, i) => (
              <Thumbnail
                key={i}
                src={src}
                alt={`Photo ${i + 1}`}
                selected={selected.has(i)}
                onClick={(event) => onTile(event, i)}
              />
            ))}
          </div>
          {count > 0 && (
            <Glass level="regular" radius="pill" className={m.actionBar}>
              <IconButton label="Annuler la sélection" icon={<X />} onClick={() => setSelected(new Set())} />
              <span className={m.actionCount}>
                {count} photo{count > 1 ? 's' : ''}
              </span>
              <IconButton label="Ajouter à un album" icon={<FolderPlus />} />
              <IconButton label="Partager" icon={<Share />} />
              <IconButton label="Télécharger" icon={<Download />} />
              <IconButton label="Mettre à la corbeille" icon={<Trash2 />} />
            </Glass>
          )}
        </div>
      </DocSection>

      <DocSection id="regles" title="Règles">
        <SpecList
          items={[
            { term: 'Entrer', detail: 'Bouton Sélectionner, ⌘-clic sur ordinateur, appui long sur mobile.' },
            { term: 'Plage', detail: '⇧-clic sélectionne toutes les photos entre deux.' },
            { term: 'Barre d’actions', detail: 'Compteur à gauche, actions à droite, corbeille en dernier.' },
            { term: 'Sortir', detail: 'Échap ou la croix vide la sélection.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
