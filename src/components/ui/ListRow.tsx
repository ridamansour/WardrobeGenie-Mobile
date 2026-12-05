/**
 * A settings-style row.
 *
 * Shows its current value on the right, so the user can read a whole settings
 * page without opening anything — the pattern the prototype's Settings hub
 * relies on.
 *
 * Rows are grouped by wrapping them in `ListGroup`, which draws the card and
 * the hairlines between rows so individual rows stay dumb.
 */

import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';
import { Text } from './Text';

export type ListRowProps = {
  title: string;
  /** Explanatory line under the title. */
  subtitle?: string;
  /** Current value, shown at the end of the row. */
  value?: string;
  /** Leading element: an icon or a colour swatch. */
  leading?: ReactNode;
  /** Trailing element, replacing `value`: a switch, a chevron, a badge. */
  trailing?: ReactNode;
  onPress?: () => void;
  /** Renders the title in the danger colour, for "Sign out" and the like. */
  destructive?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export function ListRow({
  title,
  subtitle,
  value,
  leading,
  trailing,
  onPress,
  destructive = false,
  disabled = false,
  style,
}: ListRowProps) {
  const body = (
    <View style={[styles.row, style]}>
      {leading}
      <View style={styles.titles}>
        <Text variant="bodyStrong" tone={destructive ? 'danger' : 'ink'}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="caption" tone="muted" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      {trailing}
    </View>
  );

  if (!onPress) return body;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      {body}
    </Pressable>
  );
}

/** Wraps rows in a card and draws a hairline between each pair. */
export function ListGroup({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors } = useTheme();
  const rows = Children.toArray(children);

  return (
    <View
      style={[
        styles.group,
        { backgroundColor: colors.surface, borderRadius: radius.md },
        style,
      ]}
    >
      {rows.map((row, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <View style={[styles.divider, { backgroundColor: colors.lineSoft }]} />
          )}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm2,
  },
  titles: {
    flex: 1,
    gap: spacing.xxs,
  },
  value: {
    flexShrink: 1,
    maxWidth: '45%',
    // React Native flips textAlign 'right' to the left automatically once the
    // app is laid out right-to-left, so this needs no conditional.
    textAlign: 'right',
  },
  pressed: { opacity: 0.7 },
  group: {
    overflow: 'hidden',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    // Indented to the text, so the hairline groups rather than separates.
    marginStart: spacing.md,
  },
});
