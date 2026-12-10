import { Switch } from '@obscura/ui';
import { Demo, DocPage, DocSection, ImportLine, PropsTable } from '../../doc/Doc';
import s from '../pages.module.css';

export default function SwitchDoc() {
  return (
    <DocPage
      title="Switch"
      lead="Un interrupteur pour un réglage qui prend effet tout de suite. Blanc quand il est activé."
      meta={<ImportLine names="Switch" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          className={s.switches}
          code={`<Switch label="Autoriser le téléchargement" defaultChecked />
<Switch label="Afficher les métadonnées" />
<Switch label="Lien expiré" disabled />`}
        >
          <Switch label="Autoriser le téléchargement" defaultChecked />
          <Switch label="Afficher les métadonnées" />
          <Switch label="Lien expiré" disabled />
        </Demo>
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            {
              name: 'label',
              type: 'string',
              required: true,
              description: 'Libellé à gauche, relié à l’interrupteur.',
            },
            { name: 'checked', type: 'boolean', description: 'État contrôlé.' },
            { name: 'defaultChecked', type: 'boolean', description: 'État initial non contrôlé.' },
            {
              name: 'onCheckedChange',
              type: '(checked: boolean) => void',
              description: 'Appelé à chaque bascule.',
            },
            { name: 'disabled', type: 'boolean', description: 'Désactivé.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
