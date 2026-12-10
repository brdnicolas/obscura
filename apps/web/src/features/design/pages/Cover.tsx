import { Avatar, Button, Chip, Glass, SearchField, Switch } from '@obscura/ui';
import { Link } from '@tanstack/react-router';
import { ArrowRight, MapPin } from 'lucide-react';
import hero from '../assets/hero.jpg';
import t16 from '../assets/thumb-16.jpg';
import t28 from '../assets/thumb-28.jpg';
import t36 from '../assets/thumb-36.jpg';
import { DOCS, docsIn, SECTIONS } from '../registry';
import styles from './Cover.module.css';

const PRINCIPLES = [
  {
    title: 'Les photos d’abord',
    body: 'Noir profond, interface discrète. La couleur vient des images, jamais de l’interface.',
  },
  {
    title: 'Monochrome',
    body: 'Blanc pour l’action et la sélection, gris Apple pour le reste. Aucune couleur décorative.',
  },
  {
    title: 'Harmonie',
    body: 'Arrondis concentriques, marges égales, mouvements courts. Rien ne doit accrocher l’œil.',
  },
];

function SectionPreview({ id }: { id: string }) {
  if (id === 'fondations') {
    return (
      <div className={styles.previewPalette} aria-hidden>
        {[
          'surface-0',
          'surface-1',
          'surface-2',
          'surface-3',
          'control-selected',
          'text-secondary',
          'primary',
        ].map((token) => (
          <span key={token} style={{ background: `var(--${token})` }} />
        ))}
      </div>
    );
  }
  if (id === 'composants') {
    return (
      <div className={styles.previewComponents} aria-hidden inert>
        <Button variant="primary" size="sm">
          Importer
        </Button>
        <Chip icon={<MapPin />}>Kyoto</Chip>
        <Switch label="Activé" defaultChecked />
      </div>
    );
  }
  return (
    <div className={styles.previewPattern} style={{ backgroundImage: `url(${t16})` }} aria-hidden inert>
      <Glass level="regular" radius="pill" className={styles.previewPill}>
        <Avatar name="Camille" src={t28} size="sm" />
        <Avatar name="Léo" src={t36} size="sm" />
        <span>2 personnes</span>
      </Glass>
    </div>
  );
}

export function Cover() {
  const components = docsIn('composants').length;
  const foundations = docsIn('fondations').length;
  const patterns = docsIn('motifs').length;

  return (
    <div className={styles.cover}>
      <section className={styles.hero} style={{ backgroundImage: `url(${hero})` }}>
        <div className={styles.heroShade} />
        <SearchField label="Rechercher « Népal, avril 2024 »" shortcut="⌘K" className={styles.heroSearch} />
        <div className={styles.heroText}>
          <span className={styles.heroEyebrow}>Design system · v1</span>
          <h1 className={styles.heroTitle}>Obscura</h1>
          <p className={styles.heroLead}>
            Un front sombre et calme pour Immich, dans l’esprit d’Apple et de Trade Republic. Les photos sont
            la vedette, l’interface s’efface.
          </p>
          <div className={styles.heroActions}>
            <Button asChild variant="primary" size="lg">
              <Link to="/design/$section/$slug" params={{ section: 'fondations', slug: 'couleurs' }}>
                Commencer par les fondations
              </Link>
            </Button>
            <Button asChild variant="glass" size="lg">
              <Link to="/design/$section/$slug" params={{ section: 'composants', slug: 'button' }}>
                Voir les composants
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <div className={styles.body}>
        <section className={styles.figures} aria-label="En chiffres">
          {[
            [components, 'composants'],
            [foundations, 'fondations'],
            [patterns, 'motifs'],
            ['AA', 'contrastes testés'],
          ].map(([value, label]) => (
            <div key={label} className={styles.figure}>
              <span className={styles.figureValue}>{value}</span>
              <span className={styles.figureLabel}>{label}</span>
            </div>
          ))}
        </section>

        <section className={styles.block}>
          <h2 className={styles.blockTitle}>Principes</h2>
          <div className={styles.principles}>
            {PRINCIPLES.map((principle, index) => (
              <article key={principle.title} className={styles.principle}>
                <span className={styles.principleIndex}>{String(index + 1).padStart(2, '0')}</span>
                <h3>{principle.title}</h3>
                <p>{principle.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.block}>
          <h2 className={styles.blockTitle}>Explorer</h2>
          <div className={styles.sections}>
            {SECTIONS.map((section) => {
              const first = docsIn(section.id)[0];
              if (!first) return null;
              return (
                <Link
                  key={section.id}
                  to="/design/$section/$slug"
                  params={{ section: first.section, slug: first.slug }}
                  className={styles.sectionCard}
                >
                  <SectionPreview id={section.id} />
                  <div className={styles.sectionText}>
                    <h3>
                      {section.title} <ArrowRight aria-hidden />
                    </h3>
                    <p>{section.summary}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section className={styles.block}>
          <h2 className={styles.blockTitle}>Toutes les pages</h2>
          <div className={styles.index}>
            {SECTIONS.map((section) => (
              <div key={section.id} className={styles.indexGroup}>
                <span className={styles.indexGroupTitle}>{section.title}</span>
                {DOCS.filter((entry) => entry.section === section.id).map((entry) => (
                  <Link
                    key={entry.slug}
                    to="/design/$section/$slug"
                    params={{ section: entry.section, slug: entry.slug }}
                    className={styles.indexItem}
                  >
                    <span>{entry.title}</span>
                    <span className={styles.indexSummary}>{entry.summary}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </section>

        <footer className={styles.footer}>
          Tokens et composants : <code>packages/ui</code>. Décisions : ADR 0009. Photos d’exemple : Go Wild,
          Paul Jarvis, Jerry Adney, Vadim Sherbakov, Austin Neill et Luke Chesser sur Unsplash (licence
          Unsplash).
        </footer>
      </div>
    </div>
  );
}
