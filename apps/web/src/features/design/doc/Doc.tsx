/**
 * Building blocks of the design-system docs. Internal tooling: French only, outside i18n.
 */
import { Button, Text } from '@obscura/ui';
import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, Check, Code2, X } from 'lucide-react';
import {
  Children,
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  useState,
} from 'react';
import hero from '../assets/hero.jpg';
import { findDoc, neighbours, SECTIONS } from '../registry';
import { Code } from './Code';
import { contrastRatio, tokenValue } from './tokens';
import styles from './doc.module.css';

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

/* ------------------------------------------------------------------ Page */

interface DocSectionProps {
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}

/** A titled block of a page. Direct children of DocPage feed the "Sur cette page" index. */
export function DocSection({ id, title, description, children }: DocSectionProps) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <header className={styles.sectionHeader}>
        <Text variant="title2" as="h2" id={`${id}-title`}>
          <a
            href={`#${id}`}
            className={styles.anchor}
            onClick={(event) => {
              event.preventDefault();
              document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            {title}
          </a>
        </Text>
        {description && (
          <Text tone="secondary" className={styles.sectionLead}>
            {description}
          </Text>
        )}
      </header>
      {children}
    </section>
  );
}

interface DocPageProps {
  title: string;
  lead: ReactNode;
  /** e.g. the import line of a component. */
  meta?: ReactNode;
  children: ReactNode;
}

