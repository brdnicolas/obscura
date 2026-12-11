import { Slot } from 'radix-ui';
import type { HTMLAttributes, ReactElement, ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './TabBar.module.css';

/** Mobile bottom navigation: a compact floating glass capsule, centred, above the iOS safe area. */
export function TabBar({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <nav className={cx(styles.bar, className)} {...props}>
      <ul className={styles.list}>{children}</ul>
    </nav>
  );
}

export interface TabBarItemProps {
  icon: ReactNode;
  label: string;
  active?: boolean;
  /** The link element, without children. */
  children: ReactElement;
}

export function TabBarItem({ icon, label, active, children }: TabBarItemProps) {
  return (
    <li>
      <Slot.Root
        className={cx(styles.item, active && styles.active)}
        aria-current={active ? 'page' : undefined}
      >
        <Slot.Slottable>{children}</Slot.Slottable>
        {icon}
        <span className={styles.label}>{label}</span>
      </Slot.Root>
    </li>
  );
}
