/**
 * Profile — who you are in the app, and who sees which part of it.
 *
 * The tab's unusual idea is the preview switch at the top: the same screen
 * re-rendered as a friend or a style twin would see it. That is the only
 * honest way to show a sharing setting, because the user's question is never
 * "is this set to friends-only?" but "what do they actually see?".
 *
 * It doubles as the dashboard. The style mix and the colour row are
 * calculated from the garments in SQLite every time they are read (see
 * `useStyleMix`), so they describe the wardrobe as it is rather than an
 * answer given once in a quiz.
 *
 * The name and handle come from the session store, filled by the seed script
 * or by Firebase Auth — never typed in here, so no person's details are baked
 * into the UI.
 */

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Avatar, Button, Icon, Screen, Text } from '@/components/ui';
import { FavouriteLooksCard } from '@/features/profile/FavouriteLooksCard';
import { LocationCard } from '@/features/profile/LocationCard';
import { OnlyYouCard } from '@/features/profile/OnlyYouCard';
import { PeopleCard } from '@/features/profile/PeopleCard';
import { StyleCard } from '@/features/profile/StyleCard';
import { useDisplayName } from '@/features/profile/useDisplayName';
import { useStyleMix } from '@/features/profile/useStyleMix';
import { useStyleTwins } from '@/store/home-store';
import { useOutfits, useOutfitsStatus, useOutfitsStore } from '@/store/outfits-store';
import {
  usePreferencesStore,
  type ProfileSection,
  type Visibility,
} from '@/store/preferences-store';
import { useToastStore } from '@/store/toast-store';
import { useWardrobeStats, useWholeWardrobe } from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';
import { FREE_SEARCHES_PER_DAY, SEARCHES_USED_TODAY } from '@/features/plan/limits';

/** Whose eyes the screen is being drawn through. */
type ViewerMode = 'me' | 'friend' | 'twin';

const MODES: { id: ViewerMode; labelKey: string; hintKey: string }[] = [
  { id: 'me', labelKey: 'profile.viewAsYou', hintKey: 'profile.modeHintYou' },
  { id: 'friend', labelKey: 'profile.viewAsFriends', hintKey: 'profile.modeHintFriends' },
  { id: 'twin', labelKey: 'profile.viewAsTwins', hintKey: 'profile.modeHintTwins' },
];

/**
 * Whether a section is visible to the eyes currently selected.
 *
 * A twin is the narrowest audience: they only ever see what is open to
 * everyone. A friend sees anything not marked private.
 */
function isVisibleTo(mode: ViewerMode, visibility: Visibility): boolean {
  if (mode === 'me') return true;
  if (mode === 'friend') return visibility !== 'me';
  return visibility === 'all';
}

