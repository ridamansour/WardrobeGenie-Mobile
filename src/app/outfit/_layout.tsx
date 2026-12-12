/**
 * The outfit stack: one saved look, opened over the tabs.
 *
 * A stack rather than a screen inside the Outfits tab, for the same reason the
 * garment stack is one: the tab's segment, board filter and scroll position
 * are all state the user chose, and going to look at a look should not throw
 * any of it away.
 */

import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { fontFamily } from '@/theme/tokens';

export default function OutfitLayout() {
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
      <Stack.Screen name="[id]" options={{ title: t('outfitDetail.title') }} />
    </Stack>
  );
}
