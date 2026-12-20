import { Dialog as DialogPrimitive } from 'radix-ui';
import type { HTMLAttributes, ReactNode } from 'react';
import styles from './Dialog.module.css';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export interface DialogContentProps {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  /** Buttons, right-aligned at the bottom. */
  actions?: ReactNode;
  /** md: 420px confirmation (default). lg: 600px, e.g. a search palette. xl: 720px, a reference sheet. */
  size?: 'md' | 'lg' | 'xl';
}

/** Centred panel over a scrim. Focus is trapped and restored; Escape closes it. */
export function DialogContent({ title, description, children, actions, size = 'md' }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={styles.overlay} />
      <DialogPrimitive.Content
        className={size === 'md' ? styles.content : `${styles.content} ${styles[size]}`}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <DialogPrimitive.Title className={styles.title}>{title}</DialogPrimitive.Title>
        {description && (
          <DialogPrimitive.Description className={styles.description}>
            {description}
          </DialogPrimitive.Description>
        )}
        {children}
        {actions && <div className={styles.actions}>{actions}</div>}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export interface DialogPaletteProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible name, read by screen readers (not shown). */
  title: string;
  children: ReactNode;
}

/**
 * Liquid-glass panel near the top of the screen, over a light scrim that keeps the page visible: a
 * ⌘K palette (search). Same guarantees as DialogContent. Its content lays itself out; the panel
 * caps its height and the caller decides what scrolls.
 */
export function DialogPalette({ title, children, className, ...props }: DialogPaletteProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={styles.paletteScrim} />
      <DialogPrimitive.Content
        className={className ? `${styles.palette} ${className}` : styles.palette}
        aria-describedby={undefined}
        {...props}
      >
        <DialogPrimitive.Title className="visually-hidden">{title}</DialogPrimitive.Title>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export interface DialogFullscreenProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible name, read by screen readers (not shown). */
  title: string;
  children: ReactNode;
}

/**
 * Edge-to-edge black stage, e.g. the photo viewer. Same guarantees as DialogContent: focus trapped
 * and restored, Escape closes, page scroll locked. Its chrome (toolbars, panels) is up to the caller.
 */
export function DialogFullscreen({ title, children, className, ...props }: DialogFullscreenProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Content
        className={className ? `${styles.fullscreen} ${className}` : styles.fullscreen}
        aria-describedby={undefined}
        tabIndex={-1}
        // Focus the stage, not its first button: no tooltip pops up, and Escape closes at once.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement | null)?.focus();
        }}
        {...props}
      >
        <DialogPrimitive.Title className="visually-hidden">{title}</DialogPrimitive.Title>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
