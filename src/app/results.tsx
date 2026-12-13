/**
 * Outfit results — what Genie's "Find outfits" lands on.
 *
 * Built to the prototype's Results screen. Every number on it is computed on
 * this phone by services/recommend: the request through CLIP's text tower,
 * the wardrobe through CLIP, and each candidate look through the stylist.
 * What the prototype shows that only a service could supply — sponsored
 * pieces, try-on, the search limit — is left out rather than faked.
 *
 * The looks live in the recommend store: tapping one opens /look, and coming
 * back finds the same looks in the same states. Every look shown is logged to
 * History as it appears.
 */

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, EmptyState, Icon, Screen, ScoreRing, Text } from '@/components/ui';
import {
  LookActions,
  MetricBars,
  PieceTile,
  lookMetrics,
  lookReason,
} from '@/features/recommend/LookParts';
import { useHomeStore } from '@/store/home-store';
import { usePreferencesStore } from '@/store/preferences-store';
import { useRecommendStore } from '@/store/recommend-store';
import { useSessionStore } from '@/store/session-store';
import { useTemperature } from '@/store/weather-store';
import { useWeatherText } from '@/features/weather/useWeatherText';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, spacing } from '@/theme/tokens';

/** The even gap between the request bar and its Change button. */
const CONTEXT_INSET = spacing.xs;

/** How each occasion is said to CLIP, which reads English. */
const OCCASION_PHRASES = {
  work: 'work',
  university: 'university classes',
  casual: 'a casual day',
  formal: 'a formal event',
  dateNight: 'a date night',
  wedding: 'a wedding',
  sport: 'sport',
  travel: 'travelling',
} as const;

