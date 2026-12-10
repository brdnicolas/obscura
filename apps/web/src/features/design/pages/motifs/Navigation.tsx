import { Sidebar, SidebarItem, SidebarSection, TabBar, TabBarItem, Text } from '@obscura/ui';
import { Folder, Heart, Image, ImageSparkles, Search } from 'lucide-react';
import t16 from '../../assets/thumb-16.jpg';
import { DocPage, DocSection, SpecList } from '../../doc/Doc';
import m from './motifs.module.css';

export default function Navigation() {
  return (
    <DocPage
      title="Navigation"
      lead="Une barre latérale sur ordinateur, une barre d’onglets en verre sur téléphone. Les mêmes destinations, dans le même ordre."
    >
      <DocSection id="ordinateur" title="Ordinateur">
        <div className={m.desktop}>
          <Sidebar aria-label="Exemple de barre latérale">
            <SidebarSection title="Bibliothèque">
              <SidebarItem icon={<Image />} label="Photos" active>
                <a href="#photos" />
              </SidebarItem>
              <SidebarItem icon={<ImageSparkles />} label="Souvenirs">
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
          <div className={m.desktopContent}>
            <Text variant="largeTitle">Photos</Text>
            <Text tone="secondary">12 482 photos</Text>
          </div>
        </div>
      </DocSection>

      <DocSection id="telephone" title="Téléphone">
        <div className={m.phone} style={{ backgroundImage: `url(${t16})` }}>
          <TabBar aria-label="Exemple de barre d’onglets" className={m.phoneTabBar}>
            <TabBarItem icon={<Image />} label="Photos" active>
              <a href="#photos" />
            </TabBarItem>
            <TabBarItem icon={<Folder />} label="Albums">
              <a href="#albums" />
            </TabBarItem>
            <TabBarItem icon={<ImageSparkles />} label="Souvenirs">
              <a href="#souvenirs" />
            </TabBarItem>
            <TabBarItem icon={<Search />} label="Recherche">
              <a href="#recherche" />
            </TabBarItem>
          </TabBar>
        </div>
      </DocSection>

      <DocSection id="regles" title="Règles">
        <SpecList
          items={[
            {
              term: 'Destinations',
              detail:
                'Photos, Albums, Souvenirs, Recherche ; Favoris et albums épinglés en plus sur ordinateur.',
            },
            {
              term: 'Point de rupture',
              detail: '767 px : en dessous, la barre d’onglets remplace la barre latérale.',
            },
            { term: 'Icônes', detail: 'Image pour Photos, ImageSparkles pour Souvenirs (choix validés).' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
