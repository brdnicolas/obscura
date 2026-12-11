import { floatGap } from '../../tokens/tokens';
import { DropdownMenu } from 'radix-ui';
import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './Menu.module.css';

export const Menu = DropdownMenu.Root;
export const MenuTrigger = DropdownMenu.Trigger;

export function MenuContent({
  children,
  align = 'end',
  inset = 0,
  onCloseAutoFocus,
}: {
  children: ReactNode;
  align?: 'start' | 'center' | 'end';
  /**
   * How far the trigger sits inside its container (e.g. a button in a padded capsule). The menu is
   * then placed floatGap from the container's edge and aligned with it, not with the button.
   */
  inset?: number;
  /** Call `event.preventDefault()` to keep focus where an item put it (e.g. a field it opened). */
  onCloseAutoFocus?: (event: Event) => void;
}) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        className={styles.content}
        align={align}
        sideOffset={floatGap + inset}
        alignOffset={-inset}
        {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}
        collisionPadding={floatGap}
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  );
}

export interface MenuItemProps {
  icon?: ReactNode;
  children: ReactNode;
  onSelect?: () => void;
  destructive?: boolean;
  disabled?: boolean;
  shortcut?: string;
}

export function MenuItem({ icon, children, onSelect, destructive, disabled, shortcut }: MenuItemProps) {
  return (
    <DropdownMenu.Item
      className={cx(styles.item, destructive && styles.destructive)}
      {...(onSelect ? { onSelect } : {})}
      {...(disabled ? { disabled } : {})}
    >
      {icon}
      <span className={styles.label}>{children}</span>
      {shortcut && <span className={styles.shortcut}>{shortcut}</span>}
    </DropdownMenu.Item>
  );
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className={styles.separator} />;
}
