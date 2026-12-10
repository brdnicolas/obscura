import { Slot } from 'radix-ui';
import type { HTMLAttributes, ReactElement, ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './Sidebar.module.css';

export function Sidebar({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <nav className={cx(styles.sidebar, className)} {...props}>
      {children}
    </nav>
  );
}

export function SidebarSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className={styles.section}>
      {title && <p className={styles.sectionTitle}>{title}</p>}
      <ul className={styles.list}>{children}</ul>
    </div>
  );
}

export interface SidebarItemProps {
  icon: ReactNode;
  label: string;
  active?: boolean;
  count?: number;
  /** The link element, without children: `<Link to="/albums" />` or `<a href="…" />`. */
  children: ReactElement;
}

/** Navigation entry. The active one sits on a slightly lit surface, nothing more. */
export function SidebarItem({ icon, label, active, count, children }: SidebarItemProps) {
  return (
    <li>
      <Slot.Root
        className={cx(styles.item, active && styles.active)}
        aria-current={active ? 'page' : undefined}
      >
        <Slot.Slottable>{children}</Slot.Slottable>
        {icon}
        <span className={styles.label}>{label}</span>
        {count !== undefined && <span className={styles.count}>{count}</span>}
      </Slot.Root>
    </li>
  );
}
