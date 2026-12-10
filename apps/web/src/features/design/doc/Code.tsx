import { IconButton } from '@obscura/ui';
import { Check, Copy } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import styles from './doc.module.css';

const TOKEN =
  /(\/\/[^\n]*|\{\/\*.*?\*\/\}|"[^"]*"|'[^']*'|`[^`]*`|<\/?[A-Za-z][\w.]*|\/?>|\b[a-zA-Z][\w-]*(?==)|\b(?:import|from|export|const|return|function)\b)/g;

/** Tiny monochrome highlighter for JSX snippets: tags, props, strings, comments. */
function highlight(code: string): ReactNode[] {
  // With a capturing group, split() puts the matches at odd indices.
  return code.split(TOKEN).map((part, i) => {
    if (!part) return null;
    let kind: string | undefined;
    if (i % 2 === 1) {
      if (part.startsWith('//') || part.startsWith('{/*')) kind = styles.tComment;
      else if (/^["'`]/.test(part)) kind = styles.tString;
      else if (part.startsWith('<') || part.endsWith('>')) kind = styles.tTag;
      else if (/^(import|from|export|const|return|function)$/.test(part)) kind = styles.tKeyword;
      else kind = styles.tAttr;
    }
    return kind ? (
      <span key={i} className={kind}>
        {part}
      </span>
    ) : (
      part
    );
  });
}

export function Code({ code, className }: { code: string; className?: string | undefined }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <div className={[styles.code, className].filter(Boolean).join(' ')}>
      <pre>
        <code>{highlight(code.trim())}</code>
      </pre>
      <IconButton
        className={styles.copy}
        size="sm"
        label={copied ? 'Copié' : 'Copier le code'}
        icon={copied ? <Check /> : <Copy />}
        onClick={copy}
      />
    </div>
  );
}
