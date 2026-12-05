/**
 * The location card on Profile.
 *
 * Every permission outcome gets its own words. "Denied and can ask again" gets
 * the button back; "denied for good" sends the user to the system Settings,
 * because asking again would do nothing and pretending otherwise wastes their
 * time. And since no weather service is connected yet, the card says so rather
 * than implying the permission is already doing something.
 */

import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, Icon, SectionHeader, Text } from '@/components/ui';
import { useNearbyPlace } from './useNearbyPlace';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

export function LocationCard() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { status, place, canAskAgain, ask, error } = useNearbyPlace();

  return (
    <Card>
      <SectionHeader title={t('profile.locationTitle')} subtitle={t('profile.locationBody')} />

      {status === 'ready' && place ? (
        <View style={styles.place}>
          <Icon name="location" size={18} color={colors.accentDeep} />
          <Text variant="bodyStrong">{place}</Text>
        </View>
      ) : null}

      {status === 'checking' ? (
        <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
          {t('profile.locationChecking')}
        </Text>
      ) : null}

      {status === 'idle' ? (
        <Button label={t('profile.locationAsk')} variant="secondary" onPress={() => void ask()} />
      ) : null}

      {status === 'denied' ? (
        <View style={styles.block}>
          <Text variant="bodyStrong">{t('profile.locationDeniedTitle')}</Text>
          <Text variant="caption" tone="muted">
            {t('profile.locationDeniedBody')}
          </Text>
          {canAskAgain ? (
            <Button
              label={t('profile.locationAsk')}
              variant="secondary"
              onPress={() => void ask()}
            />
          ) : (
            <Button
              label={t('profile.locationOpenSettings')}
              variant="secondary"
              onPress={() => void Linking.openSettings()}
            />
          )}
        </View>
      ) : null}

      {status === 'unavailable' ? (
        <View style={styles.block}>
          <Text variant="bodyStrong">{t('profile.locationUnavailableTitle')}</Text>
          <Text variant="caption" tone="muted">
            {error ?? t('profile.locationUnavailableBody')}
          </Text>
          <Button label={t('common.retry')} variant="secondary" onPress={() => void ask()} />
        </View>
      ) : null}

      {/* Shown whatever the permission says: the honest limit of the feature. */}
      <Text variant="caption" tone="muted" style={styles.footnote}>
        {t('profile.locationNotUsedYet')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs2,
    paddingBottom: spacing.sm,
  },
  block: { gap: spacing.sm },
  footnote: { paddingTop: spacing.md },
});
