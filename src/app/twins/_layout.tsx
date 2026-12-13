/**
 * Style twins: the list of people, then one page per person.
 *
 * Headers are shown here, as in Settings, so both pages get a back button
 * without building one.
 */

import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { fontFamily } from '@/theme/tokens';

export default function TwinsLayout() {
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
      <Stack.Screen name="index" options={{ title: t('twins.title') }} />
      {/* The profile sets its own title once it knows whose it is. */}
      <Stack.Screen name="[id]" options={{ title: '' }} />
    </Stack>
  );
}
