/**
 * Settings › About — version, where the data lives, and what the app is built on.
 *
 * The version is read from the build, not typed here, so it cannot go stale.
 */

import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card, ListGroup, ListRow, Screen, Text } from '@/components/ui';
import { Chevron, SettingsGroup } from '@/features/settings/SettingsBlocks';
import { spacing } from '@/theme/tokens';

export default function AboutScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const version = Constants.expoConfig?.version ?? '—';

  return (
    <Screen scroll underHeader>
      <Card style={styles.card}>
        <Text variant="heading">WardrobeGenie</Text>
        <Text variant="caption" tone="muted">
          {t('about.tagline')}
        </Text>
      </Card>

      <SettingsGroup>
        <ListGroup>
          <ListRow title={t('about.version')} value={version} />
          <ListRow
            title={t('about.models')}
            subtitle={t('about.modelsBody')}
            trailing={<Chevron />}
            onPress={() => router.push('/settings/models')}
          />
        </ListGroup>
      </SettingsGroup>

      <SettingsGroup label={t('about.yourData')}>
        <Card style={styles.card}>
          <Text variant="body">{t('about.dataBody')}</Text>
        </Card>
      </SettingsGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
});
