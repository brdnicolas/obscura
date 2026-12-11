/**
 * Table of contents of the design-system docs. Order here is the order in the sidebar,
 * the ⌘K search and the previous/next links.
 */
import { type ComponentType, type LazyExoticComponent, lazy } from 'react';

export type DocSectionId = 'fondations' | 'composants' | 'motifs';

export interface DocEntry {
  section: DocSectionId;
  slug: string;
  title: string;
  summary: string;
  /** Extra words for the ⌘K search. */
  keywords?: string;
  Page: LazyExoticComponent<ComponentType>;
}

export const SECTIONS: { id: DocSectionId; title: string; summary: string }[] = [
  { id: 'fondations', title: 'Fondations', summary: 'Couleurs, typographie, espace, verre, mouvement.' },
  { id: 'composants', title: 'Composants', summary: 'Les briques React de packages/ui, une page chacune.' },
  { id: 'motifs', title: 'Motifs', summary: 'Des assemblages prêts pour les écrans.' },
];

type Loader = () => Promise<{ default: ComponentType }>;
const doc = (
  section: DocSectionId,
  slug: string,
  title: string,
  summary: string,
  load: Loader,
  keywords?: string,
) =>
  ({ section, slug, title, summary, Page: lazy(load), ...(keywords ? { keywords } : {}) }) satisfies DocEntry;