export function DocPage({ title, lead, meta, children }: DocPageProps) {
  const params = useParams({ strict: false });
  const entry = params.section && params.slug ? findDoc(params.section, params.slug) : undefined;
  const section = SECTIONS.find((s) => s.id === entry?.section);
  const { previous, next } = entry ? neighbours(entry) : {};

  const toc = Children.toArray(children)
    .filter(
      (child): child is ReactElement<DocSectionProps> => isValidElement(child) && child.type === DocSection,
    )
    .map((child) => ({ id: child.props.id, title: child.props.title }));

  return (
    <div className={styles.pageGrid}>
      <article className={styles.article}>
        <header className={styles.pageHeader}>
          {section && <span className={styles.eyebrow}>{section.title}</span>}
          <h1 className={styles.pageTitle}>{title}</h1>
          <Text tone="secondary" className={styles.pageLead}>
            {lead}
          </Text>
          {meta && <div className={styles.pageMeta}>{meta}</div>}
        </header>
        {children}
        {(previous || next) && (
          <nav className={styles.pager} aria-label="Pages voisines">
            {previous ? (
              <Link
                to="/design/$section/$slug"
                params={{ section: previous.section, slug: previous.slug }}
                className={styles.pagerLink}
              >
                <span className={styles.pagerHint}>
                  <ArrowLeft /> Précédent
                </span>
                <span className={styles.pagerTitle}>{previous.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link
                to="/design/$section/$slug"
                params={{ section: next.section, slug: next.slug }}
                className={cx(styles.pagerLink, styles.pagerNext)}
              >
                <span className={styles.pagerHint}>
                  Suivant <ArrowRight />
                </span>
                <span className={styles.pagerTitle}>{next.title}</span>
              </Link>
            )}
          </nav>
        )}
      </article>
      {toc.length > 1 && (
        <nav className={styles.toc} aria-label="Sur cette page">
          <span className={styles.tocTitle}>Sur cette page</span>
          {toc.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(event) => {
                event.preventDefault();
                document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              {item.title}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}

/** "import { Button } from '@obscura/ui'" line under a component title. */
export function ImportLine({ names }: { names: string }) {
  return <Code code={`import { ${names} } from '@obscura/ui';`} className={styles.importLine} />;
}

/* ------------------------------------------------------------------ Demo */

type DemoBackground = 'plain' | 'raised' | 'photo';

interface DemoProps {
  children: ReactNode;
  code?: string;
  background?: DemoBackground;
  /** Layout of the preview: centred row (default), column, or free (children position themselves). */
  layout?: 'row' | 'column' | 'free';
  minHeight?: number;
  className?: string | undefined;
}

/** Live preview in a frame, with its code one click away. */
export function Demo({
  children,
  code,
  background = 'plain',
  layout = 'row',
  minHeight,
  className,
}: DemoProps) {
  const [showCode, setShowCode] = useState(false);
  const style: CSSProperties = {
    ...(minHeight ? { minHeight } : {}),
    ...(background === 'photo' ? { backgroundImage: `url(${hero})` } : {}),
  };
  return (
    <div className={styles.demo}>
      <div
        className={cx(styles.preview, styles[`bg-${background}`], styles[`layout-${layout}`], className)}
        style={style}
      >
        {children}
      </div>
      {code && (
        <>
          <div className={styles.demoBar}>
            <Button
              size="sm"
              variant="ghost"
              icon={<Code2 />}
              aria-expanded={showCode}
              onClick={() => setShowCode((v) => !v)}
            >
              {showCode ? 'Masquer le code' : 'Voir le code'}
            </Button>
          </div>
          {showCode && <Code code={code} className={styles.demoCode} />}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Props */

export interface PropRow {
  name: string;
  type: string;
  default?: string;
  description: ReactNode;
  required?: boolean;
}

export function PropsTable({ rows }: { rows: PropRow[] }) {
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Prop</th>
            <th scope="col">Type</th>
            <th scope="col">Défaut</th>
            <th scope="col">Description</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <td>
                <code className={styles.propName}>
                  {row.name}
                  {row.required && <span className={styles.required}> *</span>}
                </code>
              </td>
              <td>
                <code className={styles.propType}>{row.type}</code>
              </td>
              <td>{row.default ? <code className={styles.propType}>{row.default}</code> : '—'}</td>
              <td className={styles.propDescription}>{row.description}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ Do / Don't */

interface Guideline {
  preview: ReactNode;
  caption: ReactNode;
  background?: DemoBackground;
}

export function DoDont({ do: good, dont: bad }: { do: Guideline; dont: Guideline }) {
  return (
    <div className={styles.doDont}>
      {[
        { item: good, ok: true },
        { item: bad, ok: false },
      ].map(({ item, ok }) => (
        <figure key={String(ok)} className={styles.guideline}>
          <div
            className={cx(styles.guidelinePreview, styles[`bg-${item.background ?? 'plain'}`])}
            style={item.background === 'photo' ? { backgroundImage: `url(${hero})` } : undefined}
          >
            {item.preview}
          </div>
          <figcaption className={styles.guidelineCaption}>
            <span className={cx(styles.verdict, ok ? styles.verdictDo : styles.verdictDont)}>
              {ok ? <Check /> : <X />}
              {ok ? 'À faire' : 'À éviter'}
            </span>
            <Text variant="callout" tone="secondary" as="span">
              {item.caption}
            </Text>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Bits */

/** Colour token tile with live value and, optionally, its contrast on a background token. */
export function Swatch({ token, on, note }: { token: string; on?: string; note?: string }) {
  const value = tokenValue(token);
  const ratio = on ? contrastRatio(value, tokenValue(on)) : undefined;
  return (
    <div className={styles.swatch}>
      <div className={styles.swatchColor} style={{ background: `var(--${token})` }}>
        {ratio !== undefined && (
          <span className={styles.swatchRatio} style={{ color: `var(--${on})` }}>
            {ratio.toFixed(1)}:1
          </span>
        )}
      </div>
      <code className={styles.swatchToken}>--{token}</code>
      <span className={styles.swatchValue}>{value}</span>
      {note && <span className={styles.swatchNote}>{note}</span>}
    </div>
  );
}

export function SwatchGrid({ children }: { children: ReactNode }) {
  return <div className={styles.swatchGrid}>{children}</div>;
}

/** Short callout for a rule worth remembering. */
export function Note({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <aside className={styles.note}>
      {title && <strong>{title}</strong>}
      <span>{children}</span>
    </aside>
  );
}

/** Two-column spec table (term → explanation), e.g. keyboard support. */
export function SpecList({ items }: { items: { term: ReactNode; detail: ReactNode }[] }) {
  return (
    <dl className={styles.specList}>
      {items.map((item, i) => (
        <div key={i} className={styles.specRow}>
          <dt>{item.term}</dt>
          <dd>{item.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className={styles.kbd}>{children}</kbd>;
}

/** Small label above a group of examples inside a section. */
export function Label({ children }: { children: ReactNode }) {
  return <span className={styles.label}>{children}</span>;
}

export function Stack({ children, gap = 'md' }: { children: ReactNode; gap?: 'sm' | 'md' | 'lg' }) {
  return <div className={cx(styles.stack, styles[`gap-${gap}`])}>{children}</div>;
}
