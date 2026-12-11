import { describe, expect, it } from 'vitest';
import { detectLanguage, resources } from '.';

describe('i18n', () => {
  it('is French unless another language was chosen on this device', () => {
    expect(detectLanguage(null)).toBe('fr');
    expect(detectLanguage('en')).toBe('en');
    expect(detectLanguage('ja')).toBe('fr');
  });

  it('has the same keys in every language', () => {
    const keys = (obj: object, prefix = ''): string[] =>
      Object.entries(obj).flatMap(([k, v]) =>
        typeof v === 'object' ? keys(v as object, `${prefix}${k}.`) : [`${prefix}${k}`],
      );
    expect(keys(resources.en.translation).sort()).toEqual(keys(resources.fr.translation).sort());
  });
});
