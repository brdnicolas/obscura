import type { PageRect } from './marquee';
import styles from './marquee.module.css';

/** The rectangle being dragged. */
export function MarqueeBox({ box }: { box: PageRect | null }) {
  if (!box) return null;
  return (
    <div
      className={styles.box}
      aria-hidden
      style={{ left: box.left, top: box.top, width: box.right - box.left, height: box.bottom - box.top }}
    />
  );
}
