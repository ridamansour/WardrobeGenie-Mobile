/**
 * Loads the two brand typefaces.
 *
 * Fraunces for headings, Figtree for everything you read or tap. Only the four
 * weights the type scale actually uses are imported, via subpath imports, so
 * the bundle does not carry the other fourteen cuts of each family.
 *
 * Arabic: neither family ships Arabic glyphs, so Arabic text falls through to
 * the platform's own Arabic font. That is intentional — a system Arabic face
 * renders far better than a Latin font's fallback box.
 */

import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Fraunces_500Medium } from '@expo-google-fonts/fraunces/500Medium';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { useFonts } from 'expo-font';

/** Keys here must match the names in `fontFamily` in `./tokens.ts`. */
export const APP_FONTS = {
  Fraunces_500Medium,
  Fraunces_600SemiBold,
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
} as const;

/**
 * Loads the brand fonts.
 *
 * @returns `[loaded, error]` — hold the splash screen until `loaded` is true,
 * otherwise text reflows noticeably as the faces swap in.
 */
export function useAppFonts() {
  return useFonts(APP_FONTS);
}
