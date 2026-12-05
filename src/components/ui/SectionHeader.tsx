/**
 * A section heading, optionally with one action on the opposite side.
 *
 * Uses `row` + `justifyContent: space-between` rather than absolute sides, so
 * the action lands on the correct edge in both reading directions without a
 * conditional.
 */

import { StyleSheet, View, type ViewStyle } from 'react-native';

import { spacing } from '@/theme/tokens';
import { Text } from './Text';

export type SectionHeaderProps = {
  title: string;
  /** Short line under the title. */
  subtitle?: string;
  /** Usually a `Button` with `variant="text"`. */
  action?: React.ReactNode;
  style?: ViewStyle;
};

export function SectionHeader({ title, subtitle, action, style }: SectionHeaderProps) {
  return (
    <View style={[styles.row, style]}>
      <View style={styles.titles}>
        {/* accessibilityRole="header" lets screen readers jump between sections. */}
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titles: {
    flexShrink: 1,
    gap: spacing.xxs,
  },
});
