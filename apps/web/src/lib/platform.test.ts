import { describe, expect, it } from 'vitest';
import { shortcutLabel } from './platform';

describe('shortcutLabel', () => {
  it('says ⌘ on Apple devices and Ctrl elsewhere', () => {
    expect(shortcutLabel('K', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('⌘K');
    expect(shortcutLabel('K', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('Ctrl K');
    expect(shortcutLabel('K', 'Mozilla/5.0 (X11; Linux x86_64)')).toBe('Ctrl K');
  });
});
