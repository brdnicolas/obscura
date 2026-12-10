import { Sidebar, SidebarItem, SidebarSection, Text } from '@obscura/ui';
import { Folder, Heart, Image, ImageSparkles } from 'lucide-react';
import { Demo, DocPage, DocSection, ImportLine, PropsTable } from '../../doc/Doc';
import s from '../pages.module.css';

export default function SidebarDoc() {
  return (
    <DocPage
      title="Sidebar"
      lead="La navigation principale sur ordinateur. L’élément actif repose sur une surface plus claire ; les compteurs restent discrets."
      meta={<ImportLine names="Sidebar, SidebarSection, SidebarItem" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          layout="free"
          code={`<Sidebar aria-label="Navigation principale">
  <SidebarSection title="Bibliothèque">
    <SidebarItem icon={<Image />} label="Photos" active>
      <Link to="/" />
    </SidebarItem>
    <SidebarItem icon={<Heart />} label="Favoris" count={24}>
      <Link to="/favoris" />
    </SidebarItem>
  </SidebarSection>
</Sidebar>`}
        >
          <div className={s.navDemo}>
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
            <div className={s.navContent}>
              <Text variant="largeTitle">Photos</Text>
              <Text tone="secondary">12 482 photos</Text>
            </div>
          </div>
        </Demo>
      </DocSection>

      <DocSection id="props" title="Props de SidebarItem">
        <PropsTable
          rows={[
            { name: 'icon', type: 'ReactNode', required: true, description: 'Icône de 19 px.' },
            { name: 'label', type: 'string', required: true, description: 'Libellé.' },
            { name: 'active', type: 'boolean', description: 'Page courante (aria-current).' },
            { name: 'count', type: 'number', description: 'Compteur à droite.' },
            {
              name: 'children',
              type: 'ReactElement',
              required: true,
              description: 'Le lien, sans enfant : <Link to="…" /> ou <a href="…" />.',
            },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
