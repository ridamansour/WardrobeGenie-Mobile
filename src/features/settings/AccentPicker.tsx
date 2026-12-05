/**
 * The accent-colour picker.
 *
 * Each swatch is a real button carrying its colour's name, and the chosen one
 * shows a tick as well as a ring — colour alone can never be the only cue for
 * a control's state.
 */

import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { ACCENTS, ACCENT_ORDER, type AccentName } from '@/theme/palettes';
import { useTheme } from '@/theme';
import { radius, spacing } from '@/theme/tokens';

export type AccentPickerProps = {
  value: AccentName;
  onChange: (accent: AccentName) => void;
};

const SWATCH = 44;

export function AccentPicker({ value, onChange }: AccentPickerProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {ACCENT_ORDER.map((accent) => {
        const ramp = ACCENTS[accent][theme.scheme];
        const selected = accent === value;
        const label = t(`accents.${accent}`);

        return (
          <Pressable
            key={accent}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            onPress={() => onChange(accent)}
            style={styles.item}
          >
            <View
              style={[
                styles.swatch,
                {
                  backgroundColor: ramp.accent,
                  borderColor: selected ? theme.colors.ink : 'transparent',
                },
              ]}
            >
              {selected ? <Icon name="check" size={20} color={ramp.onAccent} /> : null}
            </View>
            <Text variant="caption" tone={selected ? 'ink' : 'muted'} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  item: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  swatch: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
