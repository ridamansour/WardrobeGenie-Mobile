/**
 * Root layout: the providers every screen depends on, in dependency order.
 *
 *   SafeAreaProvider   insets, needed by Screen and the tab bar
 *   AppThemeProvider   colours, which depend on stored preferences
 *   ThemeProvider      the navigator's own chrome, fed from our theme
 *
 * The splash screen is held until the brand fonts are loaded and preferences
 * have been read back from storage. Showing the UI first would mean a visible
 * font swap and a flash of the wrong theme.
 */

import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastHost } from '@/components/ui';
import { useAuthSync } from '@/features/auth/useAuthSync';
import '@/i18n';
import { useLanguageSync } from '@/i18n/useLanguageSync';
import { seedIfEmpty } from '@/db/seed';
import { applyRetention } from '@/features/settings/data-actions';
import { useHomeStore } from '@/store/home-store';
import { usePreferencesStore } from '@/store/preferences-store';
import { useWardrobeStore } from '@/store/wardrobe-store';
import { AppThemeProvider, toNavigationTheme, useAppFonts, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useAppFonts();
  const hasHydratedPreferences = usePreferencesStore((state) => state.hasHydrated);

  // A font that fails to load is not worth blocking the app for — the system
  // face is a reasonable fallback, so treat an error as "done loading".
  const ready = (fontsLoaded || fontError !== null) && hasHydratedPreferences;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <AppShell />
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * Lives inside AppThemeProvider so it can read the theme, and is where the
 * app's one-time startup work happens.
 */
function AppShell() {
  const theme = useTheme();
  const loadWardrobe = useWardrobeStore((state) => state.load);
  const loadHome = useHomeStore((state) => state.load);

  // Applies the stored language and keeps the layout direction in step.
  useLanguageSync();

  // Mirrors the signed-in Firebase user into the session store. A build with
  // no Firebase project reports "signed out" once and costs nothing.
  useAuthSync();

  useEffect(() => {
    // Seeding runs first and is a no-op unless EXPO_PUBLIC_SEED_ON_FIRST_RUN=1
    // is set and the wardrobe is empty, so the load below sees the final state
    // either way.
    void seedIfEmpty()
      .catch((error: unknown) => {
        console.warn('Seeding failed; starting with an empty wardrobe.', error);
      })
      .then(() =>
        // Old history goes before anything reads it, so the History list never
        // flashes rows the user asked not to keep.
        applyRetention(usePreferencesStore.getState().data.historyRetention).catch(() => 0),
      )
      .then(() => Promise.all([loadWardrobe(), loadHome()]));
  }, [loadWardrobe, loadHome]);

  return (
    <ThemeProvider value={toNavigationTheme(theme)}>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="garment" />
        <Stack.Screen name="settings" options={{ presentation: 'card' }} />
        <Stack.Screen name="shop" options={{ presentation: 'card' }} />
        <Stack.Screen name="twins" options={{ presentation: 'card' }} />
        <Stack.Screen name="select" options={{ presentation: 'card' }} />
        <Stack.Screen name="style-item" options={{ presentation: 'card' }} />
        <Stack.Screen name="plan" options={{ presentation: 'card' }} />
        <Stack.Screen name="results" options={{ presentation: 'card' }} />
        <Stack.Screen name="look" options={{ presentation: 'card' }} />
      </Stack>
      {/* Outside the Stack, so a toast survives navigating away. */}
      <ToastHost />
    </ThemeProvider>
  );
}
