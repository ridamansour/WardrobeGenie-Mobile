/**
 * Builds the concrete theme object handed to every component.
 *
 * A theme is the product of three independent user choices:
 *   1. light / dark        (Settings › General › Theme, default "System")
 *   2. accent colour       (Settings › General › Accent colour)
 *   3. comfortable / compact (Settings › General › Compact layout)
 *
 * Components never import colours directly — they read `useTheme().colors`, so
 * all three switches apply everywhere at once.
 */

import {
  ACCENTS,
  BASE,
  type AccentName,
  type AccentRamp,
  type BaseRamp,
  type ColorScheme,
} from './palettes';
import { DENSITY_SCALE, radius, spacing, type Density } from './tokens';

/** Every colour a component may use, flattened for ergonomics. */
export type ThemeColors = BaseRamp &
  AccentRamp & {
    /** Keyboard / screen-reader focus ring. WCAG 2.4.7. */
    focus: string;
  };

export type Theme = {
  scheme: ColorScheme;
  isDark: boolean;
  accentName: AccentName;
  density: Density;
  colors: ThemeColors;
  spacing: typeof spacing;
  radius: typeof radius;
  /**
   * Scales a vertical gap by the compact-layout setting.
   *
   * Only for whitespace *between* things. Never wrap a touch target, a font
   * size or a horizontal screen inset in this: compact layout shows more items,
   * it does not shrink what you tap or read.
   *
   * @example marginBottom: theme.gap(spacing.lg) // 16 → 12 when compact
   */
  gap: (value: number) => number;
};

export type ThemeInput = {
  scheme: ColorScheme;
  accent: AccentName;
  density: Density;
};

/**
 * Assembles a theme. Pure and cheap, but memoise it in the provider so that
 * `colors` keeps a stable identity between renders.
 */
export function buildTheme({ scheme, accent, density }: ThemeInput): Theme {
  const base = BASE[scheme];
  const ramp = ACCENTS[accent][scheme];
  const densityScale = DENSITY_SCALE[density];

  return {
    scheme,
    isDark: scheme === 'dark',
    accentName: accent,
    density,
    colors: { ...base, ...ramp, focus: ramp.accent },
    spacing,
    radius,
    gap: (value: number) => Math.round(value * densityScale),
  };
}
