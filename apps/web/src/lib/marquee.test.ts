import { describe, expect, it } from 'vitest';
import { intersects, rectBetween } from './marquee';

describe('marquee geometry', () => {
  it('builds a rectangle from two corners in any order, and tests overlap', () => {
    expect(rectBetween(50, 80, 10, 20)).toEqual({ left: 10, top: 20, right: 50, bottom: 80 });
    const tile = { left: 100, top: 100, right: 200, bottom: 200 };
    expect(intersects(rectBetween(0, 0, 150, 150), tile)).toBe(true);
    expect(intersects(rectBetween(0, 0, 100, 100), tile)).toBe(false);
    expect(intersects(rectBetween(210, 0, 300, 300), tile)).toBe(false);
  });
});
