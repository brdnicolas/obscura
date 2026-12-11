/**
 * Tokens needed in JavaScript (animations, virtualised layouts). CSS stays the source of truth
 * for everything visual; keep these values in sync with tokens.css.
 */
export const duration = { fast: 0.15, base: 0.22, slow: 0.3 } as const;

/** Soft springs for Motion: viewer zoom, sheets, stories. */
export const spring = {
  soft: { type: 'spring', stiffness: 320, damping: 32, mass: 1 },
  snappy: { type: 'spring', stiffness: 520, damping: 38, mass: 0.9 },
} as const;

/**
 * Gap between a trigger and what opens from it (menu, tooltip, popover, a card above a bar):
 * always --float-gap (12px), the same everywhere.
 */
export const floatGap = 12;

export const radius = { thumb: 8, control: 12, card: 16, panel: 22 } as const;

export const glassLevels = ['thin', 'regular', 'thick'] as const;
export type GlassLevel = (typeof glassLevels)[number];

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