export const DOCS: DocEntry[] = [
  doc(
    'fondations',
    'couleurs',
    'Couleurs',
    'Noir profond, gris Apple, accent monochrome.',
    () => import('./pages/fondations/Colors'),
    'palette surface contraste token',
  ),
  doc(
    'fondations',
    'typographie',
    'Typographie',
    'Pile système, échelle Apple, chiffres forts.',
    () => import('./pages/fondations/Typography'),
    'police font texte titre',
  ),
  doc(
    'fondations',
    'espacements',
    'Espacements et rayons',
    'Grille de 4, arrondis concentriques.',
    () => import('./pages/fondations/Spacing'),
    'padding marge radius arrondi concentrique',
  ),
  doc(
    'fondations',
    'verre',
    'Verre',
    'Trois épaisseurs, uniquement au-dessus des photos.',
    () => import('./pages/fondations/GlassDoc'),
    'glass flou blur material',
  ),
  doc(
    'fondations',
    'mouvement',
    'Mouvement',
    'Animations simples, courtes et utiles.',
    () => import('./pages/fondations/Motion'),
    'animation durée easing ressort',
  ),
  doc(
    'fondations',
    'icones',
    'Icônes',
    'Lucide, trait de 2 px, trois tailles.',
    () => import('./pages/fondations/Icons'),
    'icon lucide pictogramme',
  ),
  doc(
    'fondations',
    'accessibilite',
    'Accessibilité',
    'Focus visible, clavier, contrastes.',
    () => import('./pages/fondations/Accessibility'),
    'a11y clavier focus wcag',
  ),
  doc(
    'composants',
    'button',
    'Button',
    'L’action d’un écran : capsule blanche ou grise.',
    () => import('./pages/composants/ButtonDoc'),
    'bouton action',
  ),
  doc(
    'composants',
    'icon-button',
    'IconButton',
    'Une icône seule, toujours avec un nom.',
    () => import('./pages/composants/IconButtonDoc'),
    'bouton icône favori',
  ),
  doc(
    'composants',
    'text-field',
    'TextField',
    'Champ de saisie avec libellé, aide et erreur.',
    () => import('./pages/composants/TextFieldDoc'),
    'input champ formulaire',
  ),
  doc(
    'composants',
    'search-field',
    'SearchField',
    'Recherche en pilule, raccourci ⌘K.',
    () => import('./pages/composants/SearchFieldDoc'),
    'recherche input',
  ),
  doc(
    'composants',
    'chip',
    'Chip',
    'Pastille neutre pour filtres et étiquettes.',
    () => import('./pages/composants/ChipDoc'),
    'pastille filtre tag',
  ),
  doc(
    'composants',
    'switch',
    'Switch',
    'Interrupteur on/off avec libellé.',
    () => import('./pages/composants/SwitchDoc'),
    'toggle interrupteur',
  ),
  doc(
    'composants',
    'segmented-control',
    'SegmentedControl',
    'Choix exclusif, pastille qui glisse.',
    () => import('./pages/composants/SegmentedControlDoc'),
    'sélecteur segment radio',
  ),
  doc(
    'composants',
    'avatar',
    'Avatar',
    'Visage rond, initiales en secours.',
    () => import('./pages/composants/AvatarDoc'),
    'personne visage face',
  ),
  doc(
    'composants',
    'thumbnail',
    'Thumbnail',
    'Miniature de photo ou de vidéo, sélectionnable.',
    () => import('./pages/composants/ThumbnailDoc'),
    'miniature photo vignette',
  ),
  doc(
    'composants',
    'dialog',
    'Dialog',
    'Fenêtre modale centrée, focus piégé.',
    () => import('./pages/composants/DialogDoc'),
    'modale fenêtre confirmation',
  ),
  doc(
    'composants',
    'menu',
    'Menu',
    'Menu d’actions déroulant.',
    () => import('./pages/composants/MenuDoc'),
    'dropdown actions',
  ),
  doc(
    'composants',
    'tooltip',
    'Tooltip',
    'Info-bulle discrète au survol et au focus.',
    () => import('./pages/composants/TooltipDoc'),
    'info-bulle',
  ),
  doc(
    'composants',
    'progress',
    'ProgressBar et Spinner',
    'Progression déterminée ou non.',
    () => import('./pages/composants/ProgressDoc'),
    'chargement barre envoi',
  ),
  doc(
    'composants',
    'skeleton',
    'Skeleton',
    'Le contenu qui arrive, dessiné en gris.',
    () => import('./pages/composants/SkeletonDoc'),
    'chargement squelette placeholder',
  ),
  doc(
    'composants',
    'sidebar',
    'Sidebar',
    'Navigation principale sur desktop.',
    () => import('./pages/composants/SidebarDoc'),
    'navigation barre latérale',
  ),
  doc(
    'composants',
    'tab-bar',
    'TabBar',
    'Barre d’onglets en verre sur mobile.',
    () => import('./pages/composants/TabBarDoc'),
    'onglets mobile navigation',
  ),
  doc(
    'composants',
    'surface-glass',
    'Surface et Glass',
    'Les deux fonds de l’interface.',
    () => import('./pages/composants/SurfaceDoc'),
    'fond carte panneau verre',
  ),
  doc(
    'composants',
    'text',
    'Text',
    'Échelle typographique et tons.',
    () => import('./pages/composants/TextDoc'),
    'typographie titre',
  ),
  doc(
    'motifs',
    'visionneuse',
    'Visionneuse',
    'Une photo plein écran et ses commandes en verre.',
    () => import('./pages/motifs/Viewer'),
    'viewer photo plein écran',
  ),
  doc(
    'motifs',
    'selection',
    'Sélection',
    'Grille en mode sélection et barre d’actions.',
    () => import('./pages/motifs/Selection'),
    'grille multiple actions',
  ),
  doc(
    'motifs',
    'personnes',
    'Personnes',
    'Visages, filtre par personne, pastilles.',
    () => import('./pages/motifs/People'),
    'visage avatar filtre',
  ),
  doc(
    'motifs',
    'navigation',
    'Navigation',
    'Barre latérale et barre d’onglets.',
    () => import('./pages/motifs/Navigation'),
    'menu onglets',
  ),
];

export function findDoc(section: string, slug: string): DocEntry | undefined {
  return DOCS.find((entry) => entry.section === section && entry.slug === slug);
}

export function docsIn(section: DocSectionId): DocEntry[] {
  return DOCS.filter((entry) => entry.section === section);
}

export function neighbours(entry: DocEntry): { previous?: DocEntry; next?: DocEntry } {
  const index = DOCS.indexOf(entry);
  const previous = DOCS[index - 1];
  const next = DOCS[index + 1];
  return { ...(previous ? { previous } : {}), ...(next ? { next } : {}) };
}

/** Lowercase without accents, for the search. */
export function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

export function searchDocs(query: string): DocEntry[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return DOCS;
  return DOCS.filter((entry) => {
    const haystack = normalise(`${entry.title} ${entry.summary} ${entry.keywords ?? ''} ${entry.section}`);
    return words.every((word) => haystack.includes(word));
  });
}
