import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { cx } from '../../lib/cx';
import { Tooltip } from '../Tooltip/Tooltip';
import styles from './IconButton.module.css';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Accessible name, also shown as a tooltip. Required: icon-only buttons need one. */
  label: string;
  icon: ReactNode;
  variant?: 'plain' | 'glass' | 'filled';
  size?: 'sm' | 'md' | 'lg';
  /** Toggle state, e.g. favourite on/off. */
  pressed?: boolean;
  tooltip?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({
  label,
  icon,
  variant = 'plain',
  size = 'md',
  pressed,
  tooltip = true,
  className,
  type,
  ...props
}: IconButtonProps) {
  const button = (
    <button
      type={type ?? 'button'}
      aria-label={label}
      aria-pressed={pressed}
      data-icon-button=""
      className={cx(styles.button, styles[variant], styles[size], pressed && styles.pressed, className)}
      {...props}
    >
      {icon}
    </button>
  );
  return tooltip ? <Tooltip content={label}>{button}</Tooltip> : button;
}
