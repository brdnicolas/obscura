import type { HTMLAttributes, Ref } from 'react';
import { cx } from '../../lib/cx';
import styles from './Surface.module.css';

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  /** Elevation by tint, not by borders. */
  level?: 1 | 2 | 3;
  radius?: 'card' | 'panel';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  ref?: Ref<HTMLDivElement>;
}

export function Surface({ level = 1, radius = 'card', padding = 'md', className, ...props }: SurfaceProps) {
  return (
    <div
      className={cx(
        styles.surface,
        styles[`level${level}`],
        styles[radius],
        styles[`pad-${padding}`],
        className,
      )}
      {...props}
    />
  );
}
