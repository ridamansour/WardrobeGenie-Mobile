/**
 * Turns a named type variant into a React Native text style.
 *
 * React Native cannot synthesise a bold weight from a regular font file, so
 * each variant names a concrete font file via `fontFamily`. `fontWeight` is set
 * too, purely so the web build and any system-font fallback still look right.
 */

import type { TextStyle } from 'react-native';

import { fontFamily, typeScale, type TypeStyle, type TypeVariant } from './tokens';

/** Numeric weights matching the loaded font files, for web and fallbacks. */
const WEIGHT_VALUE: Record<TypeStyle['weight'], TextStyle['fontWeight']> = {
  regular: '400',
  medium: '500',
  bold: '600',
  heavy: '700',
};

/**
 * The style for one type variant, without any colour.
 *
 * Colour is deliberately left out: the caller supplies it from the theme, which
 * keeps this function free of theme state and safe to call at module scope.
 *
 * Built as a single object literal because React Native's `TextStyle` fields
 * are read-only — the optional parts are spread in conditionally rather than
 * assigned afterwards.
 *
 * @example
 * <Text style={[textStyle('heading'), { color: colors.ink }]}>Goals</Text>
 */
export function textStyle(variant: TypeVariant): TextStyle {
  // Widened to `TypeStyle` so the optional fields are readable on every
  // variant, not only the ones whose literal type happens to declare them.
  const spec: TypeStyle = typeScale[variant];

  return {
    fontFamily: fontFamily[spec.family][spec.weight],
    fontSize: spec.fontSize,
    lineHeight: spec.lineHeight,
    fontWeight: WEIGHT_VALUE[spec.weight],
    ...(spec.letterSpacing !== undefined && { letterSpacing: spec.letterSpacing }),
    ...(spec.uppercase === true && { textTransform: 'uppercase' as const }),
  };
}

/** Pre-built styles for every variant, so components avoid rebuilding them. */
export const textStyles = Object.fromEntries(
  (Object.keys(typeScale) as TypeVariant[]).map((variant) => [variant, textStyle(variant)]),
) as Record<TypeVariant, TextStyle>;
