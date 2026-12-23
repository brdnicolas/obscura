import { describe, expect, it } from 'vitest';
import { springStep, swipeDirection } from './gestures';

describe('swipeDirection', () => {
  it('follows a flick or a long drag, and forgets a short or taken-back one', () => {
    expect(swipeDirection(-40, -900, 390)).toBe(1);
    expect(swipeDirection(40, 900, 390)).toBe(-1);
    expect(swipeDirection(-200, 0, 390)).toBe(1);
    expect(swipeDirection(-60, 0, 390)).toBe(0);
    expect(swipeDirection(-200, 900, 390)).toBe(0);
  });
});

describe('springStep', () => {
  it('settles on its target without swinging past it', () => {
    let s = { x: 0, v: 0 };
    for (let i = 0; i < 60; i++) {
      s = springStep(s.x, s.v, 400, 1 / 60);
      expect(s.x).toBeLessThanOrEqual(400);
    }
    expect(s.x).toBeCloseTo(400, 1);
  });
});
