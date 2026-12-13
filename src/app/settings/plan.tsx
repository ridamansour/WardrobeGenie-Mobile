/**
 * Settings › Plan & payments.
 *
 * Says which plan the user is on and what Plus would change. There is no
 * payment provider in this project, so "Upgrade" says that plainly instead of
 * opening a checkout that cannot take money — and the page never asks for card
 * details.
 */

import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, Icon, Screen, Text } from '@/components/ui';
import { PLUS_TRY_ONS_PER_MONTH } from '@/features/plan/limits';
import { SettingsGroup } from '@/features/settings/SettingsBlocks';
import { useToastStore } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

const PLUS_FEATURES = ['unlimited', 'tryOn', 'noAds', 'ownClothes'] as const;

export default function PlanScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const showToast = useToastStore((state) => state.show);

  return (
    <Screen scroll underHeader>
      <SettingsGroup label={t('plan.current')}>
        <Card style={styles.card}>
          <Text variant="heading">{t('plan.free')}</Text>
          <Text variant="caption" tone="muted">
            {t('plan.freeIncludes')}
          </Text>
        </Card>
      </SettingsGroup>

      <SettingsGroup label={t('plan.plus')} note={t('plan.noPayments')}>
        <Card style={styles.card}>
          <Text variant="heading">{t('plan.plusPrice')}</Text>
          {PLUS_FEATURES.map((feature) => (
            <View key={feature} style={styles.feature}>
              <Icon name="check" size={18} color={colors.accentDeep} />
              <Text variant="body" style={styles.flex}>
                {t(`plan.feature_${feature}`, { count: PLUS_TRY_ONS_PER_MONTH })}
              </Text>
            </View>
          ))}
          <Button
            fullWidth
            label={t('plan.upgrade')}
            onPress={() =>
              showToast({ message: t('plan.upgradeUnavailable'), detail: t('plan.noPayments') })
            }
          />
        </Card>
      </SettingsGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.sm },
  feature: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
});
