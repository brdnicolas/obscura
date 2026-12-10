import { Text } from '@obscura/ui';
import {
  Calendar,
  ChevronLeft,
  Download,
  Folder,
  Heart,
  Image,
  ImageSparkles,
  Info,
  LayoutGrid,
  LogOut,
  MapPin,
  MoreHorizontal,
  Plus,
  Search,
  Share,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { DocPage, DocSection, DoDont, SpecList } from '../../doc/Doc';
import s from '../pages.module.css';

const ICONS = [
  ['Image', Image, 'Photos'],
  ['ImageSparkles', ImageSparkles, 'Souvenirs'],
  ['Folder', Folder, 'Albums'],
  ['Search', Search, 'Recherche'],
  ['Heart', Heart, 'Favori'],
  ['Share', Share, 'Partager'],
  ['Info', Info, 'Informations'],
  ['Download', Download, 'Télécharger'],
  ['Upload', Upload, 'Importer'],
  ['Trash2', Trash2, 'Corbeille'],
  ['Plus', Plus, 'Ajouter'],
  ['MoreHorizontal', MoreHorizontal, 'Plus d’actions'],
  ['ChevronLeft', ChevronLeft, 'Retour'],
  ['LayoutGrid', LayoutGrid, 'Grille'],
  ['MapPin', MapPin, 'Lieu'],
  ['Calendar', Calendar, 'Date'],
  ['User', User, 'Personne'],
  ['LogOut', LogOut, 'Déconnexion'],
] as const;

export default function Icons() {
  return (
    <DocPage
      title="Icônes"
      lead="Lucide, au trait de 2 px et aux bouts arrondis : proche des SF Symbols, libre de droits, et importé icône par icône."
    >
      <DocSection id="jeu" title="Jeu d’icônes" description="Une icône a un seul sens dans toute l’app.">
        <div className={s.iconGrid}>
          {ICONS.map(([name, Icon, meaning]) => (
            <div key={name} className={s.iconCell}>
              <Icon />
              <span>{meaning}</span>
              <code>{name}</code>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection id="tailles" title="Tailles">
        <div className={s.iconSizes}>
          {[
            [16, 'Pastilles, listes'],
            [19, 'Navigation'],
            [24, 'Boutons icône, barre d’outils'],
          ].map(([size, use]) => (
            <div key={size} className={s.iconSize}>
              <Heart width={size} height={size} />
              <Text variant="callout">{size} px</Text>
              <Text variant="caption" tone="tertiary">
                {use}
              </Text>
            </div>
          ))}
        </div>
        <SpecList
          items={[
            {
              term: 'Couleur',
              detail:
                'currentColor : l’icône prend la couleur du texte. Gris dans les listes, blanc quand actif.',
            },
            { term: 'Remplissage', detail: 'Seulement pour un état actif (cœur des favoris).' },
            {
              term: 'Accessibilité',
              detail: 'Décorative à côté d’un libellé ; sinon le bouton porte un nom (IconButton.label).',
            },
          ]}
        />
      </DocSection>

      <DocSection id="usage" title="Usage">
        <DoDont
          do={{
            preview: (
              <div className={s.iconRow}>
                <Image />
                <Folder />
                <ImageSparkles />
                <Search />
              </div>
            ),
            caption: 'Un seul style, un seul poids, une seule couleur.',
          }}
          dont={{
            preview: (
              <div className={s.iconRow}>
                <Image strokeWidth={1} />
                <Folder fill="currentColor" />
                <ImageSparkles strokeWidth={3} />
                <Search color="#ff9f0a" />
              </div>
            ),
            caption: 'Mélanger épaisseurs, remplissages et couleurs.',
          }}
        />
      </DocSection>
    </DocPage>
  );
}
