import type { HTMLAttributes, Ref } from 'react';
import { cx } from '../../lib/cx';
import type { GlassLevel } from '../../tokens/tokens';
import styles from './Glass.module.css';

export interface GlassProps extends HTMLAttributes<HTMLDivElement> {
  level?: GlassLevel;
  radius?: 'control' | 'panel' | 'pill';
  ref?: Ref<HTMLDivElement>;
}

/**
 * Liquid glass: blur, slight translucency and a light rim. Reserved for elements floating above
 * photos (viewer toolbar, search, mobile tab bar, menus) — never for reading surfaces.
 */
export function Glass({ level = 'regular', radius = 'panel', className, ...props }: GlassProps) {
  return <div className={cx(styles.glass, styles[level], styles[radius], className)} {...props} />;
}
