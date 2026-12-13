/**
 * Settings › Usage & limits — what the Free plan allows and what is used.
 *
 * "This week" is counted from outfit history on the phone, so it is the user's
 * own record. The daily search meter shares its numbers with Genie and Profile
 * through `features/plan/limits`.
 */

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, ListGroup, ListRow, Screen, Text } from '@/components/ui';
import { historyCountsSince } from '@/db/repositories/outfits';
import type { OutfitState } from '@/db/types';
import {
  FREE_SEARCHES_PER_DAY,
  PLUS_TRY_ONS_PER_MONTH,
  SEARCHES_USED_TODAY,
} from '@/features/plan/limits';
import { SettingsGroup } from '@/features/settings/SettingsBlocks';
import { dayOffset } from '@/lib/dates';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** Hours until local midnight, when the daily allowance resets. */
function hoursToMidnight(): number {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return Math.max(1, Math.ceil((midnight.getTime() - now.getTime()) / 3_600_000));
}

export default function UsageScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const [week, setWeek] = useState<Record<OutfitState, number> | null>(null);

  useFocusEffect(
    useCallback(() => {
      void historyCountsSince(dayOffset(-6)).then(setWeek);
    }, []),
  );

  const left = Math.max(0, FREE_SEARCHES_PER_DAY - SEARCHES_USED_TODAY);
  const share = SEARCHES_USED_TODAY / FREE_SEARCHES_PER_DAY;

  return (
    <Screen scroll underHeader>
      <Text variant="caption" tone="muted">
        {t('usage.intro')}
      </Text>

      <SettingsGroup label={t('usage.recommendations')} note={t('usage.finishNote')}>
        <Card style={styles.card}>
          <Text variant="bodyStrong">
            {t('usage.usedToday', { used: SEARCHES_USED_TODAY, total: FREE_SEARCHES_PER_DAY })}
          </Text>
          <View
            style={[styles.track, { backgroundColor: colors.surfaceSunken }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <View
              style={[
                styles.fill,
                { width: `${Math.round(share * 100)}%`, backgroundColor: colors.accent },
              ]}
            />
          </View>
          <Text variant="caption" tone="muted">
            {t('usage.leftResets', { count: left, hours: hoursToMidnight() })}
          </Text>
          {week ? (
            <Text variant="caption" tone="muted">
              {t('usage.thisWeek', {
                shown: week.shown + week.saved + week.worn + week.notForMe,
                saved: week.saved,
                worn: week.worn,
              })}
            </Text>
          ) : null}
        </Card>
      </SettingsGroup>

      <SettingsGroup label={t('usage.tryOn')}>
        <Card style={styles.card}>
          <Text variant="bodyStrong">{t('usage.tryOnNotIncluded')}</Text>
          <Text variant="caption" tone="muted">
            {t('usage.tryOnPlus', { count: PLUS_TRY_ONS_PER_MONTH })}
          </Text>
        </Card>
      </SettingsGroup>

      <SettingsGroup label={t('usage.noLimits')}>
        <ListGroup>
          {(['checkOutfit', 'twins', 'adding'] as const).map((key) => (
            <ListRow
              key={key}
              title={t(`usage.unlimited_${key}`)}
              subtitle={t('usage.unlimitedEveryPlan')}
            />
          ))}
        </ListGroup>
      </SettingsGroup>

      <Button
        fullWidth
        variant="secondary"
        label={t('usage.seePlus')}
        onPress={() => router.push('/settings/plan')}
        style={styles.plus}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  plus: { marginTop: spacing.lg },
});
