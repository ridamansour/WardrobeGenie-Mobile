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
      <Stack.Screen name="profile" options={{ title: t('settingsHub.personal') }} />
      <Stack.Screen name="plan" options={{ title: t('settingsHub.plan') }} />
      <Stack.Screen name="outfit-rules" options={{ title: t('settingsHub.outfitRules') }} />
      <Stack.Screen name="try-on" options={{ title: t('settingsHub.tryOn') }} />
      <Stack.Screen name="notifications" options={{ title: t('settingsHub.notifications') }} />
      <Stack.Screen name="usage" options={{ title: t('settingsHub.usage') }} />
      <Stack.Screen name="security" options={{ title: t('settingsHub.security') }} />
      <Stack.Screen name="privacy" options={{ title: t('settingsHub.privacy') }} />
      <Stack.Screen name="blocked" options={{ title: t('privacySettings.blocked') }} />
      <Stack.Screen name="data" options={{ title: t('settingsHub.data') }} />
      <Stack.Screen name="ads" options={{ title: t('settingsHub.ads') }} />
      <Stack.Screen name="help" options={{ title: t('settingsHub.help') }} />
      <Stack.Screen name="about" options={{ title: t('settingsHub.about') }} />
      <Stack.Screen name="models" options={{ title: t('models.title') }} />
    </Stack>
  );
}
