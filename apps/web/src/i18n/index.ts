import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import fr from './locales/fr.json';

export const resources = { fr: { translation: fr }, en: { translation: en } } as const;
export type Language = keyof typeof resources;
export const LANGUAGES = Object.keys(resources) as Language[];

const LANGUAGE_KEY = 'obscura.lang';

/**
 * French by default: the owner's app is French. English (or French) only when chosen explicitly,
 * saved on this device; browser preferences are ignored (an English-first macOS made it English).
 */
export function detectLanguage(saved: string | null = readSaved()): Language {
  return LANGUAGES.includes(saved as Language) ? (saved as Language) : 'fr';
}

function readSaved(): string | null {
  try {
    return localStorage.getItem(LANGUAGE_KEY);
  } catch {
    return null;
  }
}

export async function initI18n(lng: Language = detectLanguage()) {
  await i18n.use(initReactI18next).init({
    resources,
    lng,
    fallbackLng: 'fr',
    interpolation: { escapeValue: false },
  });
  document.documentElement.lang = lng;
  return i18n;
}
