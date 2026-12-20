import { ContextMenu as Primitive } from 'radix-ui';
import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from '../Menu/Menu.module.css';

/**
 * A right-click menu, styled like `Menu`. Wrap the element (or a whole grid) in `ContextMenu` and
 * `ContextMenuTrigger asChild`; the content opens at the pointer.
 */
export const ContextMenu = Primitive.Root;
export const ContextMenuTrigger = Primitive.Trigger;

export function ContextMenuContent({
  children,
  onCloseAutoFocus,
}: {
  children: ReactNode;
  /** Call `event.preventDefault()` to keep focus where an item put it (e.g. a field it opened). */
  onCloseAutoFocus?: (event: Event) => void;
}) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        className={styles.content}
        collisionPadding={12}
        {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}
      >
        {children}
      </Primitive.Content>
    </Primitive.Portal>
  );
}

export interface ContextMenuItemProps {
  icon?: ReactNode;
  children: ReactNode;
  onSelect?: () => void;
  destructive?: boolean;
  disabled?: boolean;
  /** The same action's key, shown at the right (e.g. "⌘A"). */
  shortcut?: string;
}

export function ContextMenuItem({
  icon,
  children,
  onSelect,
  destructive,
  disabled,
  shortcut,
}: ContextMenuItemProps) {
  return (
    <Primitive.Item
      className={cx(styles.item, destructive && styles.destructive)}
      {...(onSelect ? { onSelect } : {})}
      {...(disabled ? { disabled } : {})}
    >
      {icon}
      <span className={styles.label}>{children}</span>
      {shortcut && (
        <span className={styles.shortcut} aria-hidden>
          {shortcut}
        </span>
      )}
    </Primitive.Item>
  );
}

export function ContextMenuSeparator() {
  return <Primitive.Separator className={styles.separator} />;
}

/** A quiet heading in a context menu, e.g. what was right-clicked. */
export function ContextMenuLabel({ children }: { children: ReactNode }) {
  return <Primitive.Label className={styles.note}>{children}</Primitive.Label>;
}
