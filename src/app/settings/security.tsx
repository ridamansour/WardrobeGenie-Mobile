/**
 * Settings › Security & login.
 *
 * A short security check, then the actions the Firebase client can really
 * perform from a phone: verifying the email address and resetting the
 * password, both by emailed link. The prototype's passkeys, authenticator app
 * and "sign out other devices" need server support this project does not
 * have, so they are not drawn as buttons that cannot work.
 */

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, Icon, ListGroup, ListRow, Screen, Text } from '@/components/ui';
import { Chevron, SettingsGroup } from '@/features/settings/SettingsBlocks';
import {
  accountKind,
  errorCode,
  sendResetLink,
  sendVerificationLink,
} from '@/services/firebase/account';
import { currentUser } from '@/services/firebase/auth';
import { useSessionStore } from '@/store/session-store';
import { useToastStore } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { spacing } from '@/theme/tokens';

export default function SecurityScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const showToast = useToastStore((state) => state.show);
  // Read so the page re-renders when the user signs in or out elsewhere.
  useSessionStore((state) => state.userId);

  const user = currentUser();
  const kind = accountKind(user);
  const [sending, setSending] = useState<'verify' | 'reset' | null>(null);

  if (kind === 'unconfigured' || kind === 'signedOut') {
    return (
      <Screen scroll underHeader>
        <Card style={styles.card}>
          <Text variant="bodyStrong">
            {kind === 'unconfigured' ? t('account.notConfiguredTitle') : t('security.signedOutTitle')}
          </Text>
          <Text variant="caption" tone="muted">
            {t('security.signedOutBody')}
          </Text>
        </Card>
        {kind === 'signedOut' ? (
          <Button
            fullWidth
            label={t('account.signIn')}
            onPress={() => router.push('/settings/account')}
            style={styles.spaced}
          />
        ) : null}
      </Screen>
    );
  }

  const email = user?.email ?? null;
  const verified = user?.emailVerified === true;
  const checks = [
    { key: 'account', done: kind === 'email' },
    { key: 'verified', done: kind === 'email' && verified },
  ];
  const done = checks.filter((check) => check.done).length;

  const failed = (error: unknown) =>
    showToast({
      message:
        errorCode(error) === 'auth/too-many-requests'
          ? t('account.errTooMany')
          : t('security.sendFailed'),
      tone: 'error',
    });

  const verify = async () => {
    setSending('verify');
    try {
      await sendVerificationLink();
      showToast({ message: t('security.verifySent', { email }) });
    } catch (error) {
      failed(error);
    } finally {
      setSending(null);
    }
  };

  const reset = async () => {
    if (!email) return;
    setSending('reset');
    try {
      await sendResetLink(email);
      showToast({ message: t('security.resetSent', { email }) });
    } catch (error) {
      failed(error);
    } finally {
      setSending(null);
    }
  };

  return (
    <Screen scroll underHeader>
      <SettingsGroup label={t('security.check', { done, total: checks.length })}>
        <Card style={styles.card}>
          {checks.map((check) => (
            <View key={check.key} style={styles.check}>
              <Icon
                name={check.done ? 'check' : 'info'}
                size={18}
                color={check.done ? colors.accentDeep : colors.inkMuted}
              />
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t(`security.check_${check.key}`)}</Text>
                {!check.done ? (
                  <Text variant="caption" tone="muted">
                    {t(`security.checkHint_${check.key}`)}
                  </Text>
                ) : null}
              </View>
              {!check.done && check.key === 'account' ? (
                <Button
                  compact
                  label={t('security.createAccount')}
                  onPress={() => router.push('/settings/account')}
                />
              ) : null}
              {!check.done && check.key === 'verified' && kind === 'email' ? (
                <Button
                  compact
                  label={t('security.sendLink')}
                  busy={sending === 'verify'}
                  onPress={() => void verify()}
                />
              ) : null}
            </View>
          ))}
        </Card>
      </SettingsGroup>

      <SettingsGroup label={t('security.login')}>
        <ListGroup>
          <ListRow
            title={t('security.signedInWith')}
            value={kind === 'guest' ? t('account.guest') : (email ?? '')}
          />
          {kind === 'email' ? (
            <ListRow
              title={t('security.password')}
              subtitle={t('security.passwordHint')}
              trailing={
                <Button
                  compact
                  variant="text"
                  label={t('security.sendResetLink')}
                  busy={sending === 'reset'}
                  onPress={() => void reset()}
                />
              }
            />
          ) : null}
          <ListRow
            title={t('security.manageAccount')}
            trailing={<Chevron />}
            onPress={() => router.push('/settings/account')}
          />
        </ListGroup>
      </SettingsGroup>

      <Text variant="caption" tone="muted" style={styles.spaced}>
        {t('security.photosNote')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { gap: spacing.sm2 },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  spaced: { marginTop: spacing.lg },
});
