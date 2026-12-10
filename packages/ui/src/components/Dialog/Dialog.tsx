import { Dialog as DialogPrimitive } from 'radix-ui';
import type { ReactNode } from 'react';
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
  /** md: 420px confirmation (default). lg: 600px, e.g. a search palette. */
  size?: 'md' | 'lg';
}

/** Centred panel over a scrim. Focus is trapped and restored; Escape closes it. */
export function DialogContent({ title, description, children, actions, size = 'md' }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={styles.overlay} />
      <DialogPrimitive.Content
        className={size === 'lg' ? `${styles.content} ${styles.lg}` : styles.content}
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
