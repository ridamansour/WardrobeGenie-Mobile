/**
 * "Coming up" — the days the user still has to dress for, and what for.
 *
 * The same plans the Genie tab reads, shown here as a to-do list instead of a
 * prompt: each row either names the look that is settled or offers to pick
 * one. That is the difference between the two tabs — Genie asks what you are
 * doing, this says which days are still open.
 *
 * A plan being dressed for together gets no "Pick outfit" button: the look is
 * agreed with other people, so the row opens the shared plan instead of
 * letting one person decide it alone.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Icon, Label, OutfitThumbs, Text } from '@/components/ui';
import type { Outfit, Plan } from '@/db/types';
import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export type ComingUpEventsProps = {
  plans: Plan[];
  /** The settled outfit for each plan that has one, keyed by plan id. */
  outfitByPlanId: Record<string, Outfit | undefined>;
  onPick: (plan: Plan) => void;
  onOpenGroup: (plan: Plan) => void;
  onDelete: (plan: Plan) => void;
  onAddEvent: () => void;
};

export function ComingUpEvents({
  plans,
  outfitByPlanId,
  onPick,
  onOpenGroup,
  onDelete,
  onAddEvent,
}: ComingUpEventsProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Label style={styles.headLabel}>{t('outfits.comingUp')}</Label>
        <Pressable
          accessibilityRole="button"
          onPress={onAddEvent}
          style={[styles.headAction, styles.addEvent]}
        >
          <Icon name="plus" size={16} color={colors.accentDeep} />
          <Text variant="small" tone="accent">
            {t('outfits.addEvent')}
          </Text>
        </Pressable>
      </View>

      {plans.length === 0 ? (
        <Text variant="caption" tone="muted">
          {t('outfits.noEventsYet')}
        </Text>
      ) : null}

      {plans.map((plan) => {
        const outfit = outfitByPlanId[plan.id];
        const settled = outfit ?? (plan.outfitName ? { name: plan.outfitName } : null);
        const date = new Date(`${plan.plannedOn}T00:00:00`);

        return (
          <View
            key={plan.id}
            style={[styles.row, { backgroundColor: colors.surface, borderRadius: radius.lg }]}
          >
            <View
              // The date badge repeats what the title already implies, so it
              // is decoration as far as a screen reader is concerned — the
              // row's own label carries the day.
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.badge,
                {
                  backgroundColor: plan.isGroup ? colors.accentWash : colors.surfaceSunken,
                  borderRadius: radius.sm,
                },
              ]}
            >
              <Text
                variant="caption"
                style={[
                  styles.badgeDay,
                  { color: plan.isGroup ? colors.accentDeep : colors.inkMuted },
                ]}
              >
                {date.toLocaleDateString(i18n.language, { weekday: 'short' }).toUpperCase()}
              </Text>
              <Text
                variant="heading"
                style={{ color: plan.isGroup ? colors.accentDeep : colors.ink }}
              >
                {date.toLocaleDateString(i18n.language, { day: 'numeric' })}
              </Text>
            </View>

            <View style={styles.body}>
              <Text variant="bodyStrong" numberOfLines={1} style={styles.title}>
                {plan.title}
              </Text>

              {plan.isGroup ? (
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {plan.subtitle ?? t('outfits.sharedPlan')}
                </Text>
              ) : settled ? (
                <View style={styles.settled}>
                  {outfit ? (
                    <OutfitThumbs pieces={outfit.pieces} max={3} width={24} height={24} />
                  ) : null}
                  <Text variant="caption" tone="muted" numberOfLines={1} style={styles.flex}>
                    {settled.name}
                  </Text>
                </View>
              ) : (
                <Text variant="caption" tone="muted">
                  {t('outfits.nothingPlannedYet')}
                </Text>
              )}
            </View>

            {plan.isGroup ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('outfits.openPlan', { title: plan.title })}
                onPress={() => onOpenGroup(plan)}
                style={styles.iconButton}
              >
                <Icon name="chevronEnd" size={16} color={colors.inkMuted} />
              </Pressable>
            ) : (
              <>
                <Button
                  label={settled ? t('common.change') : t('outfits.pickOutfit')}
                  variant="secondary"
                  compact
                  onPress={() => onPick(plan)}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('outfits.deleteEvent', { title: plan.title })}
                  onPress={() => onDelete(plan)}
                  style={styles.iconButton}
                >
                  <Icon name="close" size={16} color={colors.inkMuted} />
                </Pressable>
              </>
            )}
          </View>
        );
      })}

      <Text variant="caption" tone="muted" style={styles.note}>
        {t('outfits.eventsNote')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  addEvent: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  section: { gap: spacing.sm },
  flex: { flex: 1 },

  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headLabel: { flex: 1 },
  headAction: { minHeight: MIN_TOUCH_TARGET, justifyContent: 'center' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm2,
    padding: spacing.sm2,
  },
  badge: {
    width: 44,
    alignItems: 'center',
    paddingVertical: spacing.xs2,
    flexShrink: 0,
  },
  badgeDay: { fontSize: 11, fontWeight: '700' },

  body: { flex: 1, minWidth: 0, gap: spacing.xs },
  title: { fontSize: 15 },
  settled: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },

  iconButton: {
    width: 36,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },

  note: { lineHeight: 17 },
});
