/**
 * The account: sign in, create one, or carry on without.
 *
 * The whole app works signed out — the wardrobe is SQLite on this phone and
 * needs nobody's permission — so this screen never blocks anything. An
 * account buys exactly one thing today, the wishlist syncing across devices,
 * and the screen says so rather than implying more.
 *
 * Four states, and each is a real one the app can be in:
 *   • no project configured — the honest answer when `.env.local` is blank
 *   • signed out
 *   • signed in as a guest, who can become a real account without losing it
 *   • signed in with an email
 *
 * Passwords are typed here and handed straight to Firebase. Nothing stores
 * them, logs them, or puts them in a toast.
 */

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, Label, ListGroup, ListRow, Screen, Text, TextField } from '@/components/ui';
import {
  FirebaseNotConfiguredError,
  registerWithEmail,
  signInAsGuest,
  signInWithEmail,
  signOutUser,
} from '@/services/firebase/auth';
import { isFirebaseConfigured, missingConfigKeys } from '@/services/firebase/config';
import { useSessionStore } from '@/store/session-store';
import { showToast } from '@/store/toast-store';
import { spacing } from '@/theme/tokens';

type Mode = 'signIn' | 'register';

export default function AccountScreen() {
  const { t } = useTranslation();

  const userId = useSessionStore((state) => state.userId);
  const displayName = useSessionStore((state) => state.displayName);

  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const configured = isFirebaseConfigured();

  if (!configured) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <Card size="lg" style={styles.block}>
          <Text variant="bodyStrong">{t('account.notConfiguredTitle')}</Text>
          <Text variant="caption" tone="muted">
            {t('account.notConfiguredBody')}
          </Text>
          <Text variant="caption" tone="muted">
            {t('account.missingKeys', { keys: missingConfigKeys().join(', ') })}
          </Text>
        </Card>

        <Text variant="caption" tone="muted">
          {t('account.worksWithout')}
        </Text>
      </Screen>
    );
  }

  // Firebase gives an anonymous user a uid but never a display name, which is
  // how a guest is told apart from an account without asking the server.
  const isGuest = userId !== null && displayName === null;

  if (userId !== null) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <Label>{t('account.signedInAs')}</Label>
        <ListGroup>
          <ListRow
            title={displayName ?? t('account.guest')}
            value={isGuest ? t('account.guestValue') : t('account.emailAccount')}
          />
        </ListGroup>

        {isGuest ? (
          <Card size="lg" style={styles.block}>
            <Text variant="bodyStrong">{t('account.keepYourWishlist')}</Text>
            <Text variant="caption" tone="muted">
              {t('account.guestExplain')}
            </Text>
          </Card>
        ) : null}

        <Text variant="caption" tone="muted">
          {t('account.worksWithout')}
        </Text>

        <Button
          label={t('account.signOut')}
          variant="secondary"
          fullWidth
          busy={busy}
          onPress={async () => {
            setBusy(true);
            await signOutUser();
            setBusy(false);
            showToast({ message: t('account.signedOut2'), detail: t('account.wardrobeStays') });
          }}
        />
      </Screen>
    );
  }

  /** Runs one auth call, turning any failure into a line under the fields. */
  const attempt = async (run: () => Promise<unknown>) => {
    setProblem(null);
    setBusy(true);
    try {
      await run();
      // No success toast: the screen itself changes to the signed-in state,
      // which says it better than a message that slides away.
    } catch (error) {
      setProblem(messageFor(error, t));
    } finally {
      setBusy(false);
    }
  };

  const registering = mode === 'register';
  const ready = email.trim().length > 0 && password.length > 0 && (!registering || name.trim().length > 0);

  return (
    <Screen scroll contentStyle={styles.content}>
      <Text variant="caption" tone="muted">
        {t('account.whyAnAccount')}
      </Text>

      <Card size="lg" style={styles.block}>
        {registering ? (
          <TextField
            label={t('account.name')}
            value={name}
            onChangeText={setName}
            placeholder={t('account.namePlaceholder')}
            autoCapitalize="words"
          />
        ) : null}

        <TextField
          label={t('account.email')}
          value={email}
          onChangeText={setEmail}
          placeholder={t('account.emailPlaceholder')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TextField
          label={t('account.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          problem={problem ?? undefined}
        />

        <Button
          label={registering ? t('account.createAccount') : t('account.signIn')}
          fullWidth
          busy={busy}
          missingReason={ready ? undefined : t('account.fillTheFields')}
          onPress={() => {
            if (!ready) return;
            void attempt(() =>
              registering
                ? registerWithEmail(email.trim(), password, name.trim())
                : signInWithEmail(email.trim(), password),
            );
          }}
        />

        <Button
          label={registering ? t('account.haveAnAccount') : t('account.needAnAccount')}
          variant="text"
          fullWidth
          onPress={() => {
            setMode(registering ? 'signIn' : 'register');
            setProblem(null);
          }}
        />
      </Card>

      <View style={styles.block}>
        <Button
          label={t('account.continueAsGuest')}
          variant="secondary"
          fullWidth
          busy={busy}
          onPress={() => void attempt(signInAsGuest)}
        />
        <Text variant="caption" tone="muted" center>
          {t('account.worksWithout')}
        </Text>
      </View>
    </Screen>
  );
}

/**
 * A Firebase error code, said in words.
 *
 * Sign-in failures are deliberately vague about *which* half was wrong —
 * saying "no such account" tells anyone holding the phone whether an address
 * is registered, which is not ours to reveal.
 */
function messageFor(error: unknown, t: (key: string) => string): string {
  if (error instanceof FirebaseNotConfiguredError) return t('account.notConfiguredTitle');

  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';

  switch (code) {
    case 'auth/invalid-email':
      return t('account.errInvalidEmail');
    case 'auth/email-already-in-use':
      return t('account.errEmailInUse');
    case 'auth/weak-password':
      return t('account.errWeakPassword');
    case 'auth/network-request-failed':
      return t('account.errNetwork');
    case 'auth/too-many-requests':
      return t('account.errTooMany');
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return t('account.errWrongDetails');
    default:
      return t('account.errUnknown');
  }
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  block: { gap: spacing.sm },
});
