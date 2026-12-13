/**
 * One part of a match score, as a labelled bar.
 *
 * The number is printed beside the bar as well as drawn, because a bar alone
 * cannot be read exactly and a screen reader cannot read it at all.
 */

import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export type MatchBarProps = {
  label: string;
  /** 0–100. */
  percent: number;
};

export function MatchBar({ label, percent }: MatchBarProps) {
  const { colors } = useTheme();
  const safe = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${label}, ${safe}%`}
    >
      <Text variant="small" style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <View style={[styles.track, { backgroundColor: colors.surfaceSunken }]}>
        <View style={[styles.fill, { width: `${safe}%`, backgroundColor: colors.accent }]} />
      </View>
      <Text variant="small" style={styles.value}>
        {`${safe}%`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { width: 96 },
  track: { flex: 1, height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  value: { width: 40, textAlign: 'right' },
});
