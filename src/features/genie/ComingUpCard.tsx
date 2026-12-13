/**
 * The card the Genie tab is really about: pick a day, or describe one, then
 * search.
 *
 * Three ways in, in the order the prototype offers them — a day you have
 * already put in the calendar, a phrase you type, or one of the occasions you
 * reach for most. They all write to the same two session fields, so whichever
 * you use the Find button reads the same request, and the request survives a
 * trip to another tab.
 */

import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Card, Icon, Text, type IconName } from '@/components/ui';
import { OCCASIONS, tKey, type OccasionId } from '@/constants/taxonomy';
import type { OutfitPiece, Plan } from '@/db/types';
import { OutfitThumbs } from '@/components/ui';
import { PlanChip } from './PlanChip';
import { useTheme } from '@/theme';
import { hitSlopFor, MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

/** The card's own padding, needed for the nested-corners rule. */
const CARD_PADDING = spacing.lg;

/** Which glyph each occasion carries in the suggestion pills. */
const OCCASION_ICON: Record<OccasionId, IconName> = {
  work: 'work',
  university: 'book',
  casual: 'cup',
  formal: 'ring',
  dateNight: 'dinner',
  wedding: 'ring',
  sport: 'gym',
  travel: 'book',
};

/** How many occasions the "You often pick" row offers. */
const SUGGESTION_COUNT = 3;

export type ComingUpCardProps = {
  plans: Plan[];
  /** The plan currently driving the request, if any. */
  selectedPlanId: string | null;
  onSelectPlan: (plan: Plan | null) => void;
  description: string;
  onChangeDescription: (text: string) => void;
  occasion: OccasionId | null;
  onSelectOccasion: (occasion: OccasionId | null) => void;
  /** Pieces of the settled look, for the "Already planned" row. */
  plannedPieces: OutfitPiece[];
  /** The whole weather line: "Sunny, 24°C · we'll pick for the weather". */
  weatherLine: string;
  /** False when there is no weather to show, e.g. location is off. */
  hasWeather: boolean;
  /** Where to go to turn the weather on, when it is off. */
  onWeatherPress?: () => void;
  onFind: () => void;
  onOpenPlannedOutfit: () => void;
  onSeeAllPlans: () => void;
  onStartFromPieces: () => void;
  onOpenOutfitRules: () => void;
};

export function ComingUpCard({
  plans,
  selectedPlanId,
  onSelectPlan,
  description,
  onChangeDescription,
  occasion,
  onSelectOccasion,
  plannedPieces,
  weatherLine,
  hasWeather,
  onWeatherPress,
  onFind,
  onOpenPlannedOutfit,
  onSeeAllPlans,
  onStartFromPieces,
  onOpenOutfitRules,
}: ComingUpCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const [menuOpen, setMenuOpen] = useState(false);
  const [freshIdea, setFreshIdea] = useState(false);

  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId) ?? null;

  /**
   * The occasions offered under the box.
   *
   * With nothing typed these are the ones picked most often; once the user
   * starts typing they narrow to what matches, which is how the prototype
   * turns the same row into a search result.
   */
  const suggestions = useMemo(() => {
    const query = description.trim().toLowerCase();
    if (query.length === 0) return OCCASIONS.slice(0, SUGGESTION_COUNT);
    return OCCASIONS.filter((id) => t(tKey.occasion(id)).toLowerCase().includes(query)).slice(
      0,
      SUGGESTION_COUNT,
    );
  }, [description, t]);

  // The request is ready when there is something to search for, however it
  // was given. An empty box with no plan is the one blocked state.
  const hasRequest = selectedPlan !== null || description.trim().length > 0 || occasion !== null;

  const when = selectedPlan?.title ?? t('genie.whenToday');
  const findLabel = selectedPlan?.outfitName
    ? t('genie.findOtherIdeasFor', { when })
    : t('genie.findOutfitsFor', { when });

  // The prototype rounds the ask box and the planned row at 12dp. The nested
  // rule would give 20 − 16 = 4dp here, which read as square corners.
  const innerRadius = radius.sm;

  return (
    <Card size="lg" padding={CARD_PADDING} style={styles.card}>
      <View style={styles.headerRow}>
        <Text variant="bodyStrong" accessibilityRole="header" style={styles.flex}>
          {t('genie.comingUp')}
        </Text>
        <Pressable
          accessibilityRole="link"
          onPress={onSeeAllPlans}
          hitSlop={hitSlopFor(MIN_TOUCH_TARGET)}
          style={styles.linkTap}
        >
          <Text variant="small" tone="accent">
            {t('genie.allPlans')}
          </Text>
        </Pressable>
      </View>

      {plans.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // Bleeds to the card's edges so a half-visible next card signals
          // that the row scrolls.
          style={styles.bleed}
          contentContainerStyle={styles.planRow}
          accessibilityRole="radiogroup"
          accessibilityLabel={t('genie.comingUp')}
        >
          {plans.map((plan) => (
            <PlanChip
              key={plan.id}
              plan={plan}
              selected={plan.id === selectedPlanId}
              onPress={(picked) => onSelectPlan(picked.id === selectedPlanId ? null : picked)}
            />
          ))}
        </ScrollView>
      ) : (
        <Text variant="caption" tone="muted">
          {t('genie.noPlansYet')}
        </Text>
      )}

      {selectedPlan?.outfitName ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${t('genie.alreadyPlanned')}: ${selectedPlan.outfitName}`}
          onPress={onOpenPlannedOutfit}
          style={[
            styles.plannedRow,
            { backgroundColor: colors.accentWash, borderRadius: innerRadius },
          ]}
        >
          <OutfitThumbs pieces={plannedPieces} />
          <View style={styles.flex}>
            <Text variant="caption" tone="accent" style={styles.plannedEyebrow}>
              {t('genie.alreadyPlanned')}
            </Text>
            <Text variant="bodyStrong" style={styles.plannedName} numberOfLines={1}>
              {selectedPlan.outfitName}
            </Text>
          </View>
          <Text variant="small" tone="accent">
            {t('genie.open')}
          </Text>
          <Icon name="chevronEnd" size={14} color={colors.accentDeep} />
        </Pressable>
      ) : null}

      <Text variant="bodyStrong" tone="muted" style={styles.describeLabel}>
        {t('genie.orDescribeIt')}
      </Text>

      <View
        style={[
          styles.askBox,
          { borderColor: colors.line, borderRadius: innerRadius, backgroundColor: colors.bg },
        ]}
      >
        <TextInput
          value={description}
          onChangeText={(text) => {
            onChangeDescription(text);
            // Typing is a different request from the day you tapped, so the
            // selected plan steps aside rather than silently overriding it.
            if (text.length > 0 && selectedPlanId !== null) onSelectPlan(null);
          }}
          placeholder={t('genie.askPlaceholder')}
          placeholderTextColor={colors.inkMuted}
          multiline
          numberOfLines={2}
          accessibilityLabel={t('genie.orDescribeIt')}
          style={[styles.input, { color: colors.ink }]}
        />

        <View style={styles.askFooter}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('genie.moreOptions')}
            accessibilityState={{ expanded: menuOpen }}
            onPress={() => setMenuOpen((open) => !open)}
            style={[styles.plusButton, { borderColor: colors.line, backgroundColor: colors.surface }]}
          >
            <Icon name={menuOpen ? 'close' : 'plus'} size={20} color={colors.ink} />
          </Pressable>

          {freshIdea ? (
            <View style={[styles.freshPill, { backgroundColor: colors.sponsored }]}>
              <Icon name="genie" size={14} color={colors.onSponsored} />
              <Text variant="small" tone="onSponsored">
                {t('genie.newIdea')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('genie.removeNewIdea')}
                onPress={() => setFreshIdea(false)}
                hitSlop={hitSlopFor(MIN_TOUCH_TARGET)}
                style={styles.freshClose}
              >
                <Icon name="close" size={12} color={colors.onSponsored} />
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>

      {menuOpen ? (
        <View
          accessibilityRole="menu"
          style={[
            styles.menu,
            { backgroundColor: colors.surface, borderRadius: radius.md, borderColor: colors.lineSoft },
          ]}
        >
          <MenuItem
            icon="genie"
            tint={colors.sponsored}
            iconColor={colors.onSponsored}
            title={t('genie.addNewIdea')}
            hint={t('genie.addNewIdeaHint')}
            checked={freshIdea}
            onPress={() => {
              setFreshIdea((on) => !on);
              setMenuOpen(false);
            }}
          />
          <MenuItem
            icon="clothes"
            tint={colors.accentWash}
            iconColor={colors.accentDeep}
            title={t('genie.startFromPieces')}
            hint={t('genie.startFromPiecesHint')}
            onPress={() => {
              setMenuOpen(false);
              onStartFromPieces();
            }}
          />
          <MenuItem
            icon="filter"
            tint={colors.accentWash}
            iconColor={colors.accentDeep}
            title={t('genie.outfitRules')}
            hint={t('genie.outfitRulesHint')}
            onPress={() => {
              setMenuOpen(false);
              onOpenOutfitRules();
            }}
          />
        </View>
      ) : null}

      {suggestions.length > 0 && selectedPlan === null ? (
        <View style={styles.suggestions}>
          <Text variant="caption" tone="muted" style={styles.suggestionsLabel}>
            {description.trim().length > 0 ? t('genie.suggestions') : t('genie.youOftenPick')}
          </Text>
          <View style={styles.suggestionRow}>
            {suggestions.map((id) => {
              const on = occasion === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => onSelectOccasion(on ? null : id)}
                  style={[
                    styles.occPill,
                    {
                      borderRadius: radius.pill,
                      borderColor: on ? colors.accent : colors.line,
                      backgroundColor: on ? colors.accentSoft : colors.bg,
                    },
                  ]}
                >
                  <Icon
                    name={OCCASION_ICON[id]}
                    size={16}
                    color={on ? colors.onAccentSoft : colors.accentDeep}
                  />
                  <Text variant="small" tone={on ? 'onAccentSoft' : 'ink'}>
                    {t(tKey.occasion(id))}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <Pressable
        accessibilityRole={onWeatherPress ? 'button' : 'text'}
        disabled={!onWeatherPress}
        onPress={onWeatherPress}
        style={styles.weatherRow}
      >
        <Icon name={hasWeather ? 'sun' : 'location'} size={18} color={colors.accentDeep} />
        <Text variant="caption" tone="muted" style={styles.flex}>
          {weatherLine}
        </Text>
      </Pressable>

      {hasRequest ? (
        <Button
          label={findLabel}
          fullWidth
          onPress={onFind}
          icon={<Icon name="genie" size={18} color={colors.onAccent} />}
        />
      ) : (
        <View
          accessibilityRole="button"
          accessibilityState={{ disabled: true }}
          style={[styles.blockedButton, { backgroundColor: colors.surfaceSunken }]}
        >
          <Text variant="button" tone="muted">
            {t('genie.pickAPlanFirst')}
          </Text>
        </View>
      )}

      {selectedPlan?.isGroup ? (
        <Pressable accessibilityRole="link" onPress={onOpenPlannedOutfit} style={styles.groupNote}>
          <Text variant="small" tone="accent" center>
            {t('genie.planGroupNote')}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

/** One row of the "More options" menu. */
function MenuItem({
  icon,
  tint,
  iconColor,
  title,
  hint,
  checked,
  onPress,
}: {
  icon: IconName;
  tint: string;
  iconColor: string;
  title: string;
  hint: string;
  checked?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole={checked === undefined ? 'menuitem' : 'checkbox'}
      accessibilityState={checked === undefined ? undefined : { checked }}
      accessibilityHint={hint}
      onPress={onPress}
      style={styles.menuItem}
    >
      <View style={[styles.menuIcon, { backgroundColor: tint, borderRadius: radius.xs }]}>
        <Icon name={icon} size={20} color={iconColor} />
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong" style={styles.menuTitle}>
          {title}
        </Text>
        <Text variant="caption" tone="muted" style={styles.menuHint}>
          {hint}
        </Text>
      </View>
      {checked ? <Icon name="check" size={18} color={colors.accentDeep} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  linkTap: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center', paddingHorizontal: spacing.xs },

  // Negative margin cancels the card's padding so the row can bleed; the
  // padding is put back on the content.
  bleed: { marginHorizontal: -CARD_PADDING },
  planRow: { gap: spacing.sm, paddingHorizontal: CARD_PADDING, paddingBottom: spacing.xxs },

  plannedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    padding: spacing.sm,
  },
  plannedEyebrow: { fontSize: 12, fontWeight: '700' },
  plannedName: { fontSize: 14, lineHeight: 18 },

  describeLabel: { fontSize: 14, marginBottom: -spacing.xs },

  askBox: { borderWidth: 1 },
  input: {
    minHeight: 64,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  askFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs2,
    paddingHorizontal: spacing.xs2,
    paddingBottom: spacing.xs2,
  },
  plusButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  freshPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    height: 32,
    paddingLeft: spacing.sm2,
    borderRadius: radius.pill,
  },
  freshClose: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },

  menu: { borderWidth: 1, padding: spacing.xs2, gap: spacing.xxs },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.sm2,
    paddingVertical: spacing.xs2,
  },
  menuIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  menuTitle: { fontSize: 14 },
  menuHint: { fontSize: 12 },

  suggestions: { gap: spacing.xs2, marginTop: -spacing.xs },
  suggestionsLabel: { fontSize: 12, fontWeight: '600' },
  suggestionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs2 },
  occPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs2,
    height: 36,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
  },

  weatherRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },

  blockedButton: {
    height: 52,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupNote: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center' },
});
