/**
 * Public surface of the theme layer.
 *
 * Import from `@/theme` rather than reaching into the individual modules, so
 * the internals can move without touching every screen.
 */

export { AppThemeProvider, toNavigationTheme, useColors, useTheme } from './ThemeProvider';
export { useAppFonts } from './fonts';
export {
  ACCENTS,
  ACCENT_ORDER,
  BASE,
  DEFAULT_ACCENT,
  type AccentName,
  type AccentRamp,
  type BaseRamp,
  type ColorScheme,
} from './palettes';
export { buildTheme, type Theme, type ThemeColors } from './theme';
export {
  BUTTON_HEIGHT,
  CHIP_HEIGHT,
  DENSITY_SCALE,
  MIN_TOUCH_TARGET,
  TAB_BAR_HEIGHT,
  UNDO_TIMEOUT_MS,
  duration,
  fontFamily,
  hitSlopFor,
  nestedRadius,
  radius,
  spacing,
  typeScale,
  type Density,
  type TypeVariant,
} from './tokens';
export { textStyle, textStyles } from './typography';
