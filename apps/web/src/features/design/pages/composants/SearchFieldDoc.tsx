import { SearchField } from '@obscura/ui';
import { Demo, DocPage, DocSection, ImportLine, PropsTable, SpecList } from '../../doc/Doc';
import s from '../pages.module.css';

export default function SearchFieldDoc() {
  return (
    <DocPage
      title="SearchField"
      lead="La recherche, en pilule de verre de 44 px. Elle flotte au-dessus de la grille et s’ouvre aussi avec ⌘K."
      meta={<ImportLine names="SearchField" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          background="photo"
          minHeight={240}
          code={`<SearchField label="Rechercher « plage au coucher du soleil »" shortcut="⌘K" />`}
        >
          <SearchField label="Rechercher « plage au coucher du soleil »" shortcut="⌘K" className={s.wide} />
        </Demo>
        <Demo>
          <SearchField label="Rechercher un album" className={s.wide} />
        </Demo>
      </DocSection>

      <DocSection id="comportement" title="Comportement">
        <SpecList
          items={[
            {
              term: 'Libellé',
              detail:
                'Sert de placeholder et de nom accessible. Donner un exemple de recherche en langage naturel.',
            },
            { term: 'Raccourci', detail: 'Affiché à droite ; le raccourci lui-même est géré par l’écran.' },
            { term: 'Focus', detail: 'L’anneau entoure toute la pilule, pas seulement le texte.' },
          ]}
        />
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            { name: 'label', type: 'string', required: true, description: 'Nom accessible et placeholder.' },
            { name: 'shortcut', type: 'string', description: 'Raccourci affiché, ex. « ⌘K ».' },
            { name: '…', type: 'InputHTMLAttributes', description: 'Props d’un <input type="search">.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
