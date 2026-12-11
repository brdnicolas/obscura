import { Check, Heart, Play } from 'lucide-react';
import { type ButtonHTMLAttributes, type CSSProperties, type Ref, useEffect, useState } from 'react';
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
  /** Width / height of the photo. */
  ratio?: number;
  /**
   * Show the whole photo at its proportions, centred in the square cell with its own corners
   * (the aspect-ratio grid of Photos), instead of filling the cell. Switching animates.
   */
  fit?: boolean;
  /** Image shown while the photo loads (e.g. a ThumbHash data URL). */
  placeholder?: string;
  ref?: Ref<HTMLButtonElement>;
}

/** The frame's size inside a square cell. Always explicit, so switching between the two animates. */
function frameSize(fit: boolean, ratio: number | undefined): CSSProperties {
  if (!fit || !ratio || !Number.isFinite(ratio)) return { width: '100%', height: '100%' };
  return ratio >= 1
    ? { width: '100%', height: `${100 / ratio}%` }
    : { width: `${ratio * 100}%`, height: '100%' };
}

/** A photo tile: lazy image with a soft placeholder, slightly rounded corners, selection ring. */
const RETRIES = 5;

export function Thumbnail({
  src,
  alt,
  duration,
  favorite,
  selected,
  ratio,
  fit = false,
  placeholder,
  className,
  ...props
}: ThumbnailProps) {
  const [loaded, setLoaded] = useState(false);
  // A photo just imported has no thumbnail yet (Immich makes it in the background): retry a few
  // times, 1 s then 2 s then 4 s…, with a cache-busting parameter, instead of staying grey.
  const [attempt, setAttempt] = useState(0);
  const [failedAt, setFailedAt] = useState<number>();
  useEffect(() => {
    if (failedAt === undefined || failedAt >= RETRIES) return;
    const timer = setTimeout(() => setAttempt(failedAt + 1), 1000 * 2 ** failedAt);
    return () => clearTimeout(timer);
  }, [failedAt]);
  const source = attempt === 0 ? src : `${src}${src.includes('?') ? '&' : '?'}retry=${attempt}`;
  const selecting = selected !== undefined;
  return (
    <button
      type="button"
      className={cx(styles.tile, fit && styles.fit, selected && styles.selected, className)}
      aria-pressed={selecting ? selected : undefined}
      {...props}
    >
      <span
        className={styles.frame}
        style={{
          ...frameSize(fit, ratio),
          ...(placeholder ? { backgroundImage: `url(${placeholder})` } : {}),
        }}
      >
        <img
          src={source}
          alt={alt}
          loading="lazy"
          decoding="async"
          draggable={false}
          className={cx(styles.image, loaded && styles.loaded)}
          onLoad={() => setLoaded(true)}
          onError={() => setFailedAt(attempt)}
        />
        {duration && (
          <span className={styles.badge}>
            <Play aria-hidden fill="currentColor" />
            {duration}
          </span>
        )}
        {favorite && <Heart className={styles.favorite} aria-hidden fill="currentColor" />}
        {selecting && <span className={styles.check}>{selected && <Check aria-hidden />}</span>}
      </span>
    </button>
  );
}
