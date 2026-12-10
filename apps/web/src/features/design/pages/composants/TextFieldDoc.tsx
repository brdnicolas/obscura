import { TextField } from '@obscura/ui';
import { Demo, DocPage, DocSection, DoDont, ImportLine, PropsTable } from '../../doc/Doc';
import s from '../pages.module.css';

export default function TextFieldDoc() {
  return (
    <DocPage
      title="TextField"
      lead="Un champ avec son libellé au-dessus, une aide en dessous, et un message d’erreur qui remplace l’aide."
      meta={<ImportLine names="TextField" />}
    >
      <DocSection id="apercu" title="Aperçu">
        <Demo
          className={s.fields}
          code={`<TextField label="Nom de l’album" placeholder="Voyages/Japon 2027/Tokyo" />
<TextField label="Mot de passe du lien" type="password" hint="Au moins 8 caractères" />
<TextField label="Expiration" defaultValue="31/02/2027" error="Cette date n’existe pas." />`}
        >
          <TextField label="Nom de l’album" placeholder="Voyages/Japon 2027/Tokyo" />
          <TextField label="Mot de passe du lien" type="password" hint="Au moins 8 caractères" />
          <TextField label="Expiration" defaultValue="31/02/2027" error="Cette date n’existe pas." />
        </Demo>
      </DocSection>

      <DocSection id="usage" title="Usage">
        <DoDont
          do={{
            preview: <TextField label="Nom de l’album" placeholder="Ex. Japon 2024" />,
            caption: 'Un libellé visible, un exemple dans le placeholder.',
          }}
          dont={{
            preview: <TextField label="Nom de l’album" hideLabel placeholder="Nom de l’album" />,
            caption: 'Le placeholder comme seul libellé : il disparaît à la saisie.',
          }}
        />
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            { name: 'label', type: 'string', required: true, description: 'Libellé, relié au champ.' },
            { name: 'hint', type: 'string', description: 'Aide sous le champ.' },
            {
              name: 'error',
              type: 'string',
              description: 'Erreur : remplace l’aide, passe le champ en aria-invalid.',
            },
            {
              name: 'hideLabel',
              type: 'boolean',
              default: 'false',
              description: 'Libellé réservé aux lecteurs d’écran.',
            },
            { name: '…', type: 'InputHTMLAttributes', description: 'Toutes les props d’un <input>.' },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
