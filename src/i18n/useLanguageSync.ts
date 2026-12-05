/**
 * Keeps i18next and the native layout direction in step with the stored
 * language preference.
 *
 * Mounted once, in the root layout. Switching to Arabic changes the strings
 * immediately; the left-to-right → right-to-left flip only lands on the next
 * launch, so this hook reports `restartRequired` and Settings › General shows
 * the note explaining that.
 */

import { useEffect } from 'react';

import { usePreferencesStore, type LanguagePreference } from '@/store/preferences-store';
import { applyDirection, isCurrentlyRTL, isRTLLanguage, type Language } from './direction';
import { getDeviceLanguage, i18n } from './index';

/** Resolves the "Phone default" option against the device's language list. */
export function resolveLanguage(preference: LanguagePreference): Language {
  return preference === 'system' ? getDeviceLanguage() : preference;
}

export type LanguageState = {
  /** The language actually in use right now. */
  language: Language;
  /** True while the native layout still disagrees with the chosen language. */
  restartRequired: boolean;
  /** Whether the app is currently *laid out* right to left. */
  isRTL: boolean;
};

export function useLanguageSync(): LanguageState {
  const preference = usePreferencesStore((state) => state.language);
  const language = resolveLanguage(preference);

  // `I18nManager.isRTL` is a constant read from the native side once, at
  // startup, and `forceRTL` does not change it — so comparing it with the
  // chosen language says exactly whether the running layout is stale. No state
  // needed: it is true from the moment the user switches until the next launch,
  // and false again after it.
  const layoutIsRTL = isCurrentlyRTL();
  const restartRequired = isRTLLanguage(language) !== layoutIsRTL;

  useEffect(() => {
    if (i18n.language !== language) {
      void i18n.changeLanguage(language);
    }

    // Writes the flag the native layer reads at launch. Deliberately an
    // effect: it touches a system outside React and must not run during render.
    applyDirection(language);
  }, [language]);

  return { language, restartRequired, isRTL: layoutIsRTL };
}