export default function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const [mode, setMode] = useState<ViewerMode>('me');

  const stats = useWardrobeStats();
  const wardrobe = useWholeWardrobe();
  const twins = useStyleTwins();
  // The saved outfits, for the looks card and the count. This is the Outfits
  // tab's list, so a board left open there narrows it here too.
  const savedOutfits = useOutfits();
  const outfitsStatus = useOutfitsStatus();
  const loadOutfits = useOutfitsStore((state) => state.load);
  useEffect(() => {
    if (outfitsStatus === 'idle') void loadOutfits();
  }, [outfitsStatus, loadOutfits]);
  const displayName = useDisplayName();
  const visibility = usePreferencesStore((state) => state.profileVisibility);
  const showToast = useToastStore((state) => state.show);

  const mix = useStyleMix(wardrobe);

  const isOwner = mode === 'me';
  const shows = (section: ProfileSection) => isVisibleTo(mode, visibility[section]);

  // A twin never sees the full name: the prototype shows a first name and an
  // initial, which is what the backend would send them.
  const shownName =
    mode === 'twin' && displayName
      ? `${displayName.split(' ')[0]} ${displayName.split(' ')[1]?.[0] ?? ''}.`.trim()
      : (displayName ?? t('tabs.profile'));

  const handle =
    mode === 'twin'
      ? t('profile.twin')
      : t('profile.handleJoined', {
          handle: (displayName ?? 'you').split(' ')[0]?.toLowerCase(),
          when: new Date().toLocaleDateString(undefined, { month: 'short', year: 'numeric' }),
        });

  const notConnected = () =>
    showToast({
      message: t('common.comingSoon'),
      detail: t('common.serviceNotConnected'),
    });

  return (
    <Screen withTabBar scroll contentStyle={styles.content}>
      <View style={styles.header}>
        {/* The owner's name opens their account, as it does in Settings; in a
            friend's or twin's view it is just a name. */}
        <Pressable
          accessibilityRole={isOwner ? 'button' : undefined}
          accessibilityHint={isOwner ? t('profile.openAccountHint') : undefined}
          disabled={!isOwner}
          onPress={() => router.push('/settings/account')}
          style={({ pressed }) => [styles.identity, pressed && styles.pressed]}
        >
          <Avatar
            name={shownName}
            size={64}
            background={colors.accentSoft}
            color={colors.onAccentSoft}
          />

          <View style={styles.headerText}>
            <Text variant="title" accessibilityRole="header" numberOfLines={1}>
              {shownName}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {handle}
            </Text>
          </View>
        </Pressable>

        {isOwner ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('settings.title')}
            onPress={() => router.push('/settings')}
            style={[
              styles.settingsButton,
              { borderColor: colors.line, backgroundColor: colors.surface },
            ]}
          >
            <Icon name="settings" size={20} color={colors.ink} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.modes}>
        <View
          accessibilityRole="tablist"
          style={[styles.modeTrack, { backgroundColor: colors.surfaceSunken }]}
        >
          {MODES.map((option) => {
            const on = option.id === mode;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                onPress={() => setMode(option.id)}
                style={[
                  styles.modeButton,
                  { borderRadius: radius.xs },
                  on && { backgroundColor: colors.surface },
                ]}
              >
                <Text variant="small" tone={on ? 'ink' : 'muted'}>
                  {t(option.labelKey)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
          {t(MODES.find((option) => option.id === mode)?.hintKey ?? 'profile.modeHintYou')}
        </Text>
      </View>

      {shows('style') ? <StyleCard mix={mix} isOwner={isOwner} /> : null}

      {shows('looks') ? (
        <FavouriteLooksCard
          outfits={savedOutfits}
          isOwner={isOwner}
          onOpen={(outfit) => router.push(`/outfit/${outfit.id}`)}
          onChoose={() => router.push('/outfits')}
        />
      ) : null}

      {shows('people') ? (
        <PeopleCard
          twins={twins}
          isOwner={isOwner}
          onOpenTwin={(twin) => router.push(`/twins/${twin.id}`)}
          onFindTwins={() => router.push('/twins')}
          onPlanALook={() => router.push('/plan')}
        />
      ) : null}

      {isOwner ? (
        <>
          <OnlyYouCard
            stats={[
              {
                id: 'clothes',
                label: t('profile.statClothes'),
                value: stats?.total ?? 0,
                onPress: () => router.push('/clothes'),
              },
              {
                id: 'outfits',
                label: t('profile.statSavedOutfits'),
                value: savedOutfits.length,
                onPress: () => router.push('/outfits'),
              },
              {
                id: 'worn',
                label: t('profile.statWornThisWeek'),
                value: stats?.wornThisWeek ?? 0,
                onPress: () => router.push('/clothes'),
              },
            ]}
            searchesLeft={FREE_SEARCHES_PER_DAY - SEARCHES_USED_TODAY}
            searchesTotal={FREE_SEARCHES_PER_DAY}
            onOpenPlus={notConnected}
            onOpenPrivacy={() => router.push('/settings')}
          />

          <LocationCard />
        </>
      ) : (
        <Button
          label={t('profile.donePreviewing')}
          fullWidth
          onPress={() => setMode('me')}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.xl,
  },
  headerText: { flex: 1, minWidth: 0, gap: spacing.xxs },
  identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pressed: { opacity: 0.7 },
  settingsButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },

  modes: { gap: spacing.xs2 },
  modeTrack: {
    flexDirection: 'row',
    gap: spacing.xxs,
    padding: spacing.xs,
    borderRadius: radius.sm,
  },
  modeButton: {
    flex: 1,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
