import { Thumbnail } from '@obscura/ui';
import { useState } from 'react';
import t10 from '../../assets/thumb-10.jpg';
import t16 from '../../assets/thumb-16.jpg';
import t28 from '../../assets/thumb-28.jpg';
import t36 from '../../assets/thumb-36.jpg';
import { Demo, DocPage, DocSection, ImportLine, PropsTable, SpecList } from '../../doc/Doc';
import s from '../pages.module.css';

export default function ThumbnailDoc() {
  const [selected, setSelected] = useState<Set<number>>(new Set([1]));
  const toggle = (i: number) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  return (
    <DocPage
      title="Thumbnail"
      lead="Une miniature de photo ou de vidéo, aux angles à peine arrondis. Elle s’ouvre au clic, ou se coche en mode sélection."
      meta={<ImportLine names="Thumbnail" />}
    >
      <DocSection
        id="apercu"
        title="Aperçu"
        description="Vidéo : durée en bas à droite. Favori : petit cœur en bas à gauche."
      >
        <Demo
          className={s.thumbs}
          code={`<Thumbnail src={src} alt="Photo, 4 avril 2024, Tokyo" />
<Thumbnail src={src} alt="…" favorite />
<Thumbnail src={src} alt="Vidéo, 9 avril 2024, Kyoto" duration="0:12" />`}
        >
          <Thumbnail src={t10} alt="Photo, 4 avril 2024, Tokyo" />
          <Thumbnail src={t16} alt="Photo, 5 avril 2024, Tokyo" favorite />
          <Thumbnail src={t28} alt="Vidéo, 9 avril 2024, Kyoto" duration="0:12" />
          <Thumbnail src={t36} alt="Photo, 10 avril 2024, Kyoto" />
        </Demo>
      </DocSection>

      <DocSection
        id="selection"
        title="Mode sélection"
        description="selected défini (true ou false) affiche la coche. Cliquez pour essayer."
      >
        <Demo
          className={s.thumbs}
          code={`<Thumbnail src={src} alt="…" selected={isSelected} onClick={toggle} />`}
        >
          {[t10, t16, t28, t36].map((src, i) => (
            <Thumbnail
              key={src}
              src={src}
              alt={`Photo ${i + 1}`}
              selected={selected.has(i)}
              onClick={() => toggle(i)}
            />
          ))}
        </Demo>
      </DocSection>

      <DocSection id="accessibilite" title="Accessibilité">
        <SpecList
          items={[
            {
              term: 'Texte alternatif',
              detail: 'Généré à partir du type, de la date et du lieu : « Photo, 3 avril 2024, Tokyo ».',
            },
            { term: 'Rôle', detail: 'Un bouton ; en mode sélection, aria-pressed indique l’état.' },
          ]}
        />
      </DocSection>

      <DocSection id="props" title="Props">
        <PropsTable
          rows={[
            { name: 'src', type: 'string', required: true, description: 'URL de la miniature (proxy BFF).' },
            { name: 'alt', type: 'string', required: true, description: 'Texte alternatif généré.' },
            { name: 'duration', type: 'string', description: 'Durée d’une vidéo, ex. « 0:12 ».' },
            { name: 'favorite', type: 'boolean', description: 'Affiche le cœur.' },
            {
              name: 'selected',
              type: 'boolean',
              description: 'Indéfini hors sélection ; true/false en mode sélection.',
            },
          ]}
        />
      </DocSection>
    </DocPage>
  );
}
