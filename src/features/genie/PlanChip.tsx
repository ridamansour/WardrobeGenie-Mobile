/**
 * One day in the "Coming up" row.
 *
 * Selecting a plan is what fills the ask box, so this is a radio in a group
 * rather than a link: pressing the selected one again clears it. The selected
 * state is carried by a thicker accent border as well as the wash behind it,
 * so it does not rely on colour alone.
 */

import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui/Text';
import type { Plan } from '@/db/types';
import { fromDayString } from '@/lib/dates';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

/** Width from the prototype. Fixed, so the row always shows a partial next card. */
const CHIP_WIDTH = 136;

export type PlanChipProps = {
  plan: Plan;
  selected: boolean;
  onPress: (plan: Plan) => void;
};

function PlanChipComponent({ plan, selected, onPress }: PlanChipProps) {
  const { colors } = useTheme();
  const { i18n } = useTranslation();

  const date = fromDayString(plan.plannedOn);
  // Formatted in the app's language, so Arabic gets Arabic weekday names and
  // Arabic-Indic digits without a second code path.
  const weekday = date.toLocaleDateString(i18n.language, { weekday: 'short' });
  const dayOfMonth = date.toLocaleDateString(i18n.language, { day: 'numeric' });

  // The selected card gains a 2dp border, so its padding drops by 1 to keep
  // the content from shifting.
  const pad = selected ? spacing.sm2 - 1 : spacing.sm2;
  const padH = selected ? spacing.md - 1 : spacing.md;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${weekday} ${dayOfMonth}, ${plan.title}`}
      accessibilityHint={plan.subtitle ?? undefined}
      onPress={() => onPress(plan)}
      style={[
        styles.chip,
        {
          paddingVertical: pad,
          paddingHorizontal: padH,
          borderRadius: radius.sm,
          borderWidth: selected ? 2 : 1,
          borderColor: selected ? colors.accent : colors.line,
          backgroundColor: selected ? colors.accentWash : colors.bg,
        },
      ]}
    >
      <View style={styles.dateRow}>
        <Text variant="label" tone="muted" style={styles.weekday}>
          {weekday}
        </Text>
        <Text variant="title" style={styles.dayNumber}>
          {dayOfMonth}
        </Text>
      </View>

      <View style={styles.text}>
        <Text variant="bodyStrong" style={styles.title} numberOfLines={1}>
          {plan.title}
        </Text>
        {plan.subtitle ? (
          <Text variant="caption" tone="muted" numberOfLines={1} style={styles.subtitle}>
            {plan.subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    width: CHIP_WIDTH,
    minHeight: 96,
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    gap: spacing.xs2,
  },
  dateRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  weekday: { letterSpacing: 0.44 },
  dayNumber: { fontSize: 17, lineHeight: 19 },
  text: { gap: spacing.xxs, alignSelf: 'stretch' },
  title: { fontSize: 14, lineHeight: 18 },
  subtitle: { fontSize: 12, lineHeight: 16 },
});

export const PlanChip = memo(PlanChipComponent);
