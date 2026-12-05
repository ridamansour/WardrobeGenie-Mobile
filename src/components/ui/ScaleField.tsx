/**
 * A 0–100 value chosen in five steps.
 *
 * Deliberately not a slider. The design asks for 44dp targets and a value a
 * screen reader can state exactly; a thin draggable track gives neither, and
 * nobody picks "formality 63" on purpose. The underlying field stays 0–100, so
 * a value that arrives from the recommendation service keeps its precision and
 * simply highlights the nearest step.
 */

import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';
import { Label, Text } from './Text';

/** The five positions, as values on the 0–100 field. */
export const SCALE_STEPS = [0, 25, 50, 75, 100] as const;

export type ScaleFieldProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  /** Caption under the first step, e.g. "Relaxed". */
  lowLabel: string;
  /** Caption under the last step, e.g. "Formal". */
  highLabel: string;
  /**
   * Names each step for assistive technology, given the step's position.
   * Example: `(n, total) => t('garment.scaleStep', { label, current: n, total })`
   */
  describeStep: (current: number, total: number) => string;
  style?: ViewStyle;
};

/** The step nearest a 0–100 value. */
function nearestStep(value: number): number {
  return SCALE_STEPS.reduce((best, step) =>
    Math.abs(step - value) < Math.abs(best - value) ? step : best,
  );
}

export function ScaleField({
  label,
  value,
  onChange,
  lowLabel,
  highLabel,
  describeStep,
  style,
}: ScaleFieldProps) {
  const { colors } = useTheme();
  const active = nearestStep(value);

  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.header}>
        <Label>{label}</Label>
        {/* The exact number, so a value the user did not set themselves is
            still visible rather than rounded away silently. */}
        <Text variant="caption" tone="muted">
          {value}
        </Text>
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
        {SCALE_STEPS.map((step, index) => {
          const selected = step === active;
          return (
            <Pressable
              key={step}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={describeStep(index + 1, SCALE_STEPS.length)}
              onPress={() => onChange(step)}
              style={styles.step}
            >
              <View
                style={[
                  styles.bar,
                  {
                    backgroundColor: selected ? colors.accent : colors.surfaceSunken,
                    borderColor: selected ? colors.accentDeep : colors.line,
                    // The bars grow left to right so the scale reads as a
                    // ramp, not five equal buttons.
                    height: 12 + index * 5,
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>

      <View style={styles.captions}>
        <Text variant="caption" tone="muted">
          {lowLabel}
        </Text>
        <Text variant="caption" tone="muted">
          {highLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  row: {
    flexDirection: 'row',
    gap: spacing.xs2,
    alignItems: 'flex-end',
  },
  step: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'flex-end',
  },
  bar: {
    borderRadius: radius.xs,
    borderWidth: 1,
  },
  captions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
