/**
 * A segmented control: two to four mutually exclusive options on one track.
 *
 * Used for Theme (System / Light / Dark), the Clothes view switcher and the
 * Profile preview tabs. The selected segment is a raised pill, not just a
 * colour change, so the state survives colour-blindness and dark mode.
 */

import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { hitSlopFor, nestedRadius, radius, spacing } from '@/theme/tokens';
import { Text } from './Text';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  /** Spoken label, when the visible one is an icon or an abbreviation. */
  accessibilityLabel?: string;
};

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: ViewStyle;
};

const TRACK_PADDING = spacing.xs;
const SEGMENT_HEIGHT = 36;

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.track,
        { backgroundColor: colors.surfaceSunken, borderRadius: radius.sm },
        style,
      ]}
    >
      {options.map((option) => {
        const selected = option.value === value;

        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            hitSlop={hitSlopFor(SEGMENT_HEIGHT)}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              {
                borderRadius: nestedRadius(radius.sm, TRACK_PADDING),
                backgroundColor: selected ? colors.surface : 'transparent',
              },
              pressed && !selected && styles.pressed,
            ]}
          >
            <Text
              variant="small"
              tone="inherit"
              numberOfLines={1}
              style={{ color: selected ? colors.ink : colors.inkMuted }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: TRACK_PADDING,
    gap: spacing.xxs,
  },
  segment: {
    flex: 1,
    height: SEGMENT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  pressed: { opacity: 0.6 },
});
