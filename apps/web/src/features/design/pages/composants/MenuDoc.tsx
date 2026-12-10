import { IconButton, Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@obscura/ui';
import { Download, MoreHorizontal, Plus, Share, Trash2 } from 'lucide-react';
import { Demo, DocPage, DocSection, ImportLine, PropsTable } from '../../doc/Doc';

export default function MenuDoc() {
  return (
    <DocPage
      title="Menu"
      lead="Les actions secondaires, derrière un bouton « … ». En verre épais, avec raccourcis et une zone destructive séparée."
      meta={<ImportLine names="Menu, MenuTrigger, MenuContent, MenuItem, MenuSeparator" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          minHeight={260}
          code={`<Menu>
  <MenuTrigger asChild>
    <IconButton label="Plus d’actions" icon={<MoreHorizontal />} tooltip={false} />
  </MenuTrigger>
  <MenuContent>
    <MenuItem icon={<Plus />}>Ajouter à un album</MenuItem>
    <MenuItem icon={<Download />} shortcut="⌘D">Télécharger l’original</MenuItem>
    <MenuSeparator />
    <MenuItem icon={<Trash2 />} destructive>Mettre à la corbeille</MenuItem>
  </MenuContent>
</Menu>`}
        >
          <Menu>
            <MenuTrigger asChild>
              <IconButton label="Plus d’actions" icon={<MoreHorizontal />} tooltip={false} variant="filled" />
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
        </Demo>
      </DocSection>

      <DocSection id="props" title="Props de MenuItem">
        <PropsTable
          rows={[
            {
              name: 'children',
              type: 'ReactNode',
              required: true,
              description: 'Libellé : un verbe à l’infinitif.',
            },
            { name: 'icon', type: 'ReactNode', description: 'Icône à gauche.' },
            { name: 'shortcut', type: 'string', description: 'Raccourci affiché à droite.' },
            {
              name: 'destructive',
              type: 'boolean',
              description: 'En rouge, toujours en dernier, après un séparateur.',
            },
            { name: 'onSelect', type: '() => void', description: 'Action.' },
            { name: 'disabled', type: 'boolean', description: 'Désactivé.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
