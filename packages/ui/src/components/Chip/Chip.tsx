import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './Chip.module.css';

export interface ChipProps extends HTMLAttributes<HTMLElement> {
  icon?: ReactNode;
  /** Makes the chip a toggle button (e.g. a search filter). */
  onClick?: () => void;
  selected?: boolean;
}

/**
 * Neutral capsule for filters and tags, Apple / Trade Republic style: grey at rest,
 * white with a black label when selected. No per-category colours.
 */
export function Chip({ icon, onClick, selected, className, children, ...props }: ChipProps) {
  const classes = cx(styles.chip, onClick && styles.interactive, selected && styles.selected, className);
  if (onClick) {
    return (
      <button type="button" className={classes} onClick={onClick} aria-pressed={selected} {...props}>
        {icon}
        {children}
      </button>
    );
  }
  return (
    <span className={classes} {...props}>
      {icon}
      {children}
    </span>
  );
}
