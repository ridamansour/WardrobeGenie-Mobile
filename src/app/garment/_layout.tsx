/**
 * The garment stack: one piece of clothing, opened over the tabs.
 *
 * Shown as a stack rather than inside the Clothes tab so the tab's scroll
 * position and filters survive the trip, and so the detail screen gets a real
 * back button on both platforms.
 */

import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { fontFamily } from '@/theme/tokens';

export default function GarmentLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.accentDeep,
        headerTitleStyle: { color: colors.ink, fontFamily: fontFamily.sans.bold },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="[id]" options={{ title: t('garment.title') }} />
      <Stack.Screen
        name="new"
        options={{ title: t('addItem.manualTitle'), presentation: 'modal' }}
      />
    </Stack>
  );
}
