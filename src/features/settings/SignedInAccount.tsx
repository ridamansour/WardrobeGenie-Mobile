/**
 * Settings › Account while signed in, laid out as the prototype lays it out:
 * how you sign in (each detail with its own Change), then the related pages.
 *
 * Both changes are real Firebase calls. Changing the email sends a link to the
 * new address and only switches once it is opened; changing the password asks
 * for the current one first and checks the new one against the same rules the
 * sheet shows. The prototype's phone row is left out: phone sign-in needs a
 * verification service this project does not have.
 */

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Card,
  ListGroup,
  ListRow,
  Screen,
  Sheet,
  Text,
  TextField,
} from '@/components/ui';
import {
  changePassword,
  errorCode,
  requestEmailChange,
} from '@/services/firebase/account';
import { currentUser, signOutUser } from '@/services/firebase/auth';
import { useToastStore } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import { Chevron, SettingsGroup } from './SettingsBlocks';

/** The password rules, shown as a checklist under the field. */
const PASSWORD_RULES: { key: string; test: (value: string) => boolean }[] = [
  { key: 'ruleLength', test: (value) => value.length >= 8 },
  { key: 'ruleNumber', test: (value) => /\d/.test(value) },
  { key: 'ruleMixed', test: (value) => /[a-z]/.test(value) && /[A-Z]/.test(value) },
];

export function SignedInAccount({ isGuest }: { isGuest: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const showToast = useToastStore((state) => state.show);

  const [sheet, setSheet] = useState<'email' | 'password' | null>(null);
  const [busy, setBusy] = useState(false);

  const user = currentUser();
  const email = user?.email ?? null;

  const signOut = async () => {
    setBusy(true);
    await signOutUser();
    setBusy(false);
    showToast({ message: t('account.signedOut2'), detail: t('account.wardrobeStays') });
  };

  return (
    <Screen scroll underHeader>
      <Text variant="body" tone="muted">
        {t('accountPage.intro')}
      </Text>

      <SettingsGroup label={t('accountPage.signInDetails')}>
        <ListGroup>
          {isGuest ? (
            <ListRow title={t('account.guest')} subtitle={t('accountPage.guestNoEmail')} />
          ) : (
            <>
              <ListRow
                title={t('account.email')}
                subtitle={email ?? undefined}
                trailing={<ChangePill onPress={() => setSheet('email')} />}
              />
              <ListRow
                title={t('account.password')}
                subtitle={t('accountPage.passwordHint')}
                trailing={<ChangePill onPress={() => setSheet('password')} />}
              />
            </>
          )}
        </ListGroup>
        {isGuest ? (
          <Card style={styles.card}>
            <Text variant="bodyStrong">{t('account.keepYourWishlist')}</Text>
            <Text variant="caption" tone="muted">
              {t('account.guestExplain')}
            </Text>
          </Card>
        ) : null}
      </SettingsGroup>

      <SettingsGroup label={t('accountPage.related')} note={t('accountPage.changeNote')}>
        <ListGroup>
          <ListRow
            title={t('settingsHub.security')}
            subtitle={t('accountPage.securityHint')}
            trailing={<Chevron />}
            onPress={() => router.push('/settings/security')}
          />
          <ListRow
            title={t('settingsHub.personal')}
            subtitle={t('accountPage.personalHint')}
            trailing={<Chevron />}
            onPress={() => router.push('/settings/profile')}
          />
        </ListGroup>
      </SettingsGroup>

      <SettingsGroup>
        <ListGroup>
          <ListRow
            title={t('account.signOut')}
            disabled={busy}
            onPress={() => void signOut()}
          />
        </ListGroup>
        <Text variant="caption" tone="muted">
          {t('account.worksWithout')}
        </Text>
      </SettingsGroup>

      <EmailSheet
        key={sheet === 'email' ? 'email-open' : 'email-closed'}
        visible={sheet === 'email'}
        current={email}
        onClose={() => setSheet(null)}
      />
      <PasswordSheet
        key={sheet === 'password' ? 'password-open' : 'password-closed'}
        visible={sheet === 'password'}
        onClose={() => setSheet(null)}
      />
    </Screen>
  );
}

/** The outlined "Change" pill the prototype puts at the end of each detail. */
function ChangePill({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Button
      compact
      variant="secondary"
      label={t('common.change')}
      onPress={onPress}
      style={{ ...styles.pill, borderColor: colors.accent }}
    />
  );
}

function EmailSheet({
  visible,
  current,
  onClose,
}: {
  visible: boolean;
  current: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const showToast = useToastStore((state) => state.show);
  const [value, setValue] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const trimmed = value.trim();
  const looksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  const same = current !== null && trimmed.toLowerCase() === current.toLowerCase();
  const missing = !looksValid
    ? t('accountPage.typeNewEmail')
    : same
      ? t('accountPage.sameEmail')
      : undefined;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('accountPage.changeEmail')}
      footer={
        <Button
          fullWidth
          busy={busy}
          label={missing ?? t('accountPage.sendLink')}
          missingReason={missing}
          onPress={async () => {
            if (missing || busy) return;
            setBusy(true);
            setProblem(null);
            try {
              await requestEmailChange(trimmed);
              onClose();
              showToast({ message: t('accountPage.emailLinkSent', { email: trimmed }) });
            } catch (error) {
              setProblem(accountError(errorCode(error), t));
            } finally {
              setBusy(false);
            }
          }}
        />
      }
    >
      <TextField
        label={t('accountPage.newEmail')}
        value={value}
        onChangeText={setValue}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        problem={problem ?? undefined}
      />
      <Text variant="caption" tone="muted">
        {t('accountPage.emailNote')}
      </Text>
    </Sheet>
  );
}

function PasswordSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const showToast = useToastStore((state) => state.show);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const passed = PASSWORD_RULES.filter((rule) => rule.test(next)).length;
  const strength = passed / PASSWORD_RULES.length;
  const missing =
    current.length === 0
      ? t('accountPage.enterCurrent')
      : passed < PASSWORD_RULES.length
        ? t('accountPage.meetRules')
        : next !== repeat
          ? t('accountPage.passwordsDiffer')
          : undefined;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('accountPage.changePassword')}
      footer={
        <Button
          fullWidth
          busy={busy}
          label={missing ?? t('accountPage.savePassword')}
          missingReason={missing}
          onPress={async () => {
            if (missing || busy) return;
            setBusy(true);
            setProblem(null);
            try {
              await changePassword(current, next);
              onClose();
              showToast({ message: t('accountPage.passwordChanged') });
            } catch (error) {
              setProblem(accountError(errorCode(error), t));
            } finally {
              setBusy(false);
            }
          }}
        />
      }
    >
      <TextField
        label={t('accountPage.currentPassword')}
        value={current}
        onChangeText={setCurrent}
        secureTextEntry
        autoCapitalize="none"
        problem={problem ?? undefined}
      />
      <TextField
        label={t('accountPage.newPassword')}
        value={next}
        onChangeText={setNext}
        secureTextEntry
        autoCapitalize="none"
      />
      <View
        style={[styles.meter, { backgroundColor: colors.surfaceSunken }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View
          style={[
            styles.meterFill,
            {
              width: `${Math.round(strength * 100)}%`,
              backgroundColor: strength === 1 ? colors.accent : colors.danger,
            },
          ]}
        />
      </View>
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(next);
        return (
          <Text key={rule.key} variant="caption" tone={ok ? 'accent' : 'muted'}>
            {`${ok ? '✓' : '○'} ${t(`accountPage.${rule.key}`)}`}
          </Text>
        );
      })}
      <TextField
        label={t('accountPage.repeatPassword')}
        value={repeat}
        onChangeText={setRepeat}
        secureTextEntry
        autoCapitalize="none"
      />
    </Sheet>
  );
}

function accountError(code: string | null, t: (key: string) => string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return t('accountPage.errCurrentWrong');
    case 'auth/requires-recent-login':
      return t('accountPage.errRecentLogin');
    case 'auth/email-already-in-use':
      return t('account.errEmailInUse');
    case 'auth/invalid-email':
      return t('account.errInvalidEmail');
    case 'auth/too-many-requests':
      return t('account.errTooMany');
    case 'auth/network-request-failed':
      return t('account.errNetwork');
    default:
      return t('account.errUnknown');
  }
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  pill: { borderRadius: radius.pill, height: 36, paddingHorizontal: spacing.md2 },
  meter: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: radius.pill },
});
