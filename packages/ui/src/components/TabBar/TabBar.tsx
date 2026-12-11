import { Slot } from 'radix-ui';
import {
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { cx } from '../../lib/cx';
import styles from './TabBar.module.css';

interface IndicatorBox {
  left: number;
  width: number;
}

/**
 * Mobile bottom navigation: a compact floating glass capsule, centred, above the iOS safe area.
 * Tabs keep a fixed width and a pill slides under the active one, like the segmented control.
 */
export function TabBar({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  const listRef = useRef<HTMLUListElement>(null);
  const [box, setBox] = useState<IndicatorBox | null>(null);

  // Re-measured when the tabs change: the active tab follows the route.
  useLayoutEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const next = active ? { left: active.offsetLeft, width: active.offsetWidth } : null;
    setBox((current) => (current?.left === next?.left && current?.width === next?.width ? current : next));
  }, [children]);

  return (
    <nav className={cx(styles.bar, className)} {...props}>
      <ul ref={listRef} className={styles.list}>
        {box && (
          <li
            aria-hidden
            className={styles.indicator}
            style={{ width: box.width, transform: `translateX(${box.left}px)` }}
          />
        )}
        {children}
      </ul>
    </nav>
  );
}

export interface TabBarItemProps {
  icon: ReactNode;
  label: string;
  active?: boolean;
  /** Icon alone, the label kept for screen readers and the tooltip: for a bar shared with search. */
  iconOnly?: boolean;
  /** The link element, without children. */
  children: ReactElement;
}

export function TabBarItem({ icon, label, active, iconOnly, children }: TabBarItemProps) {
  return (
    <li className={styles.cell}>
      <Slot.Root
        className={cx(styles.item, iconOnly && styles.iconOnly, active && styles.active)}
        title={iconOnly ? label : undefined}
        aria-current={active ? 'page' : undefined}
      >
        <Slot.Slottable>{children}</Slot.Slottable>
        {icon}
        <span className={cx(styles.label, iconOnly && styles.hidden)}>{label}</span>
      </Slot.Root>
    </li>
  );
}
