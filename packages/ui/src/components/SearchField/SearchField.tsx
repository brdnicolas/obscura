import { Search } from 'lucide-react';
import type { InputHTMLAttributes, Ref } from 'react';
import { cx } from '../../lib/cx';
import styles from './SearchField.module.css';

export interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  /** Keyboard shortcut hint, e.g. "⌘K". */
  shortcut?: string;
  ref?: Ref<HTMLInputElement>;
}

/** Floating search bar (liquid glass), meant to sit above content. */
export function SearchField({ label, shortcut, className, ...props }: SearchFieldProps) {
  return (
    <div className={cx(styles.wrapper, className)}>
      <Search className={styles.icon} aria-hidden />
      <input type="search" aria-label={label} placeholder={label} className={styles.input} {...props} />
      {shortcut && (
        <kbd className={styles.kbd} aria-hidden>
          {shortcut}
        </kbd>
      )}
    </div>
  );
}
