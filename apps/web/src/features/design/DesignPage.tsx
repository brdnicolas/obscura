/**
 * /design — internal showcase of the design system, for the owner to validate (milestone 2).
 * Internal tooling: written in French only, outside the i18n catalogue.
 */
import {
  Avatar,
  Button,
  Chip,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
  Glass,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  ProgressBar,
  SearchField,
  SegmentedControl,
  Sidebar,
  SidebarItem,
  SidebarSection,
  Spinner,
  Surface,
  Switch,
  TabBar,
  TabBarItem,
  Text,
  TextField,
  Thumbnail,
  Tooltip,
  type GlassLevel,
} from '@obscura/ui';
import {
  Aperture,
  Calendar,
  Camera,
  ChevronLeft,
  GalleryVerticalEnd,
  Image,
  Download,
  Folder,
  Heart,
  Images,
  Sparkle,
  Star,
  WandSparkles,
  Info,
  LayoutGrid,
  MapPin,
  MoreHorizontal,
  Plus,
  Search,
  Share,
  Sparkles,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import styles from './DesignPage.module.css';
import hero from './samples/hero.jpg';
import t10 from './samples/thumb-10.jpg';
import t16 from './samples/thumb-16.jpg';
import t28 from './samples/thumb-28.jpg';
import t36 from './samples/thumb-36.jpg';
import t37 from './samples/thumb-37.jpg';
import t39 from './samples/thumb-39.jpg';

const SWATCHES: { group: string; tokens: string[] }[] = [
  {
    group: 'Surfaces (noir profond, élévation par la teinte)',
    tokens: ['surface-0', 'surface-1', 'surface-2', 'surface-3', 'surface-4', 'control-selected'],
  },
  { group: 'Texte', tokens: ['text-primary', 'text-secondary', 'text-tertiary', 'text-disabled'] },
  { group: 'Action principale', tokens: ['primary', 'primary-pressed', 'text-on-primary'] },
  {
    group: 'Accent monochrome et états',
    tokens: ['accent', 'accent-pressed', 'danger', 'success'],
  },
];

const PEOPLE: { name: string; src?: string }[] = [
  { name: 'Camille', src: t28 },
  { name: 'Léo', src: t36 },
  { name: 'Inès Moreau' },
  { name: 'Hugo', src: t39 },
  { name: 'Maman' },
  { name: '' },
];

type IconCandidate = { name: string; icon: ReactNode; current?: boolean };

const ICON_CANDIDATES: { label: string; options: IconCandidate[] }[] = [
  {
    label: 'Photos',
    options: [
      { name: 'Images', icon: <Images /> },
      { name: 'Image', icon: <Image />, current: true },
      { name: 'LayoutGrid', icon: <LayoutGrid /> },
      { name: 'GalleryVerticalEnd', icon: <GalleryVerticalEnd /> },
      { name: 'Aperture', icon: <Aperture /> },
      { name: 'Camera', icon: <Camera /> },
    ],
  },
  {
    label: 'Souvenirs',
    options: [
      { name: 'Sparkles', icon: <Sparkles /> },
      { name: 'Sparkle', icon: <Sparkle />, current: true },
      { name: 'Sparkle (fine)', icon: <Sparkle strokeWidth={1.5} /> },
      { name: 'Sparkle (pleine)', icon: <Sparkle fill="currentColor" strokeWidth={1.5} /> },
      { name: 'Star', icon: <Star /> },
      { name: 'WandSparkles', icon: <WandSparkles /> },
    ],
  },
];

const TYPE_SCALE = [
  { variant: 'largeTitle', label: 'Large title · 34 gras', sample: 'Bibliothèque' },
  { variant: 'title', label: 'Title · 28 gras', sample: 'Voyages' },
  { variant: 'title2', label: 'Title 2 · 22 gras', sample: 'Japon 2024' },
  { variant: 'headline', label: 'Headline · 17 semi-gras', sample: 'Tokyo, 3 – 8 avril' },
  { variant: 'body', label: 'Body · 15', sample: 'Les photos sont la vedette, l’interface s’efface.' },
  { variant: 'callout', label: 'Callout · 14', sample: '128 photos, 4 vidéos' },
  { variant: 'caption', label: 'Caption · 12', sample: 'Modifié il y a 2 jours' },
] as const;

const THUMBS = [
  { src: t10, alt: 'Photo, 4 avril 2024, Tokyo' },
  { src: t16, alt: 'Photo, 5 avril 2024, Tokyo', favorite: true },
  { src: t28, alt: 'Vidéo, 9 avril 2024, Kyoto', duration: '0:12' },
  { src: t36, alt: 'Photo, 10 avril 2024, Kyoto' },
  { src: t37, alt: 'Photo, 24 décembre 2025, Lyon' },
  { src: t39, alt: 'Photo, 25 décembre 2025, Lyon' },
];

/** Reads the live token value, so the page can never drift from tokens.css. */
function tokenValue(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
}

function Swatch({ token }: { token: string }) {
  const value = tokenValue(token);
  return (
    <div className={styles.swatch}>
      <div className={styles.swatchColor} style={{ background: `var(--${token})` }} />
      <code className={styles.code}>--{token}</code>
      <Text variant="caption" tone="tertiary">
        {value}
      </Text>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <header className={styles.sectionHeader}>
        <Text variant="title2" as="h2">
          {title}
        </Text>
        {hint && (
          <Text variant="callout" tone="secondary">
            {hint}
          </Text>
        )}
      </header>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <Text variant="caption" tone="tertiary" className={styles.rowLabel}>
        {label}
      </Text>
      <div className={styles.rowItems}>{children}</div>
    </div>
  );
}

export function DesignPage() {
  const [forceFocus, setForceFocus] = useState(false);
  const [view, setView] = useState<'grid' | 'days' | 'months'>('days');
  const [selected, setSelected] = useState<Set<number>>(new Set([1]));
  const [favorite, setFavorite] = useState(true);
  const [placeFilter, setPlaceFilter] = useState(true);
  const [progress, setProgress] = useState(0.42);
  const [glassLevel, setGlassLevel] = useState<GlassLevel>('regular');
  const [people, setPeople] = useState<Set<string>>(new Set(['Camille']));

  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <Text variant="caption" tone="accent" className={styles.eyebrow}>
          Jalon 2 · V3 à valider
        </Text>
        <Text variant="largeTitle">Obscura — design system</Text>
        <Text tone="secondary" className={styles.lead}>
          Esprit Apple et Trade Republic : noir profond, gris neutres, typographie forte, accent monochrome
          blanc ; les photos apportent la couleur. Toutes les valeurs viennent des tokens de{' '}
          <code className={styles.code}>packages/ui</code>.
        </Text>
      </header>

      <Section title="Verre sur une photo" hint="Le verre est réservé à ce qui flotte au-dessus des photos.">
        <div className={styles.stage} style={{ backgroundImage: `url(${hero})` }}>
          <Glass level={glassLevel} radius="pill" className={styles.viewerToolbar}>
            <IconButton label="Retour" icon={<ChevronLeft />} />
            <div className={styles.toolbarTitle}>
              <Text variant="callout" as="span" className={styles.strong}>
                12 avril 2024
              </Text>
              <Text variant="caption" tone="secondary" as="span">
                Namche Bazar · 10:42
              </Text>
            </div>
            <IconButton
              label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              icon={<Heart fill={favorite ? 'currentColor' : 'none'} />}
              pressed={favorite}
              onClick={() => setFavorite((f) => !f)}
            />
            <IconButton label="Partager" icon={<Share />} />
            <IconButton label="Informations" icon={<Info />} />
            <Menu>
              <MenuTrigger asChild>
                <IconButton label="Plus d’actions" icon={<MoreHorizontal />} tooltip={false} />
              </MenuTrigger>
              <MenuContent>
                <MenuItem icon={<Plus />}>Ajouter à un album</MenuItem>
                <MenuItem icon={<Download />} shortcut="⌘D">
                  Télécharger l’original
                </MenuItem>
                <MenuItem icon={<Share />}>Créer un lien partagé</MenuItem>
                <MenuSeparator />
                <MenuItem icon={<Trash2 />} destructive>
                  Mettre à la corbeille
                </MenuItem>
              </MenuContent>
            </Menu>
          </Glass>

          <SearchField
            label="Rechercher « plage au coucher du soleil »"
            shortcut="⌘K"
            className={styles.stageSearch}
          />

          <Glass level={glassLevel} className={styles.infoPanel}>
            <Text variant="headline">Informations</Text>
            <div className={styles.chips}>
              <Chip tone="date" icon={<Calendar />}>
                12 avr. 2024
              </Chip>
              <Chip tone="place" icon={<MapPin />}>
                Namche Bazar, Népal
              </Chip>
              <Chip tone="person" icon={<User />}>
                Camille
              </Chip>
              <Chip tone="album" icon={<Folder />}>
                Voyages › Népal
              </Chip>
            </div>
            <Text variant="caption" tone="secondary">
              Sony α7 IV · 24–70 mm · f/8 · 1/500 s · ISO 100
            </Text>
          </Glass>

          <Glass level="thin" radius="control" className={styles.levels}>
            <Text variant="caption" tone="secondary" className={styles.strong}>
              Épaisseur du verre
            </Text>
            <SegmentedControl
              label="Épaisseur du verre"
              value={glassLevel}
              onValueChange={setGlassLevel}
              segments={[
                { value: 'thin', label: 'Fin' },
                { value: 'regular', label: 'Normal' },
                { value: 'thick', label: 'Épais' },
              ]}
            />
          </Glass>

          <TabBar className={styles.stageTabBar} aria-label="Exemple de barre d’onglets mobile">
            <TabBarItem icon={<Image />} label="Photos" active>
              <a href="#photos" />
            </TabBarItem>
            <TabBarItem icon={<Folder />} label="Albums">
              <a href="#albums" />
            </TabBarItem>
            <TabBarItem icon={<Sparkle />} label="Souvenirs">
              <a href="#souvenirs" />
            </TabBarItem>
            <TabBarItem icon={<Search />} label="Recherche">
              <a href="#recherche" />
            </TabBarItem>
          </TabBar>
        </div>
      </Section>

      <Section
        title="Palette"
        hint="Gris neutres du système Apple ; pas de couleur d’accent, le blanc en tient lieu."
      >
        {SWATCHES.map(({ group, tokens }) => (
          <div key={group} className={styles.swatchGroup}>
            <Text variant="callout" tone="secondary">
              {group}
            </Text>
            <div className={styles.swatches}>
              {tokens.map((token) => (
                <Swatch key={token} token={token} />
              ))}
            </div>
          </div>
        ))}
        <div className={styles.swatchGroup}>
          <Text variant="callout" tone="secondary">
            Pastilles (couleurs système, fond teinté)
          </Text>
          <div className={styles.chips}>
            <Chip tone="place" icon={<MapPin />}>
              Kyoto
            </Chip>
            <Chip tone="person" icon={<User />}>
              Camille
            </Chip>
            <Chip tone="album" icon={<Folder />}>
              Famille
            </Chip>
            <Chip tone="date" icon={<Calendar />}>
              Il y a 3 ans
            </Chip>
            <Chip tone="favorite" icon={<Heart />}>
              Favori
            </Chip>
            <Chip tone="neutral">Vidéo</Chip>
          </div>
        </div>
      </Section>

      <Section
        title="Typographie"
        hint="Pile système (SF Pro sur Apple, Inter ailleurs). Titres gras, beaucoup d’air."
      >
        <div className={styles.typeScale}>
          {TYPE_SCALE.map(({ variant, label, sample }) => (
            <div key={variant} className={styles.typeRow}>
              <Text variant="caption" tone="tertiary" className={styles.rowLabel}>
                {label}
              </Text>
              <Text variant={variant} as="p">
                {sample}
              </Text>
            </div>
          ))}
          <div className={styles.typeRow}>
            <Text variant="caption" tone="tertiary" className={styles.rowLabel}>
              Niveaux de texte
            </Text>
            <div>
              <Text>Primaire</Text>
              <Text tone="secondary">Secondaire</Text>
              <Text tone="tertiary">Tertiaire</Text>
            </div>
          </div>
        </div>
      </Section>

      <Section
        title="Contrôles"
        hint="Survolez pour voir les états de survol. Tab au clavier, ou le bouton ci-dessous, pour les anneaux de focus."
      >
        <div className={styles.focusToggle}>
          <Switch label="Forcer l’affichage du focus" checked={forceFocus} onCheckedChange={setForceFocus} />
        </div>
        <Surface level={1} radius="panel" padding="lg" className={forceFocus ? styles.forceFocus : undefined}>
          <div className={styles.rows}>
            <Row label="Boutons">
              <Button variant="primary" icon={<Upload />}>
                Importer
              </Button>
              <Button>Nouvel album</Button>
              <Button variant="ghost">Annuler</Button>
              <Button variant="danger" icon={<Trash2 />}>
                Supprimer
              </Button>
              <Button variant="primary" disabled>
                Désactivé
              </Button>
            </Row>
            <Row label="Tailles">
              <Button size="sm">Petit</Button>
              <Button size="md">Moyen</Button>
              <Button size="lg" variant="primary">
                Grand
              </Button>
            </Row>
            <Row label="Boutons icône">
              <IconButton label="Ajouter" icon={<Plus />} />
              <IconButton label="Ajouter" icon={<Plus />} variant="filled" />
              <IconButton label="Favori" icon={<Heart fill="currentColor" />} pressed variant="filled" />
              <IconButton label="Partager" icon={<Share />} size="lg" variant="filled" />
              <IconButton label="Désactivé" icon={<Trash2 />} disabled />
            </Row>
            <Row label="Champs">
              <TextField label="Nom de l’album" placeholder="Voyages/Japon 2027/Tokyo" />
              <TextField label="Mot de passe du lien" type="password" hint="Au moins 8 caractères" />
              <TextField label="Expiration" defaultValue="31/02/2027" error="Cette date n’existe pas." />
            </Row>
            <Row label="Sélecteurs">
              <SegmentedControl
                label="Regrouper par"
                value={view}
                onValueChange={setView}
                segments={[
                  { value: 'grid', label: <LayoutGrid />, ariaLabel: 'Grille' },
                  { value: 'days', label: 'Jours' },
                  { value: 'months', label: 'Mois' },
                ]}
              />
              <div className={styles.switches}>
                <Switch label="Autoriser le téléchargement" defaultChecked />
                <Switch label="Lien expiré" disabled />
              </div>
            </Row>
            <Row label="Filtres">
              <Chip
                tone="place"
                icon={<MapPin />}
                onClick={() => setPlaceFilter((v) => !v)}
                selected={placeFilter}
              >
                Japon
              </Chip>
              <Chip tone="person" icon={<User />} onClick={() => undefined}>
                Camille
              </Chip>
              <Chip tone="neutral" onClick={() => undefined}>
                Vidéos
              </Chip>
            </Row>
            <Row label="Progression">
              <div className={styles.progress}>
                <ProgressBar label="Envoi de 100 photos" value={progress} />
                <Text variant="caption" tone="secondary">
                  {Math.round(progress * 100)} % · 42 sur 100
                </Text>
                <Button size="sm" onClick={() => setProgress((p) => (p >= 1 ? 0 : Math.min(1, p + 0.2)))}>
                  Avancer
                </Button>
              </div>
              <div className={styles.progress}>
                <ProgressBar label="Analyse en cours" />
                <Spinner label="Chargement" />
              </div>
            </Row>
            <Row label="Fenêtres">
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
              <Tooltip content="Une info-bulle discrète">
                <Button variant="ghost">Survolez-moi</Button>
              </Tooltip>
            </Row>
          </div>
        </Surface>
      </Section>

      <Section
        title="Miniatures"
        hint="Angles légèrement arrondis ; cliquez pour sélectionner (mode sélection)."
      >
        <div className={styles.thumbs}>
          {THUMBS.map((thumb, i) => (
            <Thumbnail
              key={thumb.src}
              {...thumb}
              selected={selected.has(i)}
              onClick={() =>
                setSelected((s) => {
                  const next = new Set(s);
                  if (next.has(i)) next.delete(i);
                  else next.add(i);
                  return next;
                })
              }
            />
          ))}
        </div>
      </Section>

      <Section
        title="Personnes"
        hint="Visages détectés par Immich : rangée de recherche par personne, filtre, pastille. Cliquez pour filtrer."
      >
        <div className={styles.people} role="group" aria-label="Filtrer par personne">
          {PEOPLE.map((person) => {
            const on = people.has(person.name);
            return (
              <button
                key={person.name}
                type="button"
                aria-pressed={on}
                className={styles.person}
                onClick={() =>
                  setPeople((current) => {
                    const next = new Set(current);
                    if (on) next.delete(person.name);
                    else next.add(person.name);
                    return next;
                  })
                }
              >
                <Avatar name={person.name} src={person.src} size="lg" selected={on} />
                <Text variant="caption" tone={on ? 'primary' : 'secondary'}>
                  {person.name || 'Sans nom'}
                </Text>
              </button>
            );
          })}
        </div>
        <div className={styles.rows}>
          <div className={styles.row}>
            <Text variant="caption" tone="secondary" className={styles.rowLabel}>
              Tailles
            </Text>
            <div className={styles.rowItems}>
              <Avatar name="Camille Martin" src={t28} size="xl" />
              <Avatar name="Camille Martin" src={t28} size="lg" />
              <Avatar name="Camille Martin" src={t28} size="md" />
              <Avatar name="Camille Martin" src={t28} size="sm" />
              <Avatar name="Léo Bernard" size="md" />
            </div>
          </div>
          <div className={styles.row}>
            <Text variant="caption" tone="secondary" className={styles.rowLabel}>
              Pastille
            </Text>
            <div className={styles.rowItems}>
              <Chip tone="person" icon={<Avatar name="Camille Martin" src={t28} size="sm" />}>
                Camille
              </Chip>
              <Chip tone="person" icon={<Avatar name="Léo Bernard" size="sm" />}>
                Léo
              </Chip>
            </div>
          </div>
        </div>
      </Section>

      <Section
        title="Navigation"
        hint="Barre latérale sur desktop, barre d’onglets en verre sur mobile (voir la photo)."
      >
        <div className={styles.navDemo}>
          <Sidebar aria-label="Exemple de barre latérale">
            <SidebarSection title="Bibliothèque">
              <SidebarItem icon={<Image />} label="Photos" active>
                <a href="#photos" />
              </SidebarItem>
              <SidebarItem icon={<Sparkle />} label="Souvenirs">
                <a href="#souvenirs" />
              </SidebarItem>
              <SidebarItem icon={<Heart />} label="Favoris" count={24}>
                <a href="#favoris" />
              </SidebarItem>
            </SidebarSection>
            <SidebarSection title="Albums">
              <SidebarItem icon={<Folder />} label="Voyages" count={23}>
                <a href="#voyages" />
              </SidebarItem>
              <SidebarItem icon={<Folder />} label="Famille" count={20}>
                <a href="#famille" />
              </SidebarItem>
            </SidebarSection>
          </Sidebar>
          <div className={styles.navContent}>
            <Text variant="largeTitle">Photos</Text>
            <Text tone="secondary">L’élément actif repose sur une surface légèrement éclairée.</Text>
          </div>
        </div>
      </Section>

      <Section
        title="Icônes Photos et Souvenirs — à choisir"
        hint="Photos : n° 2 retenue. Souvenirs : nouvelles étoiles, la n° 2 est appliquée pour l’instant. Dis-moi laquelle garder."
      >
        <div className={styles.rows}>
          {ICON_CANDIDATES.map((group) => (
            <div key={group.label} className={styles.row}>
              <Text variant="caption" tone="secondary" className={styles.rowLabel}>
                {group.label}
              </Text>
              <div className={styles.iconCandidates}>
                {group.options.map((option, index) => (
                  <figure key={option.name} className={styles.iconCandidate}>
                    <span className={styles.iconCandidateGlyph}>{option.icon}</span>
                    <figcaption>
                      <Text variant="caption" tone={option.current ? 'primary' : 'tertiary'}>
                        {index + 1}
                        {option.current ? ' · actuelle' : ''}
                      </Text>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Rayons, espacements, mouvement">
        <div className={styles.radii}>
          {[
            ['radius-thumb', 'Miniatures · 8'],
            ['radius-control', 'Contrôles · 12'],
            ['radius-card', 'Cartes · 16'],
            ['radius-panel', 'Panneaux · 22'],
          ].map(([token, label]) => (
            <div key={token} className={styles.radiusItem}>
              <div className={styles.radiusBox} style={{ borderRadius: `var(--${token})` }} />
              <Text variant="caption" tone="secondary">
                {label}
              </Text>
            </div>
          ))}
        </div>
        <div className={styles.spacing}>
          {[1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map((n) => (
            <div key={n} className={styles.spaceItem}>
              <div className={styles.spaceBar} style={{ width: `var(--space-${n})` }} />
              <Text variant="caption" tone="tertiary">
                {n * 4}
              </Text>
            </div>
          ))}
        </div>
        <Text variant="callout" tone="secondary">
          Transitions de 150 à 300 ms, ressorts doux ; tout est coupé si le système demande moins
          d’animations.
        </Text>
      </Section>

      <footer className={styles.footer}>
        <Text variant="caption" tone="tertiary">
          Photos d’exemple : Go Wild, Paul Jarvis, Jerry Adney, Vadim Sherbakov, Austin Neill et Luke Chesser
          sur Unsplash (licence Unsplash).
        </Text>
      </footer>
    </div>
  );
}
