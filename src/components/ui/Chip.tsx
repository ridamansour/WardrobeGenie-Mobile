/**
 * Chips: the app's main way of choosing things.
 *
 * "Recognise, don't recall" — occasion, budget, season, colour and category are
 * all chips rather than text fields. A chip is drawn 36 tall but its touch
 * target is padded out to 44, per the guidelines.
 */

import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { CHIP_HEIGHT, hitSlopFor, radius, spacing } from '@/theme/tokens';
import { Text } from './Text';

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Small count shown after the label, e.g. "Tops 12". */
  count?: number;
  /** Leading element: a colour dot, a tiny icon. */
  adornment?: React.ReactNode;
  /** Dashed outline, used for a suggestion the user has not confirmed. */
  suggested?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export function Chip({
  label,
  selected = false,
  onPress,
  count,
  adornment,
  suggested = false,
  disabled = false,
  style,
}: ChipProps) {
  const { colors } = useTheme();

  const content = (
    <>
      {adornment}
      <Text
        variant="small"
        tone="inherit"
        numberOfLines={1}
        style={{ color: selected ? colors.onAccentSoft : colors.ink }}
      >
        {label}
      </Text>
      {count !== undefined && (
        <Text
          variant="small"
          tone="inherit"
          style={{ color: selected ? colors.onAccentSoft : colors.inkMuted }}
        >
          {count}
        </Text>
      )}
    </>
  );

  const box: ViewStyle = {
    backgroundColor: selected ? colors.accentSoft : colors.surface,
    borderColor: selected || suggested ? colors.accent : colors.line,
    borderStyle: suggested ? 'dashed' : 'solid',
  };

  // A chip with no handler is a read-only tag: it must not be focusable.
  if (!onPress) {
    return <View style={[styles.chip, box, style]}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      hitSlop={hitSlopFor(CHIP_HEIGHT)}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, box, pressed && styles.pressed, style]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: CHIP_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  pressed: { opacity: 0.75 },
});
