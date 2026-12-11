import { Skeleton, SkeletonGroup } from '@obscura/ui';

export interface GridSkeletonProps {
  label: string;
  /** The grid's own class (columns, gap), so the blocks land where the content will. */
  className: string | undefined;
  tileClassName?: string | undefined;
  count: number;
  circle?: boolean;
  /** Under each block, a short line (a name or a caption). */
  caption?: string | undefined;
}

/** A grid of skeleton blocks laid out by the real grid's class. */
export function GridSkeleton({ label, className, tileClassName, count, circle, caption }: GridSkeletonProps) {
  return (
    <SkeletonGroup as="ul" label={label} className={className}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <Skeleton className={tileClassName} circle={circle ?? false} />
          {caption && <Skeleton className={caption} />}
        </li>
      ))}
    </SkeletonGroup>
  );
}
