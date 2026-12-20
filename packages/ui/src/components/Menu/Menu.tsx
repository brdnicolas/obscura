import { floatGap } from '../../tokens/tokens';
import { DropdownMenu } from 'radix-ui';
import { Search } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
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

export interface MenuSearchProps {
  value: string;
  onChange: (value: string) => void;
  /** Accessible name and placeholder. */
  label: string;
  /** Enter in the field (e.g. pick the first match). */
  onEnter?: () => void;
}

/**
 * A filter field at the top of a long menu (places…). It takes focus when the menu opens; typing
 * stays in the field, ↓ moves into the items, Escape still closes the menu.
 */
export function MenuSearch({ value, onChange, label, onEnter }: MenuSearchProps) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // After Radix has focused the menu itself.
    const frame = requestAnimationFrame(() => field.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className={styles.search}>
      <Search aria-hidden />
      <input
        ref={field}
        type="text"
        className={styles.searchInput}
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            e.currentTarget
              .closest('[role="menu"]')
              ?.querySelector<HTMLElement>('[role="menuitem"]')
              ?.focus();
          } else if (e.key === 'Enter') {
            e.preventDefault();
            onEnter?.();
          }
          // Keep the menu's type-ahead from taking the letters.
          e.stopPropagation();
        }}
      />
    </div>
  );
}

/** A quiet line in a menu, e.g. "no match". */
export function MenuNote({ children }: { children: ReactNode }) {
  return <div className={styles.note}>{children}</div>;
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
      {shortcut && (
        <span className={styles.shortcut} aria-hidden>
          {shortcut}
        </span>
      )}
    </DropdownMenu.Item>
  );
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className={styles.separator} />;
}
