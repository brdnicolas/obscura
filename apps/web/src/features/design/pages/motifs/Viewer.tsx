import {
  Avatar,
  Glass,
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  SearchField,
  SegmentedControl,
  Text,
  type GlassLevel,
} from '@obscura/ui';
import {
  Aperture,
  Calendar,
  ChevronLeft,
  Download,
  Heart,
  Info,
  MapPin,
  MoreHorizontal,
  Plus,
  Share,
  Trash2,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import hero from '../../assets/hero.jpg';
import t28 from '../../assets/thumb-28.jpg';
import { DocPage, DocSection, SpecList } from '../../doc/Doc';
import m from './motifs.module.css';

export default function Viewer() {
  const [favorite, setFavorite] = useState(true);
  const [level, setLevel] = useState<GlassLevel>('regular');
  return (
    <DocPage
      title="Visionneuse"
      lead="Une photo plein écran, et autour d’elle uniquement du verre : barre d’outils, recherche, panneau d’informations. Tout est interactif."
    >
      <DocSection id="scene" title="Scène">
        <div className={m.stage} style={{ backgroundImage: `url(${hero})` }}>
          <Glass level={level} radius="pill" className={m.toolbar}>
            <IconButton label="Retour" icon={<ChevronLeft />} />
            <div className={m.toolbarTitle}>
              <Text variant="callout" as="span" className={m.strong}>
                12 avril 2024
              </Text>
              <Text variant="caption" tone="secondary" as="span">
                Namche Bazar · 10:42
              </Text>
            </div>
            <div className={m.toolbarActions}>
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
                  <MenuSeparator />
                  <MenuItem icon={<Trash2 />} destructive>
                    Mettre à la corbeille
                  </MenuItem>
                </MenuContent>
              </Menu>
            </div>
          </Glass>

          <SearchField label="Rechercher « plage au coucher du soleil »" shortcut="⌘K" className={m.search} />

          <Glass level="thick" className={m.infoPanel}>
            <ul className={m.metaList}>
              <li>
                <Calendar aria-hidden />
                <span>Vendredi 12 avril 2024 · 10:42</span>
              </li>
              <li>
                <MapPin aria-hidden />
                <span>
                  Namche Bazar, Népal
                  <span className={m.sub}>Album Voyages › Népal</span>
                </span>
              </li>
              <li>
                <Aperture aria-hidden />
                <span>
                  Sony α7 IV
                  <span className={m.sub}>24–70 mm · ƒ/8 · 1/500 s · ISO 100</span>
                </span>
              </li>
              <li>
                <Users aria-hidden />
                <span className={m.person}>
                  <Avatar name="Camille Martin" src={t28} size="sm" />
                  Camille
                </span>
              </li>
            </ul>
          </Glass>

          <Glass level="thin" radius="panel" className={m.levels}>
            <Text variant="caption" tone="secondary" className={m.levelsLabel}>
              Épaisseur du verre
            </Text>
            <SegmentedControl
              glass
              label="Épaisseur du verre"
              value={level}
              onValueChange={setLevel}
              segments={[
                { value: 'thin', label: 'Fin' },
                { value: 'regular', label: 'Normal' },
                { value: 'thick', label: 'Épais' },
              ]}
            />
          </Glass>
        </div>
      </DocSection>

      <DocSection id="composition" title="Composition">
        <SpecList
          items={[
            {
              term: 'Barre d’outils',
              detail: 'Glass regular en pilule : retour, date et lieu au centre, actions à droite.',
            },
            {
              term: 'Panneau d’infos',
              detail: 'Glass, métadonnées en lignes simples (icône grise + texte), comme Photos d’Apple.',
            },
            { term: 'Actions rares', detail: 'Dans le menu « … », la corbeille en dernier.' },
            {
              term: 'Clavier',
              detail: '← → photo précédente/suivante, I infos, F favori, Échap fermer (jalon 3).',
            },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
