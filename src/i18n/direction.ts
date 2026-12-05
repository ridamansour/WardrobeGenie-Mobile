/**
 * Writing direction.
 *
 * React Native lays out right-to-left only when `I18nManager.isRTL` is true,
 * and that flag is read by the native layer when the app starts. Flipping it
 * therefore takes effect on the next launch, not immediately — so the UI has to
 * say so rather than appear broken. Settings › General shows a "restart to
 * finish" note whenever {@link applyDirection} reports `restartRequired`.
 *
 * Write layout styles with `start`/`end` (never `left`/`right`) and the whole
 * tree mirrors itself once the flag is on. Things that must NOT mirror — a
 * clock face, a media scrubber, a chart's time axis — should pin `left`/`right`
 * explicitly.
 */

import { I18nManager } from 'react-native';

export type Direction = 'ltr' | 'rtl';

/** Languages the app ships. Add a locale here and in `./locales`. */
export const SUPPORTED_LANGUAGES = ['en', 'ar'] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const FALLBACK_LANGUAGE: Language = 'en';

/** Languages written right to left. */
const RTL_LANGUAGES = new Set<Language>(['ar']);

/** Each language's own name, shown in the picker (never translated). */
export const LANGUAGE_LABELS: Record<Language, string> = {
  en: 'English',
  ar: 'العربية',
};

export function directionOf(language: Language): Direction {
  return RTL_LANGUAGES.has(language) ? 'rtl' : 'ltr';
}

export function isRTLLanguage(language: Language): boolean {
  return directionOf(language) === 'rtl';
}

/** True if the running app is currently laid out right to left. */
export function isCurrentlyRTL(): boolean {
  return I18nManager.isRTL;
}

/**
 * Narrows an arbitrary locale tag to a language the app supports.
 * Matches on the primary subtag, so `ar-PS`, `ar-EG` and `ar` all give `ar`.
 */
export function normalizeLanguage(tag: string | null | undefined): Language {
  if (!tag) return FALLBACK_LANGUAGE;
  const primary = tag.toLowerCase().split(/[-_]/)[0];
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(primary)
    ? (primary as Language)
    : FALLBACK_LANGUAGE;
}

/**
 * Lines the native layout direction up with a language.
 *
 * @returns `restartRequired: true` when the flag had to change, meaning the
 * current screen is still laid out the old way until the app restarts.
 */
export function applyDirection(language: Language): { restartRequired: boolean } {
  const shouldBeRTL = isRTLLanguage(language);

  // Without this, Android ignores forceRTL entirely.
  I18nManager.allowRTL(true);

  if (I18nManager.isRTL === shouldBeRTL) {
    return { restartRequired: false };
  }

  I18nManager.forceRTL(shouldBeRTL);
  return { restartRequired: true };
}
