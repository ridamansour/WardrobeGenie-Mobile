/**
 * A wrapping row of chips used as one control.
 *
 * Two modes, because the semantics a screen reader announces must match what
 * the control actually does:
 *   - `single` → a radio group; picking one replaces the previous choice.
 *   - `multi`  → independent checkboxes.
 *
 * `clearable` lets a single-choice group go back to "not set", which matters
 * for fields the user is allowed to leave blank, such as material.
 */

import { StyleSheet, View, type ViewStyle } from 'react-native';

import { spacing } from '@/theme/tokens';
import { Chip } from './Chip';
import { Label } from './Text';

export type ChipOption<T extends string> = {
  value: T;
  label: string;
  /** Leading element: a colour dot, a small icon. */
  adornment?: React.ReactNode;
  count?: number;
};

type Common<T extends string> = {
  options: readonly ChipOption<T>[];
  /** Shown above the row. Also names the group for assistive technology. */
  label?: string;
  style?: ViewStyle;
};

export type ChipGroupProps<T extends string> = Common<T> &
  (
    | {
        mode?: 'single';
        value: T | null;
        onChange: (value: T | null) => void;
        /** Allows deselecting the chosen chip, giving `null`. */
        clearable?: boolean;
      }
    | {
        mode: 'multi';
        value: readonly T[];
        onChange: (value: T[]) => void;
        clearable?: never;
      }
  );

export function ChipGroup<T extends string>(props: ChipGroupProps<T>) {
  const { options, label, style } = props;
  const multi = props.mode === 'multi';

  const isSelected = (value: T) =>
    multi ? props.value.includes(value) : props.value === value;

  const toggle = (value: T) => {
    if (props.mode === 'multi') {
      const next = props.value.includes(value)
        ? props.value.filter((item) => item !== value)
        : [...props.value, value];
      props.onChange(next);
      return;
    }
    const clearing = props.clearable === true && props.value === value;
    props.onChange(clearing ? null : value);
  };

  return (
    <View style={[styles.wrap, style]}>
      {label ? <Label>{label}</Label> : null}
      <View
        accessibilityRole={multi ? 'none' : 'radiogroup'}
        accessibilityLabel={label}
        style={styles.row}
      >
        {options.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            count={option.count}
            adornment={option.adornment}
            selected={isSelected(option.value)}
            onPress={() => toggle(option.value)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs2,
  },
});
