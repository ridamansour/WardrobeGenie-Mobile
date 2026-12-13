/**
 * Settings › Notifications — which ones, and when.
 *
 * The master switch dims and disables everything under it rather than hiding
 * it, so turning it back on returns the user to exactly the choices they had.
 *
 * Notifications are sent by the service, which is not connected yet, so this
 * build sends none; the choices are kept for when it is, and the page says so.
 */

import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card, ListGroup, Screen, SegmentedControl, Text, ToggleRow } from '@/components/ui';
import { InsightCard, SettingsGroup } from '@/features/settings/SettingsBlocks';
import { usePreferencesStore } from '@/store/preferences-store';
import {
  MORNING_TIMES,
  type NotificationKind,
  type NotificationSettings,
} from '@/store/settings-types';
import { spacing } from '@/theme/tokens';

const GROUPS: { key: string; kinds: NotificationKind[] }[] = [
  { key: 'outfits', kinds: ['morning', 'weather'] },
  { key: 'friends', kinds: ['opinion', 'replies', 'plans'] },
  { key: 'shop', kinds: ['picks', 'drops'] },
  { key: 'tips', kinds: ['tips', 'news'] },
];

/** Kinds whose row carries an explanation, keyed to `notificationSettings.hint_*`. */
const HINTED: readonly NotificationKind[] = ['morning', 'weather', 'opinion', 'plans', 'picks', 'tips'];

export default function NotificationSettingsScreen() {
  const { t } = useTranslation();
  const settings = usePreferencesStore((state) => state.notifications);
  const update = usePreferencesStore((state) => state.update);

  const set = (patch: Partial<NotificationSettings>) => update('notifications', patch);
  const off = !settings.all;

  return (
    <Screen scroll underHeader>
      <InsightCard icon="bell">{t('notificationSettings.serviceNote')}</InsightCard>

      <SettingsGroup>
        <ListGroup>
          <ToggleRow
            title={t('notificationSettings.allow')}
            subtitle={settings.all ? t('notificationSettings.allowOn') : t('notificationSettings.allowOff')}
            value={settings.all}
            onValueChange={(all) => set({ all })}
          />
        </ListGroup>
      </SettingsGroup>

      <View style={off && styles.dimmed} pointerEvents={off ? 'none' : 'auto'}>
        {GROUPS.map((group) => (
          <SettingsGroup key={group.key} label={t(`notificationSettings.group_${group.key}`)}>
            <ListGroup>
              {group.kinds.map((kind) => (
                <ToggleRow
                  key={kind}
                  title={t(`notificationSettings.kind_${kind}`)}
                  subtitle={HINTED.includes(kind) ? t(`notificationSettings.hint_${kind}`) : undefined}
                  value={settings[kind]}
                  disabled={off}
                  onValueChange={(value) => set({ [kind]: value })}
                />
              ))}
            </ListGroup>
            {group.key === 'outfits' && settings.morning ? (
              <Card style={styles.card}>
                <Text variant="bodyStrong">{t('notificationSettings.morningTime')}</Text>
                <SegmentedControl
                  value={settings.morningTime}
                  onChange={(morningTime) => set({ morningTime })}
                  options={MORNING_TIMES.map((value) => ({ value, label: value }))}
                />
              </Card>
            ) : null}
          </SettingsGroup>
        ))}

        <SettingsGroup label={t('notificationSettings.quietHours')}>
          <ListGroup>
            <ToggleRow
              title={t('notificationSettings.quietHours')}
              subtitle={t('notificationSettings.quietHoursHint')}
              value={settings.quietHours}
              disabled={off}
              onValueChange={(quietHours) => set({ quietHours })}
            />
          </ListGroup>
        </SettingsGroup>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  dimmed: { opacity: 0.45 },
});
