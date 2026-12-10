import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../lib/cx';
import type { Tone } from '../../tokens/tokens';
import styles from './Chip.module.css';

export interface ChipProps extends HTMLAttributes<HTMLElement> {
  tone?: Tone;
  icon?: ReactNode;
  /** Makes the chip a button (e.g. a removable filter). */
  onClick?: () => void;
  selected?: boolean;
}

/** Pastel metadata pill: place, person, album, date… readable without shouting. */
export function Chip({
  tone = 'neutral',
  icon,
  onClick,
  selected,
  className,
  children,
  ...props
}: ChipProps) {
  const classes = cx(
    styles.chip,
    styles[tone],
    onClick && styles.interactive,
    selected && styles.selected,
    className,
  );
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
