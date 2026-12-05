/**
 * Puts the active theme on React context and keeps it in step with the three
 * preferences that shape it.
 *
 * Named `AppThemeProvider` so it never gets confused with the `ThemeProvider`
 * that expo-router re-exports from React Navigation. Both are mounted in
 * `src/app/_layout.tsx`: ours styles our components, theirs styles the
 * navigator chrome. `toNavigationTheme` keeps the two in agreement.
 */

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
// Expo Router 58 vendors React Navigation, so these come from expo-router
// rather than from a separate @react-navigation/native dependency.
import { DarkTheme, DefaultTheme, type Theme as NavigationTheme } from 'expo-router';

import { resolveScheme, usePreferencesStore } from '@/store/preferences-store';
import { buildTheme, type Theme, type ThemeColors } from './theme';
import { fontFamily } from './tokens';

const ThemeContext = createContext<Theme | null>(null);

export function AppThemeProvider({ children }: { children: ReactNode }) {
  // One selector per field: changing the accent must not re-render anything
  // that only reads the density, and vice versa.
  const preference = usePreferencesStore((state) => state.theme);
  const accent = usePreferencesStore((state) => state.accent);
  const density = usePreferencesStore((state) => state.density);
  const systemScheme = useColorScheme();

  const scheme = resolveScheme(preference, systemScheme);

  const theme = useMemo(
    () => buildTheme({ scheme, accent, density }),
    [scheme, accent, density],
  );

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

/**
 * The active theme.
 *
 * @throws if called outside `AppThemeProvider` — a silent fallback theme would
 * ship wrong colours to users instead of failing loudly in development.
 */
export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used inside <AppThemeProvider>.');
  }
  return theme;
}

/** Shorthand for the common case of needing colours only. */
export function useColors(): ThemeColors {
  return useTheme().colors;
}

/**
 * Translates our theme into the shape React Navigation expects, so headers,
 * card backgrounds and the default back-button tint follow the same tokens.
 */
export function toNavigationTheme(theme: Theme): NavigationTheme {
  const base = theme.isDark ? DarkTheme : DefaultTheme;

  return {
    ...base,
    dark: theme.isDark,
    colors: {
      ...base.colors,
      primary: theme.colors.accent,
      background: theme.colors.bg,
      card: theme.colors.surface,
      text: theme.colors.ink,
      border: theme.colors.line,
      notification: theme.colors.danger,
    },
    fonts: {
      regular: { fontFamily: fontFamily.sans.regular, fontWeight: '400' },
      medium: { fontFamily: fontFamily.sans.medium, fontWeight: '500' },
      bold: { fontFamily: fontFamily.sans.bold, fontWeight: '600' },
      heavy: { fontFamily: fontFamily.sans.heavy, fontWeight: '700' },
    },
  };
}
