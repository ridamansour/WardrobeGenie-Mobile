/**
 * Settings hub.
 *
 * One short page, one topic per row, each row showing its current value so the
 * user rarely has to open anything. Grouped into Account / App / Safety & data
 * so related settings read as one region.
 */

import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Icon, Label, ListGroup, ListRow, Screen } from '@/components/ui';
import { LANGUAGE_LABELS } from '@/i18n/direction';
import { resolveLanguage } from '@/i18n/useLanguageSync';
import { isFirebaseConfigured } from '@/services/firebase/config';
import { usePreferencesStore } from '@/store/preferences-store';
import { useSessionStore } from '@/store/session-store';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

export default function SettingsHubScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const userId = useSessionStore((state) => state.userId);
  const displayName = useSessionStore((state) => state.displayName);

  const themePreference = usePreferencesStore((state) => state.theme);
  const languagePreference = usePreferencesStore((state) => state.language);

  // The row shows what is actually in effect, so "System" still tells the user
  // which language they will get.
  const languageValue = LANGUAGE_LABELS[resolveLanguage(languagePreference)];
  const themeValue = t(
    `settingsGeneral.theme${themePreference.charAt(0).toUpperCase()}${themePreference.slice(1)}`,
  );

  // The row says where the user actually stands, so the common case — "am I
  // signed in?" — is answered without opening anything.
  const accountValue = !isFirebaseConfigured()
    ? t('account.notConnected')
    : userId === null
      ? t('account.signedOut')
      : (displayName ?? t('account.guest'));

  return (
    <Screen scroll>
      <Label style={styles.groupLabel}>{t('settings.groupAccount')}</Label>
      <ListGroup>
        <ListRow
          title={t('settings.account')}
          value={accountValue}
          leading={<Icon name="profile" size={20} color={colors.inkMuted} />}
          trailing={<Icon name="chevronEnd" size={18} color={colors.inkMuted} />}
          onPress={() => router.push('/settings/account')}
        />
      </ListGroup>

      <Label style={styles.groupLabel}>{t('settings.groupApp')}</Label>
      <ListGroup>
        <ListRow
          title={t('settings.general')}
          value={`${themeValue} · ${languageValue}`}
          leading={<Icon name="settings" size={20} color={colors.inkMuted} />}
          trailing={<Icon name="chevronEnd" size={18} color={colors.inkMuted} />}
          onPress={() => router.push('/settings/general')}
        />
      </ListGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  groupLabel: {
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
});
