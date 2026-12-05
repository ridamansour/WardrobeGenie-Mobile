/**
 * One calculated statistic.
 *
 * The value is the loud part and the label the quiet part, so a row of these
 * can be read at a glance. Both are real text, not an image or a chart, so a
 * screen reader gets the number as readily as the eye does.
 */

import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export type StatTileProps = {
  label: string;
  value: string;
  /** Optional qualifier under the label, e.g. "across 38 pieces". */
  detail?: string;
};

export function StatTile({ label, value, detail }: StatTileProps) {
  const { colors } = useTheme();

  return (
    <View
      // One accessible element: "Average wears per piece, 2.4" reads better
      // than three separate stops.
      accessible
      accessibilityLabel={detail ? `${label}, ${value}, ${detail}` : `${label}, ${value}`}
      style={[styles.tile, { backgroundColor: colors.surface, borderRadius: radius.md }]}
    >
      <Text variant="title">{value}</Text>
      <Text variant="caption" tone="muted" numberOfLines={2}>
        {label}
      </Text>
      {detail ? (
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {detail}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 104,
    padding: spacing.md,
    gap: spacing.xxs,
  },
});
