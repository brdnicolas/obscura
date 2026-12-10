import { Check, Heart, Play } from 'lucide-react';
import { type ButtonHTMLAttributes, type Ref, useState } from 'react';
import { cx } from '../../lib/cx';
import styles from './Thumbnail.module.css';

export interface ThumbnailProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  src: string;
  /** Generated from date and place, e.g. "Photo, 3 April 2024, Tokyo". */
  alt: string;
  /** Video duration, e.g. "0:12". Shows a play badge. */
  duration?: string;
  favorite?: boolean;
  /** Undefined: not in selection mode. */
  selected?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** A photo tile: lazy image with a soft placeholder, slightly rounded corners, selection ring. */
export function Thumbnail({ src, alt, duration, favorite, selected, className, ...props }: ThumbnailProps) {
  const [loaded, setLoaded] = useState(false);
  const selecting = selected !== undefined;
  return (
    <button
      type="button"
      className={cx(styles.tile, selected && styles.selected, className)}
      aria-pressed={selecting ? selected : undefined}
      {...props}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        draggable={false}
        className={cx(styles.image, loaded && styles.loaded)}
        onLoad={() => setLoaded(true)}
      />
      {duration && (
        <span className={styles.badge}>
          <Play aria-hidden fill="currentColor" />
          {duration}
        </span>
      )}
      {favorite && <Heart className={styles.favorite} aria-hidden fill="currentColor" />}
      {selecting && <span className={styles.check}>{selected && <Check aria-hidden />}</span>}
    </button>
  );
}