export default function ResultsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();

  const occasion = useSessionStore((state) => state.occasion);
  const description = useSessionStore((state) => state.description);
  const planId = useSessionStore((state) => state.planId);
  const plan = useHomeStore((state) => state.plans.find((candidate) => candidate.id === planId) ?? null);
  const rules = usePreferencesStore((state) => state.outfitRules);

  const result = useRecommendStore((state) => state.result);
  const states = useRecommendStore((state) => state.states);
  const names = useRecommendStore((state) => state.names);
  const requestLabel = useRecommendStore((state) => state.requestLabel);
  const run = useRecommendStore((state) => state.run);
  const wear = useRecommendStore((state) => state.wear);
  const save = useRecommendStore((state) => state.save);
  const skip = useRecommendStore((state) => state.skip);
  const undo = useRecommendStore((state) => state.undo);

  // What is sent to CLIP: the user's words first, then the plan, then the
  // occasion chip, phrased in English.
  const occasionWords = occasion ? OCCASION_PHRASES[occasion] : null;
  const requestText =
    description.trim() ||
    (plan ? [plan.title, plan.subtitle].filter(Boolean).join(', ') : '') ||
    (occasionWords ? `an outfit for ${occasionWords}` : '');
  const label = description.trim() || plan?.title || (occasion ? t(`occasions.${occasion}`) : '');
  const requestOccasion = occasion ?? plan?.occasion ?? null;
  const excludedKey = Object.entries(rules)
    .filter(([, rule]) => rule === 'never')
    .map(([type]) => type)
    .sort()
    .join(',');
  const temperature = useTemperature();
  const weather = useWeatherText();
  // The temperature is part of the request: a cold snap is a different ask.
  const key = [requestText, requestOccasion, excludedKey, temperature].join('|');

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    void run(
      key,
      label,
      {
        text: requestText,
        occasion: requestOccasion,
        temperature,
        excludeTypes: new Set(excludedKey ? excludedKey.split(',') : []),
      },
      (lead) => t('results.lookName', { lead }),
      // A press of "show different outfits" searches again even for the
      // same request; arriving with a request already answered does not.
      attempt > 0,
    );
  }, [attempt, excludedKey, key, label, requestOccasion, requestText, run, t, temperature]);

  if (result === null) {
    return (
      <Screen>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text variant="title" center>
            {t('results.loadingTitle')}
          </Text>
          <Text variant="body" tone="muted" center>
            {t('results.loadingBody')}
          </Text>
        </View>
      </Screen>
    );
  }

  if (!result.ok) {
    return (
      <Screen>
        <EmptyState
          title={t(`results.empty.${result.reason}.title`)}
          body={t(`results.empty.${result.reason}.body`)}
          actionLabel={t('results.change')}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.titleRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => router.back()}
          style={styles.back}
        >
          <View style={styles.flipped}>
            <Icon name="chevronEnd" size={22} color={colors.ink} />
          </View>
        </Pressable>
        <Text variant="title" accessibilityRole="header" style={styles.flex}>
          {t('results.title', { count: result.looks.length })}
        </Text>
      </View>

      <View style={[styles.context, { backgroundColor: colors.accentSoft }]}>
        <Text variant="caption" style={styles.contextText} numberOfLines={2}>
          <Text variant="small">{requestLabel}</Text>
          {weather.short ? ` · ${weather.short}` : ''}
        </Text>
        <Button
          label={t('results.change')}
          variant="secondary"
          compact
          onPress={() => router.back()}
          style={styles.change}
        />
      </View>

      {result.looks.map((look, index) => (
        <Card
          key={look.pieces.map((piece) => piece.id).join('+')}
          size="lg"
          padding={spacing.lg}
          style={styles.card}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('results.open', { name: names[index] })}
            onPress={() => router.push({ pathname: '/look', params: { index: String(index) } })}
            style={styles.cardBody}
          >
            <View style={styles.cardHead}>
              <View style={styles.cardTitle}>
                <Text variant="heading" numberOfLines={2}>
                  {names[index]}
                </Text>
                <Text variant="caption" tone="muted">
                  {t('results.pieces', { count: look.pieces.length })}
                </Text>
              </View>
              <ScoreRing
                percent={look.match}
                size={60}
                caption={t('results.match')}
                label={t('results.matchLabel', { value: look.match })}
              />
            </View>

            <View style={styles.tiles}>
              {look.pieces.map((piece) => (
                <PieceTile key={piece.id} piece={piece} />
              ))}
            </View>

            <MetricBars metrics={lookMetrics(look, t)} />

            <View style={styles.reasonRow}>
              <Text variant="body" style={styles.flex}>
                {lookReason(look, requestLabel, t)}
              </Text>
              <Icon name="chevronEnd" size={16} color={colors.inkMuted} />
            </View>
          </Pressable>

          <View style={[styles.divider, { backgroundColor: colors.lineSoft }]} />

          <LookActions
            state={states[index] ?? { kind: 'open' }}
            onWear={() => wear(index)}
            onSave={() => save(index)}
            onSkip={() => skip(index)}
            onUndo={() => undo(index)}
          />
        </Card>
      ))}

      {result.describedOnly > 0 ? (
        <Text variant="caption" tone="muted" center>
          {t('results.describedOnly', { count: result.describedOnly })}
        </Text>
      ) : null}
      {!result.hasTaste ? (
        <Text variant="caption" tone="muted" center>
          {t('results.noTaste')}
        </Text>
      ) : null}

      <Button
        label={t('results.again')}
        variant="secondary"
        fullWidth
        onPress={() => setAttempt((n) => n + 1)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: spacing.xl },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingTop: spacing.md },
  back: { width: 44, height: 44, marginStart: -spacing.sm, alignItems: 'center', justifyContent: 'center' },
  flipped: { transform: [{ scaleX: -1 }] },
  // Concentric corners: the button sits CONTEXT_INSET from the bar on every
  // side, the button is fully round (half its height), and the bar's radius
  // is the button's plus the inset — so the two curves run parallel. Numbers
  // rather than radius.pill, which Android has drawn square.
  context: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: CONTEXT_INSET,
    borderRadius: MIN_TOUCH_TARGET / 2 + CONTEXT_INSET,
    marginTop: -spacing.sm,
  },
  contextText: { flex: 1, marginStart: spacing.md },
  change: { borderRadius: MIN_TOUCH_TARGET / 2 },
  card: { gap: spacing.lg },
  cardBody: { gap: spacing.lg },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cardTitle: { flex: 1, gap: spacing.xs },
  tiles: { flexDirection: 'row', gap: spacing.md },
  reasonRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  divider: { height: StyleSheet.hairlineWidth },
});
