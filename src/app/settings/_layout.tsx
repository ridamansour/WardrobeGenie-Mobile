/**
 * Settings is a stack of its own: a short hub, then one page per topic.
 *
 * Headers are shown here (unlike the tabs, which draw their own titles) so
 * every topic page gets a back button without each screen building one.
 */

import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { fontFamily } from '@/theme/tokens';

export default function SettingsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.accentDeep,
        headerTitleStyle: { color: colors.ink, fontFamily: fontFamily.sans.bold },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: t('settings.title') }} />
      <Stack.Screen name="general" options={{ title: t('settingsGeneral.title') }} />
      <Stack.Screen name="account" options={{ title: t('settings.account') }} />
    </Stack>
  );
}
