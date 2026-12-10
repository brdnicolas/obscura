import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Guards the "WCAG AA for text" requirement directly on the token values. */
const css = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8');
const token = (name: string) => {
  const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'));
  if (!match?.[1]) throw new Error(`Token --${name} is not a hex colour`);
  return match[1];
};

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe('colour tokens', () => {
  const surfaces = ['surface-0', 'surface-1', 'surface-2'];
  const texts = ['text-primary', 'text-secondary', 'text-tertiary', 'accent-text', 'danger'];
  const tones = ['tone-place', 'tone-person', 'tone-album', 'tone-date', 'tone-favorite', 'tone-neutral'];

  for (const text of [...texts, ...tones]) {
    for (const surface of surfaces) {
      it(`${text} on ${surface} meets AA (4.5:1)`, () => {
        expect(contrast(token(text), token(surface))).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it('labels on the primary button meet AA', () => {
    expect(contrast(token('text-on-primary'), token('primary'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the accent fill is visible on dark surfaces (3:1 for UI components)', () => {
    for (const surface of surfaces)
      expect(contrast(token('accent'), token(surface))).toBeGreaterThanOrEqual(3);
  });
});
