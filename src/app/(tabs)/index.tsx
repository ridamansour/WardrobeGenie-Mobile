/**
 * Genie — the home tab.
 *
 * The screen is a stack of sections in the prototype's order: who you are and
 * what you are dressing for, the ask itself, then the three quieter things
 * that make the answer better — checking an outfit you already have on, the
 * people you dress like, and what you have already worn this week.
 *
 * Everything you pick here lives in the session store rather than in this
 * component, so wandering into Clothes to look at a jacket and coming back
 * leaves the request exactly as you left it.
 *
 * "Find outfits" runs on the phone (services/recommend, shown on /results);
 * "Check my outfit" still needs the service. Every other part of the screen
 * reads real rows out of SQLite.
 */

import { useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Avatar, Card, Icon, Label, Screen, Text } from '@/components/ui';
import { ComingUpCard } from '@/features/genie/ComingUpCard';
import { StyleTwinsCard } from '@/features/genie/StyleTwinsCard';
import { WornThisWeekRow } from '@/features/genie/WornThisWeekRow';
import { useDisplayName } from '@/features/profile/useDisplayName';
import { daysAgo } from '@/lib/dates';
import { usePlannedPieces, usePlans, useStyleTwins } from '@/store/home-store';
import { useSessionStore } from '@/store/session-store';
import { useWeatherStore } from '@/store/weather-store';
import { useWeatherText } from '@/features/weather/useWeatherText';
import { useToastStore } from '@/store/toast-store';
import { useGarments } from '@/store/wardrobe-store';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';
import { FREE_SEARCHES_PER_DAY, SEARCHES_USED_TODAY } from '@/features/plan/limits';

/** Picks the greeting that matches the time of day. */
function greetingKey(hour: number): 'greetingMorning' | 'greetingAfternoon' | 'greetingEvening' {
  if (hour < 12) return 'greetingMorning';
  if (hour < 18) return 'greetingAfternoon';
  return 'greetingEvening';
}

export default function GenieScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const plans = usePlans();
  const plannedByPlan = usePlannedPieces();
  const twins = useStyleTwins();
  const garments = useGarments();
  const displayName = useDisplayName();
  const showToast = useToastStore((state) => state.show);

  const occasion = useSessionStore((state) => state.occasion);
  const description = useSessionStore((state) => state.description);
  const planId = useSessionStore((state) => state.planId);
  const setOccasion = useSessionStore((state) => state.setOccasion);
  const setDescription = useSessionStore((state) => state.setDescription);
  const setPlanId = useSessionStore((state) => state.setPlanId);

  const weather = useWeatherText();
  const loadWeather = useWeatherStore((state) => state.load);
  // Opening Genie is the one moment the location prompt may appear: the
  // weather line is right here to explain it.
  useEffect(() => {
    void loadWeather(true);
  }, [loadWeather]);

  // Recomputed only when the name or the hour changes.
  const greeting = useMemo(() => {
    const key = greetingKey(new Date().getHours());
    return displayName ? t(`genie.${key}`, { name: displayName }) : t(`genie.${key}`, { name: '' }).trim().replace(/,$/, '');
  }, [displayName, t]);

  /** Pieces worn in the last seven days, most recent first. */
  const wornThisWeek = useMemo(
    () =>
      garments
        .filter((piece) => piece.lastWornAt !== null && daysAgo(piece.lastWornAt) <= 7)
        .sort((a, b) => (b.lastWornAt ?? '').localeCompare(a.lastWornAt ?? ''))
        .slice(0, 4),
    [garments],
  );

  // The settled look's own pieces, which is why picking an outfit over in
  // Outfits changes the thumbnails here: both tabs read the same store.
  const plannedPieces = planId ? (plannedByPlan[planId] ?? []) : [];

  const notConnected = () =>
    showToast({
      message: t('genie.findOutfits'),
      detail: t('common.serviceNotConnected'),
    });

  return (
    <Screen withTabBar scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Label>{greeting}</Label>
          <Text variant="display" accessibilityRole="header">
            {t('genie.question')}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('tabs.profile')}
          onPress={() => router.push('/settings')}
        >
          <Avatar
            name={displayName ?? 'WardrobeGenie'}
            size={44}
            background={colors.accentSoft}
            color={colors.onAccentSoft}
          />
        </Pressable>
      </View>

      <ComingUpCard
        plans={plans}
        selectedPlanId={planId}
        onSelectPlan={(plan) => setPlanId(plan?.id ?? null)}
        description={description}
        onChangeDescription={setDescription}
        occasion={occasion}
        onSelectOccasion={setOccasion}
        plannedPieces={plannedPieces}
        weatherLine={weather.line}
        hasWeather={weather.hasWeather}
        onWeatherPress={weather.fixInSettings ? () => router.push('/settings/privacy') : undefined}
        onFind={() => router.push('/results')}
        onOpenPlannedOutfit={() => {
          const outfitId = plans.find((plan) => plan.id === planId)?.outfitId;
          if (outfitId) router.push(`/outfit/${outfitId}`);
        }}
        onSeeAllPlans={() => router.push('/outfits')}
        onStartFromPieces={() => router.push('/clothes')}
        onOpenOutfitRules={() => router.push('/settings')}
      />

      <Text variant="caption" tone="muted" center style={styles.meter}>
        {t('genie.freePlanSearches', {
          count: FREE_SEARCHES_PER_DAY - SEARCHES_USED_TODAY,
          total: FREE_SEARCHES_PER_DAY,
        })}
      </Text>

      <Pressable
        accessibilityRole="link"
        accessibilityLabel={t('genie.checkMyOutfit')}
        accessibilityHint={t('genie.checkMyOutfitHint')}
        onPress={notConnected}
      >
        <Card size="lg" padding={spacing.md} style={styles.checkRow}>
          <View
            style={[
              styles.checkIcon,
              { backgroundColor: colors.accentWash, borderRadius: radius.xs },
            ]}
          >
            <Icon name="clipboardCheck" size={22} color={colors.accentDeep} />
          </View>
          <View style={styles.checkText}>
            <Text variant="bodyStrong">{t('genie.checkMyOutfit')}</Text>
            <Text variant="caption" tone="muted">
              {t('genie.checkMyOutfitHint')}
            </Text>
          </View>
          <Icon name="chevronEnd" size={16} color={colors.inkMuted} />
        </Card>
      </Pressable>

      <StyleTwinsCard
        twins={twins}
        onOpenTwin={(twin) => router.push(`/twins/${twin.id}`)}
        onSeeAll={() => router.push('/twins')}
        onPlanTogether={() => router.push('/plan')}
      />

      <WornThisWeekRow pieces={wornThisWeek} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.xl },
  headerText: { flex: 1, gap: spacing.xs },

  meter: { marginTop: -spacing.xs2 },

  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  checkIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkText: { flex: 1, minHeight: MIN_TOUCH_TARGET - spacing.md, justifyContent: 'center' },
});
