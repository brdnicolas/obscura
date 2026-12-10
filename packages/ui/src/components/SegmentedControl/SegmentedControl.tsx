import { ToggleGroup } from 'radix-ui';
import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './SegmentedControl.module.css';

export interface Segment<V extends string> {
  value: V;
  label: ReactNode;
  /** Required when `label` is not text (icons). */
  ariaLabel?: string;
}

export interface SegmentedControlProps<V extends string> {
  label: string;
  segments: Segment<V>[];
  value: V;
  onValueChange: (value: V) => void;
  glass?: boolean;
}

export function SegmentedControl<V extends string>({
  label,
  segments,
  value,
  onValueChange,
  glass,
}: SegmentedControlProps<V>) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value}
      // Radix sends "" when the active item is clicked again: keep one segment selected.
      onValueChange={(next) => next && onValueChange(next as V)}
      className={cx(styles.root, glass && styles.glass)}
    >
      {segments.map((segment) => (
        <ToggleGroup.Item
          key={segment.value}
          value={segment.value}
          aria-label={segment.ariaLabel}
          className={styles.item}
        >
          {segment.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
