/**
 * A list row whose value is a switch.
 *
 * The whole row toggles, not just the switch — a 56dp-tall target instead of a
 * 31dp one. The switch itself stays a real `Switch`, so assistive technology
 * announces it correctly and the platform gesture still works.
 */

import { Switch, View } from 'react-native';

import { useTheme } from '@/theme';
import { ListRow } from './ListRow';

export type ToggleRowProps = {
  title: string;
  /** Says what the user will actually get, per the guidelines. */
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
};

export function ToggleRow({
  title,
  subtitle,
  value,
  onValueChange,
  disabled = false,
}: ToggleRowProps) {
  const { colors } = useTheme();

  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      trailing={
        // pointerEvents="none" lets the row own the gesture, so a tap anywhere
        // on the row toggles once rather than the switch swallowing it.
        <View pointerEvents="none">
          <Switch
            value={value}
            onValueChange={onValueChange}
            disabled={disabled}
            trackColor={{ false: colors.surfaceSunken, true: colors.accent }}
            thumbColor={colors.surface}
            ios_backgroundColor={colors.surfaceSunken}
            // The row already carries the label; announcing it twice is noise.
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </View>
      }
    />
  );
}
