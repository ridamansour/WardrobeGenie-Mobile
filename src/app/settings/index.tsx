/**
 * Settings hub.
 *
 * One short page, one topic per row, each row showing its current value so the
 * user rarely has to open anything. Grouped into Account / App / Safety & data
 * / Support so related settings read as one region, as in the prototype.
 *
 * Sign out sits last and asks first, and the question says what it does not
 * do: the wardrobe stays on the phone.
 */

import Constants from 'expo-constants';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Avatar,
  ListGroup,
  ListRow,
  Screen,
  Text,
} from '@/components/ui';
import { FREE_SEARCHES_PER_DAY, SEARCHES_USED_TODAY } from '@/features/plan/limits';
import { useDisplayName } from '@/features/profile/useDisplayName';
import { Chevron, ConfirmSheet, SettingsGroup } from '@/features/settings/SettingsBlocks';
import {
  SettingsGlyph,
  SettingsIconTile,
  type SettingsIconName,
  type SettingsTint,
} from '@/features/settings/SettingsIcon';
import { ACCENTS } from '@/theme/palettes';
import { LANGUAGE_LABELS } from '@/i18n/direction';
import { resolveLanguage } from '@/i18n/useLanguageSync';
import { accountKind } from '@/services/firebase/account';
import { currentUser, signOutUser } from '@/services/firebase/auth';
import { isFirebaseConfigured } from '@/services/firebase/config';
import { usePreferencesStore } from '@/store/preferences-store';
import { NOTIFICATION_KINDS } from '@/store/settings-types';
import { useSessionStore } from '@/store/session-store';
import { useToastStore } from '@/store/toast-store';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

type Row = {
  title: string;
  subtitle?: string;
  value?: string;
  /** A small amber tag instead of a plain value, for things worth doing. */
  badge?: string;
  icon: SettingsIconName;
  href: Href;
};

