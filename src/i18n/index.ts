/**
 * i18next setup.
 *
 * Initialised synchronously at import time with the phone's language, so the
 * very first render already has strings — no flash of raw keys. The stored
 * preference is applied afterwards by `useLanguageSync`, which also keeps the
 * layout direction in step.
 *
 * The app runs its own instance rather than i18next's shared default one, so
 * nothing else in the dependency tree can reconfigure our translations behind
 * our back. `initReactI18next` registers this instance as the one
 * `useTranslation` reads, so components need no provider.
 */

import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import ar from './locales/ar.json';
import en from './locales/en.json';
import {
  FALLBACK_LANGUAGE,
  normalizeLanguage,
  SUPPORTED_LANGUAGES,
  type Language,
} from './direction';

export const resources = {
  en: { translation: en },
  ar: { translation: ar },
} as const;

/** The phone's preferred language, narrowed to one the app ships. */
export function getDeviceLanguage(): Language {
  const locale = getLocales()[0];
  return normalizeLanguage(locale?.languageCode ?? locale?.languageTag);
}

/** The app's i18next instance. Import this, never `i18next` itself. */
export const i18n = createInstance();

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    lng: getDeviceLanguage(),
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    // Keys are namespaced by the dots in our JSON, e.g. "clothes.title".
    defaultNS: 'translation',
    interpolation: {
      // React already escapes everything it renders.
      escapeValue: false,
    },
    returnNull: false,
  });
}

export default i18n;
