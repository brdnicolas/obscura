import { cx } from '../../lib/cx';
import styles from './Progress.module.css';

export interface ProgressBarProps {
  label: string;
  /** 0 to 1. Omit for an indeterminate bar. */
  value?: number;
  className?: string;
}

export function ProgressBar({ label, value, className }: ProgressBarProps) {
  const percent = value === undefined ? undefined : Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cx(styles.track, className)}
    >
      <div
        className={cx(styles.bar, percent === undefined && styles.indeterminate)}
        style={percent === undefined ? undefined : { width: `${percent}%` }}
      />
    </div>
  );
}

export function Spinner({ label, size = 20 }: { label: string; size?: number }) {
  return (
    <span role="status" aria-label={label} className={styles.spinner} style={{ width: size, height: size }} />
  );
}