export default function SettingsHubScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const showToast = useToastStore((state) => state.show);
  const [askSignOut, setAskSignOut] = useState(false);

  const userId = useSessionStore((state) => state.userId);
  const sessionName = useSessionStore((state) => state.displayName);
  const displayName = useDisplayName();

  const prefs = usePreferencesStore();

  // ── Values shown on the rows ───────────────────────────────────────────────

  const languageValue = LANGUAGE_LABELS[resolveLanguage(prefs.language)];
  const themeValue = t(
    `settingsGeneral.theme${prefs.theme.charAt(0).toUpperCase()}${prefs.theme.slice(1)}`,
  );

  const kind = accountKind(userId ? currentUser() : null);
  const accountValue = !isFirebaseConfigured()
    ? t('account.notConnected')
    : userId === null
      ? t('account.signedOut')
      : (sessionName ?? t('account.guest'));

  const { top, waist, shoe } = prefs.profileDetails;
  const sizes = [top, waist, shoe].filter(Boolean).join(' · ');

  const ruleCount = Object.keys(prefs.outfitRules).length;
  const notificationsOn = NOTIFICATION_KINDS.filter((kind) => prefs.notifications[kind]).length;
  const securityTips = kind === 'guest' ? 1 : kind === 'email' && !currentUser()?.emailVerified ? 1 : 0;

  const groups: { label: string; tint: SettingsTint; rows: Row[] }[] = [
    {
      label: t('settings.groupAccount'),
      tint: 'account',
      rows: [
        {
          title: t('settingsHub.personal'),
          value: sizes || undefined,
          icon: 'person',
          href: '/settings/profile',
        },
        { title: t('settingsHub.plan'), value: t('plan.free'), icon: 'card', href: '/settings/plan' },
      ],
    },
    {
      label: t('settings.groupApp'),
      tint: 'app',
      rows: [
        {
          title: t('settings.general'),
          subtitle: `${themeValue} · ${languageValue}`,
          icon: 'sun',
          href: '/settings/general',
        },
        {
          title: t('settingsHub.outfitRules'),
          subtitle: t('settingsHub.outfitRulesHint'),
          value: ruleCount > 0 ? t('settingsHub.rules', { count: ruleCount }) : undefined,
          icon: 'shirt',
          href: '/settings/outfit-rules',
        },
        {
          title: t('settingsHub.tryOn'),
          subtitle: t('settingsHub.tryOnHint'),
          value: prefs.tryOn.photoUri ? undefined : t('settingsHub.noPhoto'),
          icon: 'tryOn',
          href: '/settings/try-on',
        },
        {
          title: t('settingsHub.notifications'),
          value: prefs.notifications.all
            ? t('settingsHub.notificationsOn', { count: notificationsOn })
            : t('settingsHub.off'),
          icon: 'bell',
          href: '/settings/notifications',
        },
        {
          title: t('settingsHub.usage'),
          value: t('settingsHub.usageValue', {
            used: SEARCHES_USED_TODAY,
            total: FREE_SEARCHES_PER_DAY,
          }),
          icon: 'gauge',
          href: '/settings/usage',
        },
      ],
    },
    {
      label: t('settings.groupSafety'),
      tint: 'safety',
      rows: [
        {
          title: t('settingsHub.security'),
          badge: securityTips > 0 ? t('settingsHub.tips', { count: securityTips }) : undefined,
          icon: 'lock',
          href: '/settings/security',
        },
        {
          title: t('settingsHub.privacy'),
          value: prefs.privacy.searchable
            ? t('settingsHub.searchable')
            : t('settingsHub.linkOnly'),
          icon: 'eye',
          href: '/settings/privacy',
        },
        {
          title: t('settingsHub.data'),
          subtitle: t('settingsHub.dataHint'),
          icon: 'database',
          href: '/settings/data',
        },
        {
          title: t('settingsHub.ads'),
          value: prefs.ads.personalised ? t('settingsHub.personalised') : t('settingsHub.basic'),
          icon: 'megaphone',
          href: '/settings/ads',
        },
      ],
    },
    {
      label: t('settingsHub.support'),
      tint: 'support',
      rows: [
        { title: t('settingsHub.help'), icon: 'help', href: '/settings/help' },
        {
          title: t('settingsHub.about'),
          value: t('settingsHub.version', { version: Constants.expoConfig?.version ?? '—' }),
          icon: 'info',
          href: '/settings/about',
        },
      ],
    },
    {
      label: t('settingsHub.debugging'),
      tint: 'app',
      rows: [
        {
          title: t('models.title'),
          subtitle: t('settingsHub.modelsHint'),
          icon: 'chip',
          href: '/settings/models',
        },
      ],
    },
  ];

  return (
    <Screen scroll underHeader>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/settings/account')}
        style={({ pressed }) => [
          styles.profile,
          { backgroundColor: colors.surface, borderRadius: radius.md },
          pressed && styles.pressed,
        ]}
      >
        <Avatar
          name={displayName ?? '?'}
          size={48}
          background={colors.accentSoft}
          color={colors.onAccentSoft}
        />
        <View style={styles.flex}>
          <Text variant="bodyStrong">{displayName ?? t('account.guest')}</Text>
          <Text variant="caption" tone="muted">
            {`${t('settings.account')} · ${accountValue}`}
          </Text>
        </View>
        <Chevron />
      </Pressable>

      {/* The plan card is the one solid-accent block on the page, as in the
          prototype: always the light-scheme accent with white text, so it
          stays a deep fill in dark mode instead of turning pale. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('plan.free')}. ${t('settingsHub.plusPitch')}`}
        onPress={() => router.push('/settings/plan')}
        style={({ pressed }) => [
          styles.planCard,
          { backgroundColor: ACCENTS[prefs.accent].light.accent },
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.planIcon}>
          <SettingsGlyph name="sparkle" size={22} color="#ffffff" strokeWidth={1.8} />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong" style={styles.onPlan}>
            {t('plan.free')}
          </Text>
          <Text variant="caption" style={styles.onPlanMuted}>
            {t('settingsHub.plusPitch')}
          </Text>
        </View>
        <View style={styles.upgrade}>
          <Text
            variant="small"
            style={[styles.upgradeText, { color: ACCENTS[prefs.accent].light.accent }]}
          >
            {t('plan.upgrade')}
          </Text>
        </View>
      </Pressable>

      {groups.map((group) => (
        <SettingsGroup key={group.label} label={group.label}>
          <ListGroup>
            {group.rows.map((row) => (
              <ListRow
                key={row.title}
                title={row.title}
                subtitle={row.subtitle}
                value={row.value}
                leading={<SettingsIconTile name={row.icon} tint={group.tint} />}
                trailing={
                  <View style={styles.trailing}>
                    {row.badge ? (
                      <View style={[styles.badge, { backgroundColor: colors.sponsored }]}>
                        <Text variant="caption" style={[styles.badgeText, { color: colors.onSponsored }]}>
                          {row.badge}
                        </Text>
                      </View>
                    ) : null}
                    <Chevron />
                  </View>
                }
                onPress={() => router.push(row.href)}
              />
            ))}
          </ListGroup>
        </SettingsGroup>
      ))}

      {userId !== null ? (
        <SettingsGroup>
          <ListGroup>
            <ListRow title={t('account.signOut')} onPress={() => setAskSignOut(true)} />
          </ListGroup>
        </SettingsGroup>
      ) : null}

      <ConfirmSheet
        visible={askSignOut}
        title={t('settingsHub.signOutTitle')}
        body={t('settingsHub.signOutBody')}
        confirmLabel={t('account.signOut')}
        onClose={() => setAskSignOut(false)}
        onConfirm={async () => {
          setAskSignOut(false);
          await signOutUser();
          showToast({ message: t('account.signedOut2'), detail: t('account.wardrobeStays') });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm2,
  },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    marginTop: spacing.md,
    borderRadius: radius.lg,
  },
  planIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.xs,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onPlan: { color: '#ffffff' },
  onPlanMuted: { color: '#dff0ee' },
  upgrade: {
    height: 36,
    paddingHorizontal: spacing.md2,
    borderRadius: radius.pill,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
  },
  upgradeText: { fontWeight: '700' },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  badgeText: { fontSize: 12, fontWeight: '700' },
});
