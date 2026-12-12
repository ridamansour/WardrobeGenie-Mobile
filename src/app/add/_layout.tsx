/**
 * Adding clothes: a modal stack over the tabs.
 *
 * Modal because it is a task with a beginning and an end, and because the
 * two steps share a batch — leaving halfway should feel like abandoning a
 * form, not like navigating somewhere.
 */

import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { fontFamily } from '@/theme/tokens';

export default function AddLayout() {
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
      <Stack.Screen name="index" options={{ title: t('addItem.title') }} />
      <Stack.Screen name="capture" options={{ title: t('addItem.addPhoto') }} />
      <Stack.Screen name="review" options={{ title: t('addItem.checkAndSave') }} />
    </Stack>
  );
}
