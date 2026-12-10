import { Avatar as RadixAvatar } from 'radix-ui';
import { cx } from '../../lib/cx';
import { initials } from '../../lib/initials';
import styles from './Avatar.module.css';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarProps {
  /** Person's name: used for the alt text and the initials fallback. Empty for an unnamed face. */
  name: string;
  /** Face thumbnail URL (Immich `/people/:id/thumbnail`). */
  src?: string | undefined;
  size?: AvatarSize;
  /** Selected state, e.g. a person used as a search filter. */
  selected?: boolean;
  className?: string;
}

/** Round face avatar with an initials (or blank silhouette) fallback while loading or on error. */
export function Avatar({ name, src, size = 'md', selected, className }: AvatarProps) {
  return (
    <RadixAvatar.Root
      className={cx(styles.root, styles[size], selected && styles.selected, className)}
      data-slot="avatar"
      data-selected={selected || undefined}
    >
      {src && <RadixAvatar.Image className={styles.image} src={src} alt={name} />}
      <RadixAvatar.Fallback className={styles.fallback} aria-label={name || undefined}>
        {initials(name)}
      </RadixAvatar.Fallback>
    </RadixAvatar.Root>
  );
}
