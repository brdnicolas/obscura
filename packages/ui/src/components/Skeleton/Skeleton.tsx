import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../../lib/cx';
import styles from './Skeleton.module.css';

export interface SkeletonProps {
  className?: string | undefined;
  style?: CSSProperties;
  /** Round (avatars) instead of the default soft corners. */
  circle?: boolean;
}

/** A placeholder block shaped like the content it stands for. Hidden from screen readers. */
export function Skeleton({ className, style, circle = false }: SkeletonProps) {
  return (
    <span aria-hidden className={cx(styles.skeleton, circle && styles.circle, className)} style={style} />
  );
}

export interface SkeletonGroupProps {
  /** Read out by screen readers ("Chargement des albums"). */
  label: string;
  children: ReactNode;
  className?: string | undefined;
  as?: 'div' | 'ul';
}

/** Wraps a page's skeletons: one live, labelled loading region instead of many silent blocks. */
export function SkeletonGroup({ label, children, className, as: Tag = 'div' }: SkeletonGroupProps) {
  return (
    <Tag role="status" aria-label={label} aria-busy className={className}>
      {children}
    </Tag>
  );
}
