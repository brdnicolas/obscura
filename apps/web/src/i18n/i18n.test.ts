import { describe, expect, it } from 'vitest';
import { detectLanguage, resources } from '.';

describe('i18n', () => {
  it('picks the first supported browser language', () => {
    expect(detectLanguage(['de-DE', 'fr-CA', 'en'])).toBe('fr');
    expect(detectLanguage(['en-GB'])).toBe('en');
    expect(detectLanguage(['ja'])).toBe('en');
  });

  it('has the same keys in every language', () => {
    const keys = (obj: object, prefix = ''): string[] =>
      Object.entries(obj).flatMap(([k, v]) =>
        typeof v === 'object' ? keys(v as object, `${prefix}${k}.`) : [`${prefix}${k}`],
      );
    expect(keys(resources.en.translation).sort()).toEqual(keys(resources.fr.translation).sort());
  });
});
