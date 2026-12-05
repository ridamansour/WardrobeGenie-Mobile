/**
 * The five tabs, in the prototype's order: Genie · Outfits · Clothes · Shop ·
 * Profile.
 *
 * Uses the JS tab navigator rather than the platform-native one so the bar can
 * carry the accent-tinted pill from the design system — the accent is a user
 * setting, which a native bar cannot follow.
 *
 * Each tab keeps its own navigation state, so moving between tabs and back
 * returns you where you were.
 */

import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import { TabBar } from '@/components/navigation/TabBar';

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.genie') }} />
      <Tabs.Screen name="outfits" options={{ title: t('tabs.outfits') }} />
      <Tabs.Screen name="clothes" options={{ title: t('tabs.clothes') }} />
      <Tabs.Screen name="shop" options={{ title: t('tabs.shop') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}
