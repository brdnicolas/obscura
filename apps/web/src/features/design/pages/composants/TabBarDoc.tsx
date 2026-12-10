import { TabBar, TabBarItem } from '@obscura/ui';
import { Folder, Image, ImageSparkles, Search } from 'lucide-react';
import { Demo, DocPage, DocSection, ImportLine, PropsTable, SpecList } from '../../doc/Doc';
import s from '../pages.module.css';

export default function TabBarDoc() {
  return (
    <DocPage
      title="TabBar"
      lead="La navigation sur téléphone : une barre de verre qui flotte en bas de l’écran, au-dessus des photos."
      meta={<ImportLine names="TabBar, TabBarItem" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          background="photo"
          minHeight={260}
          className={s.tabBarStage}
          code={`<TabBar aria-label="Navigation principale">
  <TabBarItem icon={<Image />} label="Photos" active><Link to="/" /></TabBarItem>
  <TabBarItem icon={<Folder />} label="Albums"><Link to="/albums" /></TabBarItem>
  <TabBarItem icon={<ImageSparkles />} label="Souvenirs"><Link to="/souvenirs" /></TabBarItem>
  <TabBarItem icon={<Search />} label="Recherche"><Link to="/recherche" /></TabBarItem>
</TabBar>`}
        >
          <TabBar aria-label="Exemple de barre d’onglets" className={s.tabBar}>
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
        </Demo>
      </DocSection>

      <DocSection id="regles" title="Règles">
        <SpecList
          items={[
            { term: 'Onglets', detail: 'Quatre au plus : Photos, Albums, Souvenirs, Recherche.' },
            { term: 'Zone sûre', detail: 'Respecte env(safe-area-inset-bottom) sur iPhone.' },
            { term: 'Actif', detail: 'Icône et libellé en blanc ; les autres en gris.' },
          ]}
        />
      </DocSection>

      <DocSection id="props" title="Props de TabBarItem">
        <PropsTable
          rows={[
            { name: 'icon', type: 'ReactNode', required: true, description: 'Icône.' },
            { name: 'label', type: 'string', required: true, description: 'Libellé court sous l’icône.' },
            { name: 'active', type: 'boolean', description: 'Onglet courant.' },
            { name: 'children', type: 'ReactElement', required: true, description: 'Le lien, sans enfant.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
