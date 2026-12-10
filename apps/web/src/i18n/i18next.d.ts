import 'i18next';
import type fr from './locales/fr.json';

// Typed translation keys: t('albums.title') autocompletes, typos fail the typecheck.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof fr };
  }
}
