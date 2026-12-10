import { RadioGroup } from 'radix-ui';
import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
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
  /** Use inside a glass panel or over a photo: recessed dark track, light pill. */
  glass?: boolean;
}

interface IndicatorBox {
  left: number;
  width: number;
}

/**
 * macOS-style segmented control. A single indicator slides under the active segment.
 * Keyboard (radio group): Tab reaches the active segment, arrow keys select the previous/next one.
 */
export function SegmentedControl<V extends string>({
  label,
  segments,
  value,
  onValueChange,
  glass,
}: SegmentedControlProps<V>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<IndicatorBox | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const active = root.querySelector<HTMLElement>('[data-state="checked"]');
      setBox(active ? { left: active.offsetLeft, width: active.offsetWidth } : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [value, segments]);

  // Arrow keys select, as in a macOS segmented control (Radix only moves focus here).
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    const index = segments.findIndex((segment) => segment.value === value);
    const next = segments[(index + step + segments.length) % segments.length];
    if (next && next.value !== value) onValueChange(next.value);
  };

  return (
    <RadioGroup.Root
      ref={rootRef}
      aria-label={label}
      orientation="horizontal"
      value={value}
      onValueChange={(next) => onValueChange(next as V)}
      onKeyDown={onKeyDown}
      className={cx(styles.root, glass && styles.glass)}
    >
      {box && (
        <span
          aria-hidden
          className={styles.indicator}
          style={{ transform: `translateX(${box.left}px)`, width: box.width }}
        />
      )}
      {segments.map((segment) => (
        <RadioGroup.Item
          key={segment.value}
          value={segment.value}
          aria-label={segment.ariaLabel}
          className={styles.item}
        >
          {segment.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
