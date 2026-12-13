/**
 * Shop pages that open from the tab: one piece, and the whole wishlist.
 *
 * Headers are shown here, as in Settings, so both pages get a back button
 * without building one.
 */

import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';
import { fontFamily } from '@/theme/tokens';

export default function ShopLayout() {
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
      <Stack.Screen name="wishlist" options={{ title: t('shop.wishlist') }} />
      {/* The item page sets its own title once the piece has loaded. */}
      <Stack.Screen name="[id]" options={{ title: '' }} />
    </Stack>
  );
}
